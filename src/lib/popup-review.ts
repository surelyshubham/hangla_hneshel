import "server-only";
import { and, eq } from "drizzle-orm";
import { paymentOrders, popupBookings, popupReplacements, popupSlots, restaurants } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { availablePopupCapacity, lockPopupReader } from "@/lib/popup-data";
import { queuePopupNotice } from "@/lib/popup-notices";
import { queuePopupRefund } from "@/lib/popup-refunds";
import { bookingDateInIndia, bookingRefundPaisa, popupPrice } from "@/lib/popup-rules";

export async function reviewPopupBooking(id: string, reviewerId: string, approve: boolean, reason: string) {
  return getDatabase().transaction(async tx => {
    const [record] = await tx.select({ userId: popupBookings.userId }).from(popupBookings).where(eq(popupBookings.id, id));
    if (!record) return false;
    await lockPopupReader(tx, record.userId);
    const [item] = await tx.select({ booking: popupBookings, slot: popupSlots, order: paymentOrders })
      .from(popupBookings).innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
      .innerJoin(paymentOrders, eq(paymentOrders.id, popupBookings.paymentOrderId))
      .where(eq(popupBookings.id, id)).for("update", { of: popupBookings });
    if (!item || !item.booking.approvalRequired || item.booking.status !== "pending_approval" || item.order.status !== "paid") return false;
    const now = new Date();
    if (approve && (!item.slot.active || item.slot.startsAt <= now)) return false;
    await tx.update(popupBookings).set({ status: approve ? "confirmed" : "declined", reviewedBy: reviewerId,
      reviewedAt: now, reviewReason: reason, updatedAt: now }).where(eq(popupBookings.id, id));
    if (!approve) await queuePopupRefund(tx, id, item.order.id, bookingRefundPaisa(item.order.amountPaisa, item.booking.depositInPaisa, "merchant"), "admin_declined");
    await queuePopupNotice(tx, id, approve ? "approved" : "declined");
    return true;
  });
}

export async function reviewPopupReplacement(id: string, reviewerId: string, approve: boolean, reason: string) {
  return getDatabase().transaction(async tx => {
    const [record] = await tx.select({ userId: popupBookings.userId }).from(popupReplacements)
      .innerJoin(popupBookings, eq(popupBookings.id, popupReplacements.bookingId)).where(eq(popupReplacements.id, id));
    if (!record) return null;
    await lockPopupReader(tx, record.userId);
    const [item] = await tx.select({ change: popupReplacements, booking: popupBookings, originalStart: popupSlots.startsAt })
      .from(popupReplacements).innerJoin(popupBookings, eq(popupBookings.id, popupReplacements.bookingId))
      .innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
      .where(and(eq(popupReplacements.id, id), eq(popupReplacements.status, "pending")))
      .for("update", { of: [popupBookings, popupReplacements] });
    if (!item || item.booking.status !== "confirmed" || item.booking.slotId !== item.change.originalSlotId) return null;
    const now = new Date();
    const { change, booking } = item;
    if (approve) {
      const [target] = await tx.select({ slot: popupSlots, venue: restaurants }).from(popupSlots)
        .innerJoin(restaurants, eq(restaurants.id, popupSlots.restaurantId))
        .where(eq(popupSlots.id, change.slotId)).for("update", { of: popupSlots });
      if (!target || !target.venue.active || !target.slot.active || target.slot.startsAt <= now || item.originalStart <= now ||
          bookingDateInIndia(target.slot.startsAt) !== bookingDateInIndia(item.originalStart)) return null;
      const event = target.slot.kind === "event";
      const capacity = await availablePopupCapacity(tx, target.slot, now, booking.id);
      if ((event ? change.partySize : 1) > capacity ||
          (!event && (change.partySize < target.venue.minGuests || change.partySize > target.venue.maxGuests))) return null;
      const price = popupPrice(target.slot.kind, target.venue.priceUnit, event ? target.slot.ticketPriceInPaisa : target.venue.priceInPaisa, 0, change.partySize);
      if (price.totalInPaisa !== change.totalInPaisa || change.totalInPaisa < booking.depositInPaisa) return null;
      await tx.update(popupBookings).set({ slotId: change.slotId, partySize: change.partySize, phone: change.phone,
        purpose: change.purpose, requirements: change.requirements, totalInPaisa: change.totalInPaisa,
        updatedAt: now }).where(eq(popupBookings.id, booking.id));
    }
    await tx.update(popupReplacements).set({ status: approve ? "approved" : "declined", reviewedBy: reviewerId,
      reviewedAt: now, reviewReason: reason }).where(eq(popupReplacements.id, id));
    await queuePopupNotice(tx, booking.id, approve ? "replacement-approved" : "replacement-declined", change.id,
      approve ? change.slotId : change.originalSlotId);
    return booking.id;
  });
}

export async function cancelReaderPopup(id: string, userId: string) {
  return getDatabase().transaction(async tx => {
    await lockPopupReader(tx, userId);
    const [item] = await tx.select({ booking: popupBookings, startsAt: popupSlots.startsAt, order: paymentOrders })
      .from(popupBookings).innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
      .leftJoin(paymentOrders, eq(paymentOrders.id, popupBookings.paymentOrderId))
      .where(and(eq(popupBookings.id, id), eq(popupBookings.userId, userId))).for("update", { of: popupBookings });
    const now = new Date();
    if (!item || item.startsAt <= now || !["awaiting_deposit", "pending_approval", "confirmed"].includes(item.booking.status)) return false;
    await tx.update(popupBookings).set({ status: "cancelled", updatedAt: now }).where(eq(popupBookings.id, id));
    await tx.update(popupReplacements).set({ status: "cancelled", reviewedAt: now })
      .where(and(eq(popupReplacements.bookingId, id), eq(popupReplacements.status, "pending")));
    if (item.order?.status === "paid") await queuePopupRefund(tx, id, item.order.id,
      bookingRefundPaisa(item.order.amountPaisa, item.booking.depositInPaisa, "customer"), "customer_cancelled");
    return true;
  });
}
