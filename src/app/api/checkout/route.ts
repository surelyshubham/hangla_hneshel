import { randomUUID } from "node:crypto";
import { and,eq,isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { cashfreeConfigured,cashfreeRequest,cashfreeTesterAllowed,cataloguePaymentEnvironment,guestIssueCheckoutEnabled,paymentEnvironment,printCheckoutEnabled,productCheckoutConfigured } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import { issueEntitlements,paymentOrders,subscriptionPlans } from "@/db/schema";
import { publishedIssue } from "@/lib/issue-queries";
import { issueCanBePurchased } from "@/lib/reader-rules";
import { popupDepositProviderConfigured, popupDepositsConfigured } from "@/lib/popup-data";
import { preparePopupPayment } from "@/lib/popup-payments";
import { allowGuestCheckoutAttempt, guestCheckoutEmail, startGuestIssueOrder, startPrintOrder } from "@/lib/guest-issue-orders";
import { isPopupId } from "@/lib/popup-rules";
import { readDeliveryAddress, validSubscriptionTerm } from "@/lib/subscription-rules";
export const runtime="nodejs";
export async function POST(request:Request){
  const catalogueEnvironment = cataloguePaymentEnvironment();
  if (!cashfreeConfigured(catalogueEnvironment) && !popupDepositProviderConfigured()) return Response.json({error:"পেমেন্ট সুবিধা এখনো চালু হয়নি।"},{status:503});
  const origin=request.headers.get("origin"),expected=new URL(process.env.BETTER_AUTH_URL!).origin;
  if(origin!==expected)return Response.json({error:"অনুরোধটি গ্রহণ করা যায়নি।"},{status:403});
  if (Number(request.headers.get("content-length") ?? 0) > 4096) return new Response(null, { status: 413 });
  let input:unknown;try{const body=await request.text();if(Buffer.byteLength(body)>4096)return new Response(null,{status:413});input=JSON.parse(body);}catch{return Response.json({error:"অনুরোধটি সঠিক নয়।"},{status:400});}
  if(!input||typeof input!=="object")return Response.json({error:"অনুরোধটি সঠিক নয়।"},{status:400});
  const fields = input as Record<string, unknown>;
  const {kind,id,phone,email,attemptId,quotedPrice}=fields;
  if((kind!=="issue"&&kind!=="plan"&&kind!=="popup"&&kind!=="print_plan")||typeof id!=="string"||!isPopupId(id)||typeof phone!=="string"||!/^\d{10}$/.test(phone))return Response.json({error:"সঠিক পণ্য ও ১০ অঙ্কের ফোন নম্বর দিন।"},{status:400});
  const publicIssue = kind === "issue" && guestIssueCheckoutEnabled();
  try{
    if (kind === "print_plan") {
      if (!printCheckoutEnabled()) return Response.json({ error: "ছাপা প্ল্যানের পেমেন্ট চালু হয়নি।" }, { status: 503 });
      const guestEmail = guestCheckoutEmail(email);
      const address = readDeliveryAddress(fields);
      if (!guestEmail || !address || typeof attemptId !== "string" || !isPopupId(attemptId)) {
        return Response.json({ error: "সঠিক ইমেল, প্রাপকের নাম এবং ভারতের ডাক ঠিকানা ও পিন কোড দিন।" }, { status: 400 });
      }
      const [plan] = await getDatabase().select().from(subscriptionPlans)
        .where(and(eq(subscriptionPlans.id, id), eq(subscriptionPlans.active, true), eq(subscriptionPlans.format, "print"))).limit(1);
      if (!plan || plan.priceInPaisa < 100 || plan.durationMonths !== 12) return Response.json({ error: "প্ল্যানটি পাওয়া যায়নি।" }, { status: 400 });
      if (quotedPrice !== plan.priceInPaisa) return Response.json({ error: "প্ল্যানের মূল্য পরিবর্তিত হয়েছে। নতুন মূল্য দেখতে পৃষ্ঠাটি আবার খুলুন।" }, { status: 409 });
      if (!await allowGuestCheckoutAttempt(request.headers)) return Response.json({ error: "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।" }, { status: 429 });
      const result = await startPrintOrder(plan, { email: guestEmail, phone, attemptId, origin: expected }, address);
      return Response.json(result, { headers: { "Cache-Control": "no-store" } });
    }
    const session = await auth.api.getSession({ headers: request.headers });
    if (publicIssue && !session?.user.emailVerified) {
      const guestEmail = guestCheckoutEmail(email);
      if (!guestEmail || typeof attemptId !== "string" || !isPopupId(attemptId)) {
        return Response.json({ error: "সঠিক ইমেল ঠিকানা ও মোবাইল নম্বর দিন।" }, { status: 400 });
      }
      if (!await allowGuestCheckoutAttempt(request.headers)) {
        return Response.json({ error: "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।" }, { status: 429 });
      }
      const item = await publishedIssue(id);
      if (!item || !issueCanBePurchased(item)) return Response.json({ error: "এই সংখ্যাটি এখন কেনা যাচ্ছে না।" }, { status: 400 });
      const result = await startGuestIssueOrder(item, { email: guestEmail, phone, attemptId, origin: expected });
      return Response.json(result, { headers: { "Cache-Control": "no-store" } });
    }
    if (!session?.user.emailVerified) return Response.json({ error: "যাচাইকৃত অ্যাকাউন্টে লগইন করুন।" }, { status: 401 });
    if (kind === "popup") {
      if (!popupDepositsConfigured(session.user.email)) return Response.json({ error: "পপ-আপের অনলাইন অগ্রিম এখন চালু নেই।" }, { status: 503 });
      const payment = await preparePopupPayment(id, session.user.id);
      if (!payment) return Response.json({ error: "এই বুকিংয়ে এখন অগ্রিম দেওয়া যাচ্ছে না।" }, { status: 409 });
      const order = await cashfreeRequest("/orders", {
        method: "POST",
        headers: { "x-idempotency-key": payment.orderId },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          order_id: `hh_${payment.orderId}`,
          order_amount: payment.amountPaisa / 100,
          order_currency: "INR",
          order_expiry_time: payment.expiry.toISOString(),
          customer_details: {
            customer_id: session.user.id, customer_email: session.user.email,
            customer_phone: payment.phone, customer_name: session.user.name,
          },
          order_meta: {
            return_url: `${expected}/account/bookings?order_id={order_id}`,
            notify_url: `${expected}/api/cashfree/webhook`,
          },
        }),
      });
      if (order.order_status !== "ACTIVE" || typeof order.payment_session_id !== "string") {
        return Response.json({ error: "এই অগ্রিমের অবস্থা আপনার বুকিংয়ে দেখুন।" }, { status: 409 });
      }
      return Response.json({ paymentSessionId: order.payment_session_id, mode: paymentEnvironment() }, { headers: { "Cache-Control": "no-store" } });
    }
    if (!productCheckoutConfigured(kind)) return Response.json({error:"এই পণ্যের পেমেন্ট সুবিধা এখনো চালু হয়নি।"},{status:503});
    if (kind === "issue" && !publicIssue && !cashfreeTesterAllowed(session.user.email, catalogueEnvironment)) return Response.json({error:"পরীক্ষামূলক কেনাকাটা শুধু অনুমোদিত অ্যাকাউন্টের জন্য।"},{status:403});
    const db=getDatabase();let title:string,amountPaisa:number,durationMonths:number|null=null;
    if (kind === "issue") {
      const item = await publishedIssue(id);
      if (!item || !issueCanBePurchased(item)) return Response.json({ error: "এই সংখ্যাটি এখন কেনা যাচ্ছে না।" }, { status: 400 });
      const [owned] = await db.select({id:issueEntitlements.id}).from(issueEntitlements)
        .where(and(eq(issueEntitlements.userId,session.user.id),eq(issueEntitlements.issueId,id),isNull(issueEntitlements.revokedAt))).limit(1);
      if (owned) return Response.json({ error: "এই সংখ্যাটি আপনার সংগ্রহে আছে।" }, { status: 409 });
      title = item.title;
      amountPaisa = item.priceInPaisa;
    }
    else {
      const [item] = await db.select().from(subscriptionPlans).where(and(eq(subscriptionPlans.id, id), eq(subscriptionPlans.active, true), eq(subscriptionPlans.format, "online"))).limit(1);
      if (!item || item.priceInPaisa < 100 || !validSubscriptionTerm(item.format, item.durationMonths)) return Response.json({ error: "প্ল্যানটি পাওয়া যায়নি।" }, { status: 400 });
      if (quotedPrice !== item.priceInPaisa) return Response.json({ error: "প্ল্যানের মূল্য পরিবর্তিত হয়েছে। নতুন মূল্য দেখতে পৃষ্ঠাটি আবার খুলুন।" }, { status: 409 });
      title = item.title; amountPaisa = item.priceInPaisa; durationMonths = item.durationMonths;
    }
    const orderId=randomUUID();await db.insert(paymentOrders).values({id:orderId,userId:session.user.id,kind,issueId:kind==="issue"?id:null,planId:kind==="plan"?id:null,title,amountPaisa,durationMonths,environment:catalogueEnvironment});
    const order=await cashfreeRequest("/orders",{method:"POST",body:JSON.stringify({order_id:`hh_${orderId}`,order_amount:amountPaisa/100,order_currency:"INR",customer_details:{customer_id:session.user.id,customer_email:session.user.email,customer_phone:phone,customer_name:session.user.name},order_meta:{return_url:`${expected}/account/history?order_id={order_id}`,notify_url:`${expected}/api/cashfree/webhook`}})}, catalogueEnvironment);
    if(typeof order.payment_session_id!=="string")throw new Error("Missing payment session");
    return Response.json({paymentSessionId:order.payment_session_id,mode:catalogueEnvironment},{headers:{"Cache-Control":"no-store"}});
  }catch(error){console.error("Checkout initialization failed",error instanceof Error?error.name:"unknown error");return Response.json({error:"পেমেন্ট শুরু করা যায়নি। আবার চেষ্টা করুন।"},{status:502});}
}
