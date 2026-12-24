import { and, asc, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import Link from "@/app/components/pending-link";
import { authUser } from "@/db/auth-schema";
import { paymentOrders, popupBookings, popupNotices, popupRefunds, popupReplacements, popupSlots, restaurants } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { formatPopupDate } from "@/lib/popup-rules";
import { bookingAlertRecipient, bookingEmailConfigured } from "@/lib/brevo";
import { popupPaymentEnvironment } from "@/lib/cashfree";
import SlotForm from "./slot-form";
import AdminBookings from "./bookings";
import { popupApprovalEnabled, popupDepositProviderConfigured } from "@/lib/popup-data";

const replacementSlot = alias(popupSlots, "replacement_slot");

export default async function PopupsAdmin() {
  await requireRole(["administrator"]);
  const db = getDatabase();
  const approval = popupApprovalEnabled();
  const bookingEmailReady = bookingEmailConfigured();
  const depositMode = popupPaymentEnvironment();
  const [venues, calendar, bookings] = await Promise.all([
    db.select({ id: restaurants.id, name: restaurants.name, city: restaurants.city, active: restaurants.active })
      .from(restaurants).orderBy(asc(restaurants.name)),
    db.select({ slot: popupSlots, venueName: restaurants.name }).from(popupSlots)
      .innerJoin(restaurants, eq(restaurants.id, popupSlots.restaurantId)).orderBy(desc(popupSlots.startsAt)).limit(100),
    db.select({
      booking: popupBookings,
      slot: popupSlots,
      venueName: restaurants.name,
      customerName: authUser.name,
      customerEmail: authUser.email,
      payment: { status: paymentOrders.status, amount: paymentOrders.amountPaisa, environment: paymentOrders.environment },
      refund: popupRefunds,
      replacement: { id: popupReplacements.id, title: replacementSlot.title, startsAt: replacementSlot.startsAt,
        partySize: popupReplacements.partySize, total: popupReplacements.totalInPaisa },
      pendingNotice: sql<boolean>`exists (select 1 from ${popupNotices} where ${popupNotices.bookingId} = ${popupBookings.id} and ${popupNotices.acceptedAt} is null)`,
    }).from(popupBookings)
      .innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
      .innerJoin(restaurants, eq(restaurants.id, popupSlots.restaurantId))
      .innerJoin(authUser, eq(authUser.id, popupBookings.userId))
      .leftJoin(paymentOrders, eq(paymentOrders.id, popupBookings.paymentOrderId))
      .leftJoin(popupRefunds, eq(popupRefunds.bookingId, popupBookings.id))
      .leftJoin(popupReplacements, and(eq(popupReplacements.bookingId, popupBookings.id), eq(popupReplacements.status, "pending")))
      .leftJoin(replacementSlot, eq(replacementSlot.id, popupReplacements.slotId))
      .orderBy(desc(sql`(${popupBookings.status} = 'pending_approval' or ${popupReplacements.id} is not null)`), desc(popupBookings.createdAt)).limit(100),
  ]);
  const activeVenueIds = new Set(venues.filter(venue => venue.active).map(venue => venue.id));
  const now = new Date();
  const hasUpcomingSlot = calendar.some(({ slot }) => slot.active && slot.startsAt > now && activeVenueIds.has(slot.restaurantId));

  return (
    <>
      <div className="panel-head">
        <h2>পপ-আপ ক্যালেন্ডার ও বুকিং</h2>
        <Link className="text-link" href="/admin/restaurants">রেস্তোরাঁ পরিচালনা →</Link>
      </div>
      {approval && <p className="muted">
        {popupDepositProviderConfigured(depositMode)
          ? depositMode === "production" ? "₹৯৯ অগ্রিমের লাইভ পেমেন্ট চালু আছে।" : "₹৯৯ অগ্রিমের পরীক্ষামূলক পেমেন্ট চালু আছে।"
          : "নতুন অগ্রিম পেমেন্ট এখন বন্ধ আছে।"}
      </p>}
      {approval && !bookingEmailReady && <p className="notice">বুকিংয়ের ইমেল পাঠাতে Brevo সেটআপ করুন।</p>}
      {approval && bookingEmailReady && !bookingAlertRecipient() &&
        <p className="notice">বুকিংয়ের খবর পেতে অ্যাডমিনের ইমেল ঠিকানা সেট করুন।</p>}
      {venues.length > 0 ? (
        <details className="panel popup-editor" open={calendar.length === 0}>
          <summary>সময় বা অনুষ্ঠান যোগ করুন</summary>
          <SlotForm venues={venues} approval={approval} />
        </details>
      ) : <p>সময়সূচি যোগ করার আগে একটি রেস্তোরাঁ তৈরি করুন।</p>}
      <section className="panel">
        <h2>ক্যালেন্ডার</h2>
        {!hasUpcomingSlot && <p>পাঠকদের জন্য কোনো আসন্ন সময়সূচি প্রকাশিত নেই।</p>}
        {calendar.map(({ slot, venueName }) => (
          <details className="popup-editor" key={slot.id}>
            <summary>
              {formatPopupDate(slot.startsAt)} · {venueName} · {slot.title}
              {slot.active ? " · প্রকাশিত" : " · খসড়া"}
            </summary>
            <p>শেষ {formatPopupDate(slot.endsAt)}</p>
            <SlotForm venues={venues} slot={slot} approval={approval} />
          </details>
        ))}
      </section>
      <AdminBookings items={bookings} approval={approval} />
    </>
  );
}
