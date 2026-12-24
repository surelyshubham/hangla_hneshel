"use server";

import { and, asc, eq, gt, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { popupBookings, popupReplacements, popupSlots, restaurants } from "@/db/schema";
import { requireReader } from "@/lib/authorization";
import { popupPaymentEnvironment } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import { availablePopupCapacity, bookingConsumesCapacity, lockPopupReader, popupApprovalEnabled, popupBookingNotice, popupDepositsConfigured } from "@/lib/popup-data";
import { bookingDateInIndia, bookingDepositPaisa, isPopupId, normalizePopupPhone, popupPrice, withinCashfreeRefundWindow } from "@/lib/popup-rules";
import { dispatchPopupNotices, queuePopupNotice } from "@/lib/popup-notices";
import { cancelReaderPopup } from "@/lib/popup-review";
import { processPopupNotifications } from "@/lib/popup-refunds";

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
  const replacementId = input("replace");
  const approvalRequired = popupApprovalEnabled();
  const depositsEnabled = popupDepositsConfigured(reader.email);
  const bookingNotice = popupBookingNotice(reader);
  if (!replacementId && bookingNotice) return { message: bookingNotice };
  if (approvalRequired && !replacementId && input("acceptTerms") !== "on") return { message: "বুকিং ও ফেরতের শর্তে সম্মতি দিন।" };
  if (!isPopupId(slotId) || !phone || !Number.isInteger(partySize) || partySize < 1 ||
      partySize > 10000 || purpose.length > 140 || requirements.length > 1500 ||
      !displayedTotal || !displayedDeposit) {
    return { message: "অতিথির সংখ্যা, ফোন নম্বর ও অনুষ্ঠানের তথ্য যাচাই করুন।" };
  }

  let result: { message: string } | { id: string; restaurantId: string; awaitingDeposit: boolean };
  try {
    result = await getDatabase().transaction(async tx => {
      if (approvalRequired) await lockPopupReader(tx, reader.id);
      // Serialize seat allocation for the entire slot, including private reservations.
      const [slot] = await tx.select().from(popupSlots).where(eq(popupSlots.id, slotId)).for("update");
      const now = new Date();
      if (!slot?.active || slot.startsAt <= now) return { message: "এই সময় আর বুক করা যাচ্ছে না।" };
      if (!replacementId && popupPaymentEnvironment() === "production" && !withinCashfreeRefundWindow(slot.startsAt, now)) {
        return { message: "অনুষ্ঠানের ১৮০ দিনের মধ্যে অগ্রিম দেওয়া যাবে।" };
      }
      const [venue] = await tx.select({
        active: restaurants.active, minGuests: restaurants.minGuests, maxGuests: restaurants.maxGuests,
        priceUnit: restaurants.priceUnit, priceInPaisa: restaurants.priceInPaisa,
      }).from(restaurants).where(eq(restaurants.id, slot.restaurantId));
      if (!venue?.active) return { message: "রেস্তোরাঁটি এখন বুকিং নিচ্ছে না।" };

      const [existing] = await tx.select({ booking: popupBookings }).from(popupBookings)
        .innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
        .where(and(eq(popupBookings.userId, reader.id), bookingConsumesCapacity(now), approvalRequired
          ? and(gt(popupSlots.startsAt, now), sql`(${popupSlots.startsAt} at time zone 'Asia/Kolkata')::date = ${bookingDateInIndia(slot.startsAt)}::date`)
          : eq(popupBookings.slotId, slot.id)))
        .orderBy(asc(popupBookings.createdAt)).limit(1);
      if (existing && !approvalRequired) return { id: existing.booking.id, restaurantId: slot.restaurantId, awaitingDeposit: existing.booking.status === "awaiting_deposit" };
      if (existing && (existing.booking.id !== replacementId || existing.booking.status !== "confirmed")) {
        return { message: "এই তারিখে আপনার একটি বুকিং বা অনুরোধ আছে। পৃষ্ঠা রিফ্রেশ করে আমার বুকিং দেখুন।" };
      }
      if (replacementId && !existing) return { message: "আগের বুকিংটি আর সক্রিয় নেই। পৃষ্ঠা রিফ্রেশ করুন।" };

      if (slot.kind === "private" && (partySize < venue.minGuests || partySize > venue.maxGuests || !purpose)) {
        return { message: "রেস্তোরাঁর অতিথি সীমার মধ্যে সংখ্যা দিন এবং অনুষ্ঠানের ধরন লিখুন।" };
      }
      const capacity = await availablePopupCapacity(tx, slot, now, existing?.booking.id);
      if ((slot.kind === "private" ? 1 : partySize) > capacity) {
        return { message: "এই সময়ে পর্যাপ্ত আসন নেই। অন্য সময় বা কম আসন বেছে নিন।" };
      }
      const price = popupPrice(
        slot.kind, venue.priceUnit,
        slot.kind === "private" ? venue.priceInPaisa : slot.ticketPriceInPaisa,
        approvalRequired ? bookingDepositPaisa : slot.depositInPaisa, partySize, approvalRequired,
      );
      const deposit = existing ? 0 : depositsEnabled ? price.depositInPaisa : 0;
      if (displayedTotal !== String(price.totalInPaisa) || displayedDeposit !== String(deposit)) {
        return { message: "বুকিংয়ের মূল্য বা অগ্রিম বদলেছে। পৃষ্ঠা রিফ্রেশ করে নতুন মূল্য দেখুন।" };
      }
      if (deposit > 0 && deposit < 100) return { message: "অগ্রিমের মূল্য যাচাই করতে আমাদের সঙ্গে যোগাযোগ করুন।" };
      if (approvalRequired && price.totalInPaisa < (existing?.booking.depositInPaisa ?? bookingDepositPaisa)) {
        return { message: "এই বুকিংয়ের মূল্য অগ্রিমের চেয়ে কম। অন্য সময় বা আসন বেছে নিন।" };
      }
      if (existing) {
        const [change] = await tx.insert(popupReplacements).values({
          bookingId: existing.booking.id, originalSlotId: existing.booking.slotId, slotId, partySize,
          phone, purpose, requirements, totalInPaisa: price.totalInPaisa,
        }).onConflictDoNothing().returning({ id: popupReplacements.id });
        if (!change) return { message: "আপনার বুকিং বদলের অনুরোধ ইতিমধ্যে অনুমোদনের অপেক্ষায় আছে।" };
        await queuePopupNotice(tx, existing.booking.id, "replacement-request", change.id, slot.id, partySize);
        return { id: existing.booking.id, restaurantId: slot.restaurantId, awaitingDeposit: false };
      }
      const [booking] = await tx.insert(popupBookings).values({
        slotId: slot.id, userId: reader.id, phone, partySize, purpose, requirements,
        totalInPaisa: price.totalInPaisa, depositInPaisa: deposit,
        approvalRequired,
        status: deposit ? "awaiting_deposit" : "confirmed",
        holdUntil: deposit ? new Date(Math.min(slot.startsAt.getTime(), now.getTime() + holdMinutes * 60_000)) : null,
      }).returning({ id: popupBookings.id });
      return { id: booking.id, restaurantId: slot.restaurantId, awaitingDeposit: deposit > 0 };
    });
  } catch {
    return { message: "বুকিং সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" };
  }

  if ("message" in result) return result;
  if (replacementId) after(() => dispatchPopupNotices(result.id));
  revalidatePath("/admin/pop-ups");
  revalidatePath("/account/pop-ups");
  revalidatePath(`/account/restaurants/${result.restaurantId}`);
  revalidatePath("/account/bookings");
  redirect(result.awaitingDeposit ? `/checkout/popup/${result.id}` : `/account/bookings#${result.id}`);
}

export async function cancelMyPopup(_previous: { message: string }, form: FormData) {
  const reader = await requireReader();
  const id = String(form.get("id") ?? "");
  if (!popupApprovalEnabled() || !reader.emailVerified || !isPopupId(id)) return { message: "বুকিংটি পাওয়া যায়নি।" };
  try {
    if (!await cancelReaderPopup(id, reader.id)) return { message: "এখন এই বুকিং বাতিল করা যাচ্ছে না।" };
    after(() => processPopupNotifications(id));
    revalidatePath("/account", "layout");
    revalidatePath("/admin/pop-ups");
    return { message: "বুকিং বাতিল হয়েছে। ফেরত থাকলে তার অবস্থা এখানে দেখুন।" };
  } catch { return { message: "বুকিং বাতিল করা যায়নি।" }; }
}
