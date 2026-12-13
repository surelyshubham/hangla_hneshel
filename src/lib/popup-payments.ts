import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { paymentOrders, popupBookings, popupSlots } from "@/db/schema";
import { CashfreeRequestError, cashfreeRequest, paymentEnvironment } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import { matchesPaidOrder } from "@/lib/payment-rules";
import { lockPopupReader } from "@/lib/popup-data";
import { queuePopupNotice } from "@/lib/popup-notices";
import { queuePopupRefund } from "@/lib/popup-refunds";

export async function preparePopupPayment(bookingId: string, userId: string) {
  return getDatabase().transaction(async tx => {
    const owner = and(eq(popupBookings.id, bookingId), eq(popupBookings.userId, userId));
    const [reference] = await tx.select({ slotId: popupBookings.slotId }).from(popupBookings).where(owner);
    if (!reference) return null;

    // Use the same lock as seat allocation so an expired hold cannot be revived.
    const [slot] = await tx.select({ title: popupSlots.title }).from(popupSlots)
      .where(eq(popupSlots.id, reference.slotId)).for("update");
    const [booking] = await tx.select().from(popupBookings).where(owner).for("update");
    if (!slot || !booking || booking.status !== "awaiting_deposit" ||
        !booking.holdUntil || booking.holdUntil <= new Date() || booking.depositInPaisa < 100) return null;

    const title = `পপ-আপ অগ্রিম · ${slot.title}`;
    const amountPaisa = booking.depositInPaisa + booking.gatewayFeeInPaisa;
    const orderId = booking.paymentOrderId ?? randomUUID();
    if (!booking.paymentOrderId) {
      await tx.insert(paymentOrders).values({
        id: orderId, userId, kind: "popup", title, amountPaisa, environment: paymentEnvironment(),
      });
      await tx.update(popupBookings).set({ paymentOrderId: orderId }).where(owner);
    }
    return { orderId, phone: booking.phone, amountPaisa, expiry: booking.holdUntil };
  });
}

export async function settlePopupOrder(id: string, status: "paid" | "expired") {
  return getDatabase().transaction(async tx => {
    const [owner] = await tx.select({ userId: paymentOrders.userId }).from(paymentOrders)
      .where(and(eq(paymentOrders.id, id), eq(paymentOrders.kind, "popup")));
    if (!owner?.userId) return null;
    await lockPopupReader(tx, owner.userId);
    const [order] = await tx.select().from(paymentOrders).where(eq(paymentOrders.id, id)).for("update");
    if (order?.kind !== "popup" || !order.userId) return null;
    const [item] = await tx.select({ booking: popupBookings, startsAt: popupSlots.startsAt, active: popupSlots.active })
      .from(popupBookings).innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
      .where(and(eq(popupBookings.paymentOrderId, id), eq(popupBookings.userId, order.userId)))
      .for("update", { of: popupBookings });
    if (!item || item.booking.depositInPaisa + item.booking.gatewayFeeInPaisa !== order.amountPaisa) return null;
    const { booking } = item;
    if (order.status === status) return booking.id;
    const late = booking.approvalRequired && status === "paid" &&
      (booking.status === "cancelled" || booking.status === "expired" || item.startsAt <= new Date() || !item.active);
    if (order.status !== "pending" && !(late && order.status === "expired")) return null;
    if (booking.status !== "awaiting_deposit" && !late && !(status === "expired" && booking.status === "cancelled")) return null;
    const next = status === "expired" || late ? (booking.status === "cancelled" ? "cancelled" : "expired") :
      booking.approvalRequired ? "pending_approval" : "confirmed";
    await tx.update(popupBookings).set({ status: next, updatedAt: new Date() }).where(eq(popupBookings.id, booking.id));
    await tx.update(paymentOrders).set({
      status, ...(status === "paid" ? { paidAt: new Date() } : {}),
    }).where(eq(paymentOrders.id, id));
    if (late) await queuePopupRefund(tx, booking.id, id, order.amountPaisa, "late_payment");
    if (next === "pending_approval") await queuePopupNotice(tx, booking.id, "request");
    return booking.id;
  });
}

export async function reconcilePopupOrder(bookingId: string): Promise<"paid" | "expired" | "pending"> {
  const [item] = await getDatabase().select({
    id: paymentOrders.id, amountPaisa: paymentOrders.amountPaisa,
    status: paymentOrders.status, holdUntil: popupBookings.holdUntil,
  }).from(popupBookings).innerJoin(paymentOrders, eq(paymentOrders.id, popupBookings.paymentOrderId))
    .where(and(eq(popupBookings.id, bookingId), eq(paymentOrders.kind, "popup")));
  if (!item) return "pending";
  if (item.status === "paid" || item.status === "expired") return item.status;

  const expected = { id: `hh_${item.id}`, amountPaisa: item.amountPaisa };
  let remote;
  try {
    remote = await cashfreeRequest(`/orders/${expected.id}`, { signal: AbortSignal.timeout(12000) });
  } catch (error) {
    // Once the order deadline has passed, a missing Cashfree order cannot collect a deposit.
    if (error instanceof CashfreeRequestError && error.status === 404 &&
        item.holdUntil && Date.now() >= item.holdUntil.getTime() + 60_000) {
      return await settlePopupOrder(item.id, "expired") ? "expired" : "pending";
    }
    throw error;
  }
  if (matchesPaidOrder(expected, remote)) return await settlePopupOrder(item.id, "paid") ? "paid" : "pending";
  if (remote?.order_id === expected.id && ["EXPIRED", "TERMINATED"].includes(remote.order_status)) {
    return await settlePopupOrder(item.id, "expired") ? "expired" : "pending";
  }
  return "pending";
}
