import "server-only";
import { and, asc, eq, gt, isNotNull, or, sql } from "drizzle-orm";
import { popupBookings, popupSlots, restaurants } from "@/db/schema";
import { cashfreeConfigured } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";

export function popupDepositsConfigured() {
  return process.env.ENABLE_POPUP_DEPOSITS === "true" && cashfreeConfigured();
}

export function bookingConsumesCapacity(now: Date) {
  return or(
    eq(popupBookings.status, "confirmed"),
    and(
      eq(popupBookings.status, "awaiting_deposit"),
      or(gt(popupBookings.holdUntil, now), isNotNull(popupBookings.paymentOrderId)),
    ),
  );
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
