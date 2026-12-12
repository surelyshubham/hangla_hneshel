"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { popupBookings, popupSlots, restaurants } from "@/db/schema";
import { requireReader } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { bookingConsumesCapacity, popupDepositsConfigured } from "@/lib/popup-data";
import { isPopupId, normalizePopupPhone, popupPrice } from "@/lib/popup-rules";

const holdMinutes = 20;

export async function reservePopup(_previous: { message: string }, form: FormData) {
  const reader = await requireReader();
  if (!reader.emailVerified) return { message: "বুকিং করতে আপনার ইমেল যাচাই করুন।" };
  const input = (key: string) => String(form.get(key) ?? "").trim();
  const slotId = input("slotId");
  const partySize = Number(input("partySize"));
  const phone = normalizePopupPhone(input("phone"));
  const purpose = input("purpose");
  const requirements = input("requirements");
  const displayedTotal = input("total");
  const displayedDeposit = input("deposit");
  if (!isPopupId(slotId) || !phone || !Number.isInteger(partySize) || partySize < 1 ||
      partySize > 10000 || purpose.length > 140 || requirements.length > 1500 ||
      !displayedTotal || !displayedDeposit) {
    return { message: "অতিথির সংখ্যা, ফোন নম্বর ও অনুষ্ঠানের তথ্য যাচাই করুন।" };
  }

  let result: { message: string } | { id: string; restaurantId: string; awaitingDeposit: boolean };
  try {
    result = await getDatabase().transaction(async tx => {
      // Serialize seat allocation for the entire slot, including private reservations.
      const [slot] = await tx.select().from(popupSlots).where(eq(popupSlots.id, slotId)).for("update");
      const now = new Date();
      if (!slot?.active || slot.startsAt <= now) return { message: "এই সময় আর বুক করা যাচ্ছে না।" };
      const [venue] = await tx.select({
        active: restaurants.active, minGuests: restaurants.minGuests, maxGuests: restaurants.maxGuests,
        priceUnit: restaurants.priceUnit, priceInPaisa: restaurants.priceInPaisa,
      }).from(restaurants).where(eq(restaurants.id, slot.restaurantId));
      if (!venue?.active) return { message: "রেস্তোরাঁটি এখন বুকিং নিচ্ছে না।" };

      const active = and(eq(popupBookings.slotId, slot.id), bookingConsumesCapacity(now));
      const [existing] = await tx.select({ id: popupBookings.id, status: popupBookings.status }).from(popupBookings)
        .where(and(active, eq(popupBookings.userId, reader.id))).limit(1);
      if (existing) return { id: existing.id, restaurantId: slot.restaurantId, awaitingDeposit: existing.status === "awaiting_deposit" };

      if (slot.kind === "private" && (partySize < venue.minGuests || partySize > venue.maxGuests || !purpose)) {
        return { message: "রেস্তোরাঁর অতিথি সীমার মধ্যে সংখ্যা দিন এবং অনুষ্ঠানের ধরন লিখুন।" };
      }
      const [capacity] = await tx.select({
        used: sql<number>`coalesce(sum(${slot.kind === "private" ? sql`1` : popupBookings.partySize}), 0)::int`,
      }).from(popupBookings).where(active);
      if (capacity.used + (slot.kind === "private" ? 1 : partySize) > slot.capacity) {
        return { message: "এই সময়ে পর্যাপ্ত আসন নেই। অন্য সময় বা কম আসন বেছে নিন।" };
      }
      const price = popupPrice(
        slot.kind, venue.priceUnit,
        slot.kind === "private" ? venue.priceInPaisa : slot.ticketPriceInPaisa,
        slot.depositInPaisa, partySize,
      );
      const deposit = popupDepositsConfigured() ? price.depositInPaisa : 0;
      if (displayedTotal !== String(price.totalInPaisa) || displayedDeposit !== String(deposit)) {
        return { message: "বুকিংয়ের মূল্য বা অগ্রিম বদলেছে। পৃষ্ঠা রিফ্রেশ করে নতুন মূল্য দেখুন।" };
      }
      if (deposit > 0 && deposit < 100) return { message: "অগ্রিমের মূল্য যাচাই করতে আমাদের সঙ্গে যোগাযোগ করুন।" };
      const [booking] = await tx.insert(popupBookings).values({
        slotId: slot.id, userId: reader.id, phone, partySize, purpose, requirements,
        totalInPaisa: price.totalInPaisa, depositInPaisa: deposit,
        status: deposit ? "awaiting_deposit" : "confirmed",
        holdUntil: deposit ? new Date(Math.min(slot.startsAt.getTime(), now.getTime() + holdMinutes * 60_000)) : null,
      }).returning({ id: popupBookings.id });
      return { id: booking.id, restaurantId: slot.restaurantId, awaitingDeposit: deposit > 0 };
    });
  } catch {
    return { message: "বুকিং সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" };
  }

  if ("message" in result) return result;
  revalidatePath("/admin/pop-ups");
  revalidatePath("/account/pop-ups");
  revalidatePath(`/account/restaurants/${result.restaurantId}`);
  revalidatePath("/account/bookings");
  redirect(result.awaitingDeposit ? `/checkout/popup/${result.id}` : `/account/bookings#${result.id}`);
}
