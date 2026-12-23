"use server";

import { and, eq, gt, isNull, lt, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { popupBookings, popupSlots, restaurants } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { bookingConsumesCapacity, popupApprovalEnabled } from "@/lib/popup-data";
import { reconcilePopupOrder } from "@/lib/popup-payments";
import { isPopupId, parsePopupLocalTime } from "@/lib/popup-rules";
import { parseRupees } from "@/lib/price-rules";
import { reviewPopupBooking, reviewPopupReplacement } from "@/lib/popup-review";
import { processPopupNotifications } from "@/lib/popup-refunds";

export async function savePopupSlot(_previous: { message: string }, form: FormData) {
  await requireRole(["administrator"]);
  const input = (key: string) => String(form.get(key) ?? "").trim();
  const id = input("id");
  const restaurantId = input("restaurantId");
  const kind = input("kind");
  const startsAt = parsePopupLocalTime(input("startsAt"));
  const endsAt = parsePopupLocalTime(input("endsAt"));
  const title = input("title");
  const description = input("description");
  const active = form.get("active") === "on";
  const capacity = kind === "private" ? 1 : Number(input("capacity"));
  const ticketPriceInPaisa = kind === "private" ? 0 : parseRupees(input("ticketPrice"));
  const fixedDeposit = popupApprovalEnabled();
  const depositInPaisa = fixedDeposit ? 0 : parseRupees(input("deposit") || "0");

  if ((id && !isPopupId(id)) || !isPopupId(restaurantId) ||
      (kind !== "private" && kind !== "event") ||
      (kind === "event" && !title) || title.length > 180 || description.length > 2000 ||
      !startsAt || !endsAt || endsAt <= startsAt || (active && startsAt <= new Date()) ||
      !Number.isInteger(capacity) || capacity < 1 || capacity > 10000 ||
      ticketPriceInPaisa === null || depositInPaisa === null ||
      (depositInPaisa > 0 && depositInPaisa < 100) ||
      (kind === "event" && (depositInPaisa > ticketPriceInPaisa || depositInPaisa * capacity > 999999999))) {
    return { message: "রেস্তোরাঁ, তারিখ, সময়, আসন ও মূল্য যাচাই করুন। অগ্রিম অন্তত ₹১ হতে হবে।" };
  }

  try {
    const message = await getDatabase().transaction(async tx => {
      const [venue] = await tx.select({
        name: restaurants.name, minGuests: restaurants.minGuests, maxGuests: restaurants.maxGuests,
        priceUnit: restaurants.priceUnit, priceInPaisa: restaurants.priceInPaisa,
      }).from(restaurants).where(eq(restaurants.id, restaurantId)).for("update");
      if (!venue) return "রেস্তোরাঁটি পাওয়া যায়নি।";
      if (kind === "event" && capacity > venue.maxGuests) return "আসন সংখ্যা রেস্তোরাঁর ধারণক্ষমতার মধ্যে রাখুন।";
      const privateMinimum = venue.priceInPaisa * (venue.priceUnit === "guest" ? venue.minGuests : 1);
      if (kind === "private" && depositInPaisa > privateMinimum) {
        return "অগ্রিম রেস্তোরাঁর সর্বনিম্ন বুকিং মূল্যের চেয়ে বেশি হতে পারে না।";
      }
      let legacyDeposit = depositInPaisa;
      if (id) {
        const [slot] = await tx.select().from(popupSlots)
          .where(and(eq(popupSlots.id, id), eq(popupSlots.restaurantId, restaurantId))).for("update");
        if (!slot) return "সময়সূচিটি পাওয়া যায়নি।";
        if (fixedDeposit && slot.depositInPaisa <= (kind === "private" ? privateMinimum : ticketPriceInPaisa)) {
          legacyDeposit = slot.depositInPaisa;
        }
        const [booking] = await tx.select({ id: popupBookings.id }).from(popupBookings)
          .where(and(eq(popupBookings.slotId, id), bookingConsumesCapacity(new Date()))).limit(1);
        if (booking) return "এই সময়ে বুকিং রয়েছে। বুকিং মিটিয়ে সময়সূচি পরিবর্তন করুন।";
      }
      if (active) {
        const [overlap] = await tx.select({ id: popupSlots.id }).from(popupSlots).where(and(
          eq(popupSlots.restaurantId, restaurantId),
          eq(popupSlots.active, true),
          lt(popupSlots.startsAt, endsAt),
          gt(popupSlots.endsAt, startsAt),
          id ? ne(popupSlots.id, id) : undefined,
        )).limit(1);
        if (overlap) return "এই রেস্তোরাঁয় ওই সময়ে অন্য একটি প্রকাশিত সময়সূচি রয়েছে।";
      }
      const values = {
        restaurantId, kind, startsAt, endsAt, active, capacity, ticketPriceInPaisa, depositInPaisa: legacyDeposit,
        title: title || venue.name,
        description,
      } satisfies typeof popupSlots.$inferInsert;
      if (id) await tx.update(popupSlots).set(values).where(eq(popupSlots.id, id));
      else await tx.insert(popupSlots).values(values);
      return "";
    });
    if (message) return { message };
    revalidatePath("/admin/pop-ups");
    revalidatePath("/account/pop-ups");
    revalidatePath(`/account/restaurants/${restaurantId}`);
    return { message: "সময়সূচি সংরক্ষণ হয়েছে।" };
  } catch {
    return { message: "সময়সূচি সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" };
  }
}

export async function cancelPopupBooking(_previous: { message: string }, form: FormData) {
  await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  if (!isPopupId(id)) return { message: "বুকিংটি পাওয়া যায়নি।" };

  const [cancelled] = await getDatabase().update(popupBookings)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(and(
      eq(popupBookings.id, id),
      // A Cashfree order may already have been paid while its webhook is in transit.
      isNull(popupBookings.paymentOrderId),
      bookingConsumesCapacity(new Date()),
    )).returning({ id: popupBookings.id });
  if (!cancelled) return { message: "বুকিংটি বাতিল করা যায়নি। অগ্রিম থাকলে আগে পেমেন্টের অবস্থা যাচাই করুন।" };
  revalidatePath("/admin/pop-ups");
  revalidatePath("/account/pop-ups");
  return { message: "বুকিং বাতিল হয়েছে।" };
}

export async function refreshPopupDeposit(_previous: { message: string }, form: FormData) {
  await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  if (!isPopupId(id)) return { message: "বুকিংটি পাওয়া যায়নি।" };
  try {
    const status = await reconcilePopupOrder(id);
    revalidatePath("/admin/pop-ups");
    revalidatePath("/account/bookings");
    if (status === "paid") {
      if (popupApprovalEnabled()) after(() => processPopupNotifications(id));
      return { message: popupApprovalEnabled() ? "অগ্রিম পাওয়া গেছে। প্যানেলে বুকিংয়ের অবস্থা দেখুন।" : "অগ্রিম পাওয়া গেছে। বুকিং নিশ্চিত।" };
    }
    if (status === "expired") return { message: "অগ্রিম পেমেন্টের সময় শেষ হয়েছে। সময় বা আসন আবার খালি।" };
    return { message: "পেমেন্টের চূড়ান্ত অবস্থা এখনো জানা যায়নি।" };
  } catch {
    return { message: "Cashfree থেকে পেমেন্টের অবস্থা পাওয়া যায়নি। পরে আবার চেষ্টা করুন।" };
  }
}

export async function decidePopupRequest(decision: "approve" | "decline", _previous: { message: string }, form: FormData) {
  const admin = await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  const replacement = form.get("replacement") === "true";
  if (!popupApprovalEnabled() || !isPopupId(id) || !["approve", "decline"].includes(decision) || reason.length > 500) {
    return { message: "অনুরোধটি যাচাই করুন।" };
  }
  try {
    const bookingId = replacement ? await reviewPopupReplacement(id, admin.id, decision === "approve", reason) :
      await reviewPopupBooking(id, admin.id, decision === "approve", reason) ? id : null;
    if (!bookingId) return { message: "সময়, আসন বা অনুরোধের অবস্থা বদলেছে। আবার যাচাই করুন।" };
    after(() => processPopupNotifications(bookingId));
    revalidatePath("/admin/pop-ups");
    revalidatePath("/account", "layout");
    return { message: decision === "approve" ? "অনুমোদন দেওয়া হয়েছে।" : "অনুরোধ প্রত্যাখ্যান করা হয়েছে।" };
  } catch (error) {
    console.error("Sandbox booking decision failed", error instanceof Error ? error.name : "unknown");
    return { message: "সিদ্ধান্ত সংরক্ষণ করা যায়নি।" };
  }
}

export async function retryPopupUpdates(_previous: { message: string }, form: FormData) {
  await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  if (!popupApprovalEnabled() || !isPopupId(id)) return { message: "বুকিংটি পাওয়া যায়নি।" };
  try {
    await processPopupNotifications(id);
    revalidatePath("/admin/pop-ups");
    return { message: "ফেরত ও ইমেলের সর্বশেষ অবস্থা তালিকায় দেখুন।" };
  } catch {
    return { message: "অবস্থা যাচাই করা যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।" };
  }
}
