import { and,eq,gt,isNull,or,sql } from "drizzle-orm";
import { cashfreeCredentialsConfigured,cashfreeRequest } from "@/lib/cashfree";
import { verifyCashfreeSignature } from "@/lib/cashfree-signature";
import { matchesPaidOrder } from "@/lib/payment-rules";
import { getDatabase } from "@/lib/database";
import { issueEntitlements,paymentOrders,subscriptions } from "@/db/schema";
import { settlePopupOrder } from "@/lib/popup-payments";
export const runtime="nodejs";
export async function POST(request:Request){
  if(!cashfreeCredentialsConfigured())return new Response(null,{status:503});
  if(Number(request.headers.get("content-length")??0)>65536)return new Response(null,{status:413});
  const body=await request.text();if(Buffer.byteLength(body)>65536)return new Response(null,{status:413});
  if(!verifyCashfreeSignature(process.env.CASHFREE_SECRET_KEY!,request.headers.get("x-webhook-timestamp")??"",body,request.headers.get("x-webhook-signature")??""))return new Response(null,{status:401});
  let event:{type?:unknown;data?:{order?:{order_id?:unknown}}};try{event=JSON.parse(body);}catch{return new Response(null,{status:400});}
  if(!event||typeof event!=="object")return new Response(null,{status:400});
  if(event.type!=="PAYMENT_SUCCESS_WEBHOOK")return new Response(null,{status:200});
  const externalId=event.data?.order?.order_id;if(typeof externalId!=="string"||!/^hh_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(externalId))return new Response(null,{status:400});
  try{
    const id=externalId.slice(3),db=getDatabase(),[local]=await db.select().from(paymentOrders).where(eq(paymentOrders.id,id)).limit(1);if(!local)return new Response(null,{status:404});
    const remote=await cashfreeRequest(`/orders/${externalId}`);if(!matchesPaidOrder({id:externalId,amountPaisa:local.amountPaisa},remote))return new Response(null,{status:409});
    if (local.kind === "popup") return new Response(null, { status: await settlePopupOrder(local.id, "paid") ? 200 : 409 });
    await db.transaction(async tx=>{
      const [order]=await tx.select().from(paymentOrders).where(eq(paymentOrders.id,id)).for("update");if(!order)throw new Error("Order missing");if(order.status==="paid")return;if(order.status!=="pending")throw new Error("Invalid order state");
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${order.userId}))`);
      if(order.kind==="issue" && order.issueId){await tx.insert(issueEntitlements).values({userId:order.userId,issueId:order.issueId}).onConflictDoUpdate({target:[issueEntitlements.userId,issueEntitlements.issueId],set:{revokedAt:null,grantedAt:new Date()}});}
      else if(order.kind==="plan" && order.durationMonths && order.durationMonths>0){const now=new Date();const [existing]=await tx.select({latest:sql<Date|null>`max(${subscriptions.endsAt})`}).from(subscriptions).where(and(eq(subscriptions.userId,order.userId),gt(subscriptions.endsAt,now),or(isNull(subscriptions.revokedAt),gt(subscriptions.revokedAt,now))));const start=existing?.latest && new Date(existing.latest)>now?new Date(existing.latest):now;await tx.insert(subscriptions).values({userId:order.userId,startsAt:start,endsAt:sql`${start.toISOString()}::timestamptz + make_interval(months => ${order.durationMonths})`});}
      else throw new Error("Invalid order product");
      await tx.update(paymentOrders).set({status:"paid",paidAt:new Date()}).where(eq(paymentOrders.id,id));
    });
    return new Response(null,{status:200});
  }catch(error){console.error("Payment verification failed",error instanceof Error?error.name:"unknown error");return new Response(null,{status:503});}
}
