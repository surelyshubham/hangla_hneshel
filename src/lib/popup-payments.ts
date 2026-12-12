import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { paymentOrders, popupBookings, popupSlots } from "@/db/schema";
import { CashfreeRequestError, cashfreeRequest } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import { matchesPaidOrder } from "@/lib/payment-rules";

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
    const orderId = booking.paymentOrderId ?? randomUUID();
    if (!booking.paymentOrderId) {
      await tx.insert(paymentOrders).values({
        id: orderId, userId, kind: "popup", title, amountPaisa: booking.depositInPaisa,
      });
      await tx.update(popupBookings).set({ paymentOrderId: orderId }).where(owner);
    }
    return { orderId, phone: booking.phone, amountPaisa: booking.depositInPaisa, expiry: booking.holdUntil };
  });
}

export async function settlePopupOrder(id: string, status: "paid" | "expired") {
  return getDatabase().transaction(async tx => {
    const [order] = await tx.select().from(paymentOrders).where(eq(paymentOrders.id, id)).for("update");
    if (order?.kind !== "popup") return false;
    if (order.status === status) return true;
    if (order.status !== "pending") return false;
    const [updated] = await tx.update(popupBookings).set({
      status: status === "paid" ? "confirmed" : "expired", updatedAt: new Date(),
    }).where(and(
      eq(popupBookings.paymentOrderId, id),
      eq(popupBookings.userId, order.userId),
      eq(popupBookings.depositInPaisa, order.amountPaisa),
      eq(popupBookings.status, "awaiting_deposit"),
    )).returning({ id: popupBookings.id });
    if (!updated) return false;
    await tx.update(paymentOrders).set({
      status, ...(status === "paid" ? { paidAt: new Date() } : {}),
    }).where(eq(paymentOrders.id, id));
    return true;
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
