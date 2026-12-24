import "server-only";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { authUser } from "@/db/auth-schema";
import { paymentOrders, popupBookings, popupNotices, popupSlots, restaurants } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import type { PopupTransaction } from "@/lib/popup-data";
import { formatPopupDate } from "@/lib/popup-rules";
import { bookingAlertRecipient, bookingEmailConfigured, sendBookingEmail } from "@/lib/brevo";

const subjects = {
  request: "নতুন পপ-আপ বুকিং অনুরোধ",
  "replacement-request": "পপ-আপ বুকিং বদলের অনুরোধ",
  approved: "আপনার পপ-আপ বুকিং নিশ্চিত হয়েছে",
  declined: "আপনার পপ-আপ বুকিং অনুরোধ অনুমোদন পায়নি",
  "replacement-approved": "আপনার পপ-আপ বুকিং বদলানো হয়েছে",
  "replacement-declined": "বদলের অনুরোধ অনুমোদন পায়নি। আগের বুকিং সক্রিয় আছে।",
  refunded: "আপনার পপ-আপের টাকা ফেরত দেওয়া হয়েছে",
};

export async function queuePopupNotice(tx: PopupTransaction, bookingId: string, kind: keyof typeof subjects,
  reference = bookingId, targetSlotId?: string, partySize?: number) {
  if (!process.env.BETTER_AUTH_URL) return;
  const [booking] = await tx.select({ email: authUser.email, partySize: popupBookings.partySize,
    slotId: popupBookings.slotId, reason: popupBookings.reviewReason }).from(popupBookings)
    .innerJoin(authUser, eq(authUser.id, popupBookings.userId)).where(eq(popupBookings.id, bookingId));
  if (!booking) return;
  const [slot] = await tx.select({ title: popupSlots.title, start: popupSlots.startsAt, venue: restaurants.name }).from(popupSlots)
    .innerJoin(restaurants, eq(restaurants.id, popupSlots.restaurantId)).where(eq(popupSlots.id, targetSlotId ?? booking.slotId));
  if (!slot) return;
  const admin = kind === "request" || kind === "replacement-request";
  const path = admin ? `/admin/pop-ups#booking-${bookingId}` : `/account/bookings#${bookingId}`;
  const subject = subjects[kind];
  const status = admin ? "বুকিং পেমেন্ট যাচাই হয়েছে বা আগের বুকিং বদলের অনুরোধ এসেছে। অনুমোদন দিতে প্যানেলে যান।" : booking.reason;
  await tx.insert(popupNotices).values({
    key: `${kind}:${reference}`, bookingId, kind, subject,
    recipient: admin ? bookingAlertRecipient() : booking.email,
    body: [subject, slot.title, slot.venue, `${formatPopupDate(slot.start)} (IST)`,
      `অতিথি বা আসন ${partySize ?? booking.partySize}`, `বুকিং নম্বর ${bookingId}`, status, new URL(path, process.env.BETTER_AUTH_URL).href].filter(Boolean).join("\n"),
  }).onConflictDoNothing();
}

export async function dispatchPopupNotices(bookingId: string) {
  if (!bookingEmailConfigured()) return;
  const db = getDatabase();
  const pending = await db.select({ notice: popupNotices, environment: paymentOrders.environment }).from(popupNotices)
    .innerJoin(popupBookings, eq(popupBookings.id, popupNotices.bookingId))
    .leftJoin(paymentOrders, eq(paymentOrders.id, popupBookings.paymentOrderId))
    .where(and(eq(popupNotices.bookingId, bookingId), isNull(popupNotices.acceptedAt)));
  for (const { notice, environment } of pending) {
    const recipient = notice.recipient || bookingAlertRecipient();
    if (!recipient) continue;
    const now = new Date();
    const [claimed] = await db.update(popupNotices).set({ attempts: notice.attempts + 1, lastAttemptAt: now }).where(and(
      eq(popupNotices.key, notice.key), eq(popupNotices.attempts, notice.attempts), isNull(popupNotices.acceptedAt),
      or(isNull(popupNotices.lastAttemptAt), lt(popupNotices.lastAttemptAt, new Date(now.getTime() - 30_000))),
    )).returning({ key: popupNotices.key });
    if (!claimed) continue;
    try {
      const messageId = await sendBookingEmail(recipient, notice.subject, notice.body, environment !== "production");
      await db.update(popupNotices).set({ acceptedAt: new Date(), providerId: messageId }).where(eq(popupNotices.key, notice.key));
    } catch (error) {
      console.error("Booking email pending", notice.kind, error instanceof Error ? error.name : "unknown");
    }
  }
}
