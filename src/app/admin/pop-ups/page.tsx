import { asc, desc, eq } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { authUser } from "@/db/auth-schema";
import { popupBookings, popupSlots, restaurants } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { formatPopupDate } from "@/lib/popup-rules";
import SlotForm from "./slot-form";
import AdminBookings from "./bookings";

export default async function PopupsAdmin() {
  await requireRole(["administrator"]);
  const db = getDatabase();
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
    }).from(popupBookings)
      .innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
      .innerJoin(restaurants, eq(restaurants.id, popupSlots.restaurantId))
      .innerJoin(authUser, eq(authUser.id, popupBookings.userId)).orderBy(desc(popupBookings.createdAt)).limit(100),
  ]);

  return (
    <>
      <div className="panel-head">
        <h2>পপ-আপ ক্যালেন্ডার ও বুকিং</h2>
        <Link className="text-link" href="/admin/restaurants">রেস্তোরাঁ পরিচালনা →</Link>
      </div>
      {venues.length > 0 ? (
        <details className="panel popup-editor" open={calendar.length === 0}>
          <summary>সময় বা অনুষ্ঠান যোগ করুন</summary>
          <SlotForm venues={venues} />
        </details>
      ) : <p>সময়সূচি যোগ করার আগে একটি রেস্তোরাঁ তৈরি করুন।</p>}
      <section className="panel">
        <h2>ক্যালেন্ডার</h2>
        {!calendar.length && <p>এখনো কোনো সময়সূচি নেই।</p>}
        {calendar.map(({ slot, venueName }) => (
          <details className="popup-editor" key={slot.id}>
            <summary>
              {formatPopupDate(slot.startsAt)} · {venueName} · {slot.title}
              {slot.active ? " · প্রকাশিত" : " · খসড়া"}
            </summary>
            <p>শেষ {formatPopupDate(slot.endsAt)}</p>
            <SlotForm venues={venues} slot={slot} />
          </details>
        ))}
      </section>
      <AdminBookings items={bookings} />
    </>
  );
}
