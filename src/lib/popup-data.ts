import "server-only";
import { and, asc, eq, gt, isNotNull, ne, or, sql } from "drizzle-orm";
import { popupBookings, popupReplacements, popupSlots, restaurants } from "@/db/schema";
import { cashfreeConfigured, cashfreeCredentials, cashfreeTesterAllowed, popupPaymentEnvironment, sandboxCheckoutTesters } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import { bookingEmailConfigured, bookingAlertRecipient } from "@/lib/brevo";

export function popupDepositProviderConfigured(environment = popupPaymentEnvironment()) {
  if (process.env.ENABLE_POPUP_DEPOSITS !== "true" || !cashfreeCredentials(environment)) return false;
  if (environment === "production") return bookingEmailConfigured() && Boolean(bookingAlertRecipient());
  return cashfreeConfigured(environment) || popupApprovalEnabled();
}

export function popupDepositsConfigured(email: string, environment = popupPaymentEnvironment()) {
  if (!popupDepositProviderConfigured(environment)) return false;
  if (environment !== "sandbox") return true;
  return sandboxCheckoutTesters(environment).length
    ? cashfreeTesterAllowed(email, environment) : cashfreeConfigured(environment);
}

export function popupApprovalEnabled() {
  return popupPaymentEnvironment() === "production" || process.env.ENABLE_POPUP_APPROVAL === "true";
}

export function popupBookingNotice(reader: { email: string; emailVerified: boolean }) {
  if (!reader.emailVerified) return "বুকিং করতে আপনার ইমেল যাচাই করুন।";
  if (!popupApprovalEnabled() || popupDepositsConfigured(reader.email)) return null;
  return popupDepositProviderConfigured() && sandboxCheckoutTesters(popupPaymentEnvironment()).length
    ? "পরীক্ষামূলক বুকিং শুধু অনুমোদিত অ্যাকাউন্টের জন্য। অনুমোদিত ইমেল দিয়ে লগইন করুন।"
    : "অনলাইন বুকিং এখন বন্ধ আছে।";
}

export type PopupTransaction = Parameters<Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]>[0];

export function lockPopupReader(tx: PopupTransaction, userId: string) {
  return tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'popup:' + userId}))`);
}

export async function availablePopupCapacity(tx: PopupTransaction, slot: typeof popupSlots.$inferSelect, now: Date, exceptBookingId?: string) {
  const [capacity] = await tx.select({ used: sql<number>`coalesce(sum(${slot.kind === "private" ? sql`1` : popupBookings.partySize}), 0)::int` })
    .from(popupBookings).where(and(eq(popupBookings.slotId, slot.id), bookingConsumesCapacity(now),
      exceptBookingId ? ne(popupBookings.id, exceptBookingId) : undefined));
  return slot.capacity - capacity.used;
}

export function bookingConsumesCapacity(now: Date) {
  return or(
    eq(popupBookings.status, "confirmed"),
    eq(popupBookings.status, "pending_approval"),
    and(
      eq(popupBookings.status, "awaiting_deposit"),
      or(gt(popupBookings.holdUntil, now), isNotNull(popupBookings.paymentOrderId)),
    ),
  );
}

export function readerPopupBookings(userId: string) {
  const now = new Date();
  return getDatabase().select({ booking: popupBookings, slot: popupSlots, replacementId: popupReplacements.id })
    .from(popupBookings).innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
    .leftJoin(popupReplacements, and(eq(popupReplacements.bookingId, popupBookings.id), eq(popupReplacements.status, "pending")))
    .where(and(eq(popupBookings.userId, userId), gt(popupSlots.startsAt, now), bookingConsumesCapacity(now)))
    .orderBy(asc(popupSlots.startsAt));
}

export function upcomingPopups(options: { id?: string; restaurantId?: string; kind?: "private" | "event" } = {}) {
  const now = new Date();
  return getDatabase().select({
    slot: popupSlots,
    restaurantName: restaurants.name,
    city: restaurants.city,
    neighborhood: restaurants.neighborhood,
    minGuests: restaurants.minGuests,
    maxGuests: restaurants.maxGuests,
    priceInPaisa: restaurants.priceInPaisa,
    priceUnit: restaurants.priceUnit,
    used: sql<number>`coalesce((
      select sum(case when ${popupSlots.kind} = 'private' then 1 else ${popupBookings.partySize} end)
      from ${popupBookings}
      where ${popupBookings.slotId} = ${popupSlots.id} and ${bookingConsumesCapacity(now)}
    ), 0)::int`,
  }).from(popupSlots)
    .innerJoin(restaurants, eq(restaurants.id, popupSlots.restaurantId))
    .where(and(
      eq(restaurants.active, true),
      eq(popupSlots.active, true),
      gt(popupSlots.startsAt, now),
      options.id ? eq(popupSlots.id, options.id) : undefined,
      options.restaurantId ? eq(popupSlots.restaurantId, options.restaurantId) : undefined,
      options.kind ? eq(popupSlots.kind, options.kind) : undefined,
    ))
    .orderBy(asc(popupSlots.startsAt));
}
