import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { paymentOrders, popupRefunds } from "@/db/schema";
import { CashfreeRequestError, cashfreeRequest, paymentEnvironment } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import type { PopupTransaction } from "@/lib/popup-data";
import { dispatchPopupNotices, queuePopupNotice } from "@/lib/popup-notices";

export async function queuePopupRefund(tx: PopupTransaction, bookingId: string, paymentOrderId: string, amountPaisa: number, reason: string) {
  if (amountPaisa > 0) await tx.insert(popupRefunds).values({ bookingId, paymentOrderId, amountPaisa, reason }).onConflictDoNothing();
}

export async function processPopupRefund(bookingId: string, fetchOnly = false) {
  const db = getDatabase();
  const [refund] = await db.select({ refund: popupRefunds, orderStatus: paymentOrders.status,
    amountPaid: paymentOrders.amountPaisa, environment: paymentOrders.environment })
    .from(popupRefunds).innerJoin(paymentOrders, eq(paymentOrders.id, popupRefunds.paymentOrderId))
    .where(and(eq(popupRefunds.bookingId, bookingId), eq(paymentOrders.kind, "popup"))).limit(1);
  if (!refund || refund.orderStatus !== "paid" || refund.refund.status === "succeeded" || refund.refund.amountPaisa > refund.amountPaid) return;
  const { id, amountPaisa, paymentOrderId, status } = refund.refund;
  const environment = refund.environment ?? paymentEnvironment();
  const orderId = `hh_${paymentOrderId}`;
  const refundId = `r_${id}`;
  const path = `/orders/${orderId}/refunds`;
  const options = { signal: AbortSignal.timeout(12000) };
  let remote;
  if (fetchOnly || status !== "queued") remote = await cashfreeRequest(`${path}/${refundId}`, options, environment);
  else {
    try {
      remote = await cashfreeRequest(path, { ...options, method: "POST", headers: { "x-idempotency-key": id },
        body: JSON.stringify({ refund_id: refundId, refund_amount: amountPaisa / 100, refund_speed: "STANDARD",
          refund_note: environment === "sandbox" ? "SUCCESS" : "Hangla pop-up booking deposit refund" }) }, environment);
    } catch (error) {
      if (!(error instanceof CashfreeRequestError) || ![400, 409, 422].includes(error.status)) throw error;
      remote = await cashfreeRequest(`${path}/${refundId}`, { signal: AbortSignal.timeout(12000) }, environment);
    }
  }
  if (remote?.refund_id !== refundId || remote.order_id !== orderId ||
      Math.round(Number(remote.refund_amount) * 100) !== amountPaisa ||
      (remote.refund_currency && remote.refund_currency !== "INR")) throw new Error("Unexpected Cashfree refund receipt");
  const result = remote.refund_status === "SUCCESS" ? "succeeded" :
    ["CANCELLED", "FAILED", "REJECTED"].includes(remote.refund_status) ? "failed" : "processing";
  await db.transaction(async tx => {
    const [updated] = await tx.update(popupRefunds).set({ status: result, updatedAt: new Date() })
      .where(and(eq(popupRefunds.id, id), ne(popupRefunds.status, "succeeded"))).returning({ id: popupRefunds.id });
    if (updated && result === "succeeded") await queuePopupNotice(tx, bookingId, "refunded", id);
  });
}

export async function processPopupNotifications(bookingId: string) {
  try { await processPopupRefund(bookingId); }
  catch (error) { console.error("Booking refund pending", error instanceof Error ? error.name : "unknown"); }
  await dispatchPopupNotices(bookingId);
}
