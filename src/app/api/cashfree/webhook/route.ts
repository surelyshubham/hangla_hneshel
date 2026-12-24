import { and,eq,gt,isNull,or,sql } from "drizzle-orm";
import { cashfreeCredentials,cashfreeRequest,cataloguePaymentEnvironment,paymentEnvironment,popupPaymentEnvironment } from "@/lib/cashfree";
import { verifyCashfreeSignature } from "@/lib/cashfree-signature";
import { matchesPaidOrder } from "@/lib/payment-rules";
import { getDatabase } from "@/lib/database";
import { issueEntitlements,issuePaymentReceipts,paymentOrders,printDeliveries,subscriptions } from "@/db/schema";
import { authUser } from "@/db/auth-schema";
import { settlePopupOrder } from "@/lib/popup-payments";
import { after } from "next/server";
import { processPopupNotifications, processPopupRefund } from "@/lib/popup-refunds";
import { dispatchPopupNotices } from "@/lib/popup-notices";
import { popupRefunds } from "@/db/schema";
import { isPopupId } from "@/lib/popup-rules";
import { dispatchIssuePaymentReceipt } from "@/lib/issue-payment-receipts";
export const runtime="nodejs";
export async function POST(request:Request){
  const environments = new Set([paymentEnvironment(), cataloguePaymentEnvironment(), popupPaymentEnvironment()]);
  const credentials = [...environments].flatMap(environment => {
    const config = cashfreeCredentials(environment);
    return environment && config ? [{ environment, secretKey: config.secretKey }] : [];
  });
  if (!credentials.length) return new Response(null, { status: 503 });
  if(Number(request.headers.get("content-length")??0)>65536)return new Response(null,{status:413});
  const body=await request.text();if(Buffer.byteLength(body)>65536)return new Response(null,{status:413});
  const timestamp = request.headers.get("x-webhook-timestamp") ?? "";
  const signature = request.headers.get("x-webhook-signature") ?? "";
  const verified = credentials.find(({ secretKey }) => verifyCashfreeSignature(secretKey, timestamp, body, signature));
  if (!verified) return new Response(null, { status: 401 });
  const { environment } = verified;
  let event:{type?:unknown;data?:{order?:{order_id?:unknown};refund?:{refund_id?:unknown}}};try{event=JSON.parse(body);}catch{return new Response(null,{status:400});}
  if(!event||typeof event!=="object")return new Response(null,{status:400});
  if (event.type === "REFUND_STATUS_WEBHOOK") {
    const refundId = event.data?.refund?.refund_id;
    if (typeof refundId !== "string" || !refundId.startsWith("r_") || !isPopupId(refundId.slice(2))) return new Response(null, { status: 200 });
    try {
      const [refund] = await getDatabase().select({
        bookingId: popupRefunds.bookingId, environment: paymentOrders.environment,
      }).from(popupRefunds).innerJoin(paymentOrders, eq(paymentOrders.id, popupRefunds.paymentOrderId))
        .where(and(eq(popupRefunds.id, refundId.slice(2)), eq(paymentOrders.kind, "popup")));
      if (refund) {
        if ((refund.environment ?? paymentEnvironment()) !== environment) return new Response(null, { status: 409 });
        await processPopupRefund(refund.bookingId, true);
        after(() => dispatchPopupNotices(refund.bookingId));
      }
      return new Response(null, { status: 200 });
    } catch { return new Response(null, { status: 503 }); }
  }
  if(event.type!=="PAYMENT_SUCCESS_WEBHOOK")return new Response(null,{status:200});
  const externalId=event.data?.order?.order_id;if(typeof externalId!=="string"||!/^hh_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(externalId))return new Response(null,{status:400});
  try{
    const id=externalId.slice(3),db=getDatabase(),[local]=await db.select().from(paymentOrders).where(eq(paymentOrders.id,id)).limit(1);if(!local)return new Response(null,{status:404});
    if ((local.environment ?? paymentEnvironment()) !== environment) return new Response(null, { status: 409 });
    const remote=await cashfreeRequest(`/orders/${externalId}`, {}, environment);if(!matchesPaidOrder({id:externalId,amountPaisa:local.amountPaisa},remote))return new Response(null,{status:409});
    if (local.kind === "popup") {
      const bookingId = await settlePopupOrder(local.id, "paid");
      if (!bookingId) return new Response(null, { status: 409 });
      after(() => processPopupNotifications(bookingId));
      return new Response(null, { status: 200 });
    }
    await db.transaction(async tx => {
      const [order] = await tx.select().from(paymentOrders).where(eq(paymentOrders.id, id)).for("update");
      if (!order) throw new Error("Order missing");
      if (order.status === "paid") return;
      if (order.status !== "pending") throw new Error("Invalid order state");
      const paidAt = new Date();
      let recipient = order.guestEmail;
      if (order.kind === "issue" && order.issueId) {
        if (order.userId) {
          await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${order.userId}))`);
          await tx.insert(issueEntitlements).values({ userId: order.userId, issueId: order.issueId })
            .onConflictDoUpdate({ target: [issueEntitlements.userId, issueEntitlements.issueId], set: { revokedAt: null, grantedAt: paidAt } });
        }
      } else if (order.userId && order.kind === "plan" && order.durationMonths && order.durationMonths > 0) {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${order.userId}))`);
        const [existing] = await tx.select({ latest: sql<Date | null>`max(${subscriptions.endsAt})` }).from(subscriptions)
          .where(and(eq(subscriptions.userId, order.userId), gt(subscriptions.endsAt, paidAt), or(isNull(subscriptions.revokedAt), gt(subscriptions.revokedAt, paidAt))));
        const start = existing?.latest && new Date(existing.latest) > paidAt ? new Date(existing.latest) : paidAt;
        await tx.insert(subscriptions).values({ userId: order.userId, sourceOrderId: id, startsAt: start,
          endsAt: sql`(${start.toISOString()}::timestamptz at time zone 'Asia/Kolkata' + make_interval(months => ${order.durationMonths})) at time zone 'Asia/Kolkata'` });
      } else if (order.kind === "print_plan" && order.guestEmail && !order.userId) {
        const [delivery] = await tx.select({ id: printDeliveries.orderId }).from(printDeliveries).where(eq(printDeliveries.orderId, id));
        if (!delivery) throw new Error("Print delivery address missing");
      } else throw new Error("Invalid order product");
      if (order.userId) {
        const [account] = await tx.select({ email: authUser.email }).from(authUser).where(eq(authUser.id, order.userId));
        recipient = account?.email ?? null;
      }
      if (recipient) await tx.insert(issuePaymentReceipts).values({
        orderId: id, recipient, guest: !order.userId, sandbox: environment === "sandbox",
      }).onConflictDoNothing();
      await tx.update(paymentOrders).set({ status: "paid", paidAt }).where(eq(paymentOrders.id, id));
    });
    if (!await dispatchIssuePaymentReceipt(id)) return new Response(null, { status: 503 });
    return new Response(null,{status:200});
  }catch(error){console.error("Payment verification failed",error instanceof Error?error.name:"unknown error");return new Response(null,{status:503});}
}
