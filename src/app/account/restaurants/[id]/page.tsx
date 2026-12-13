import { and, eq } from "drizzle-orm";
import Image from "next/image";
import { notFound } from "next/navigation";
import Link from "@/app/components/pending-link";
import { restaurants } from "@/db/schema";
import { requireReader } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { popupBookingNotice, readerPopupBookings, upcomingPopups } from "@/lib/popup-data";
import { restaurantDirectoryFields } from "@/lib/popup-restaurants";
import { bookingDateInIndia, formatPopupDate, formatRestaurantRate, isPopupId } from "@/lib/popup-rules";

const week = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র", "শনি"];
const number = new Intl.NumberFormat("bn-IN");
const monthName = new Intl.DateTimeFormat("bn-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const dayKey = bookingDateInIndia;

export default async function RestaurantPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const [{ id }, { month: requestedMonth }, reader] = await Promise.all([params, searchParams, requireReader()]);
  if (!isPopupId(id)) notFound();
  const [venues, slots, bookings] = await Promise.all([
    getDatabase().select(restaurantDirectoryFields).from(restaurants).where(and(eq(restaurants.id, id), eq(restaurants.active, true))).limit(1),
    upcomingPopups({ restaurantId: id, kind: "private" }), readerPopupBookings(reader.id),
  ]);
  const [venue] = venues;
  if (!venue) notFound();
  const mine = new Map(bookings.map(row => [row.slot.id, row.booking.id]));
  const path = `/account/restaurants/${id}`;
  const today = dayKey(new Date()).slice(0, 7);
  const firstOpen = slots.find(item => item.used < item.slot.capacity);
  const month = typeof requestedMonth === "string" && /^[2-9]\d{3}-(0[1-9]|1[0-2])$/.test(requestedMonth) && requestedMonth >= today
    ? requestedMonth : firstOpen ? dayKey(firstOpen.slot.startsAt).slice(0, 7) : today;
  const [year, monthNumber] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const next = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 7);
  const previous = new Date(Date.UTC(year, monthNumber - 2, 1)).toISOString().slice(0, 7);
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const monthSlots = slots.filter(item => dayKey(item.slot.startsAt).startsWith(month));
  const openDays = new Set(monthSlots.filter(item => item.used < item.slot.capacity).map(item => dayKey(item.slot.startsAt)));
  const nextOpen = slots.find(item => item.used < item.slot.capacity && dayKey(item.slot.startsAt).slice(0, 7) > month);
  const bookingNotice = popupBookingNotice(reader);

  return (
    <>
      <Link className="text-link" href="/account/restaurants">← সব রেস্তোরাঁ</Link>
      <h2 className="account-title">{venue.name}</h2>
      <p>{[venue.neighborhood, venue.city].filter(Boolean).join(", ")} · {number.format(venue.minGuests)}–{number.format(venue.maxGuests)} জন</p>
      <p><strong>{formatRestaurantRate(venue.priceInPaisa, venue.priceUnit)}</strong></p>
      {venue.hasPhoto && <Image className="popup-venue-photo" src={`/api/restaurants/${id}/photo`} width={720} height={440} alt={venue.name} unoptimized />}
      {venue.description && <p className="popup-description">{venue.description}</p>}
      <dl className="popup-facts">
        <div><dt>ঠিকানা</dt><dd>{venue.address}</dd></div>
        {venue.cuisine && <div><dt>খাবারের ধরন</dt><dd>{venue.cuisine}</dd></div>}
        {venue.facilities && <div><dt>সুবিধা ও রান্নাঘর</dt><dd>{venue.facilities}</dd></div>}
        {venue.priceDetails && <div><dt>মূল্যের মধ্যে</dt><dd>{venue.priceDetails}</dd></div>}
      </dl>
      {venue.mapsUrl && <a className="text-link" href={venue.mapsUrl} target="_blank" rel="noopener noreferrer">ম্যাপে ঠিকানা দেখুন ↗</a>}

      <section className="popup-calendar" aria-label="বুকিং ক্যালেন্ডার">
        {bookingNotice && <p className="notice">{bookingNotice}</p>}
        <div className="popup-calendar-heading">
          {previous >= today ? <Link className="text-link" href={`${path}?month=${previous}`}>← আগের মাস</Link> : <span />}
          <h3>{monthName.format(first)}</h3>
          <Link className="text-link" href={`${path}?month=${next}`}>পরের মাস →</Link>
        </div>
        <div className="popup-calendar-grid">
          {week.map(day => <span className="popup-weekday" key={day}>{day}</span>)}
          {Array.from({ length: first.getUTCDay() }, (_, i) => <span aria-hidden key={`offset-${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const date = `${month}-${String(i + 1).padStart(2, "0")}`;
            return openDays.has(date)
              ? <a key={date} href={`#time-${date}`} aria-label={`${number.format(i + 1)} তারিখের খালি সময়`}>{number.format(i + 1)}</a>
              : <span key={date}>{number.format(i + 1)}</span>;
          })}
        </div>
        <p className="muted">রঙিন তারিখে বুকিংয়ের সময় খালি আছে। সব সময় ভারতীয় সময়ে দেখানো হয়েছে।</p>
      </section>
      <section className="panel">
        <h3>ব্যক্তিগত পপ-আপের সময়সূচি</h3>
        {monthSlots.length ? <ul className="content-list">{monthSlots.map((item, index) => {
          const day = dayKey(item.slot.startsAt);
          const firstSlot = index === 0 || dayKey(monthSlots[index - 1].slot.startsAt) !== day;
          return <li id={firstSlot ? `time-${day}` : undefined} key={item.slot.id}>
            <span>{formatPopupDate(item.slot.startsAt)} – {formatPopupDate(item.slot.endsAt)}</span>
            {mine.has(item.slot.id)
              ? <Link className="btn light" href={`/account/bookings#${mine.get(item.slot.id)}`}>আমার বুকিং দেখুন</Link>
              : item.used < item.slot.capacity
              ? <Link className="btn light" href={`/account/pop-ups/${item.slot.id}`}>{bookingNotice ? "বিস্তারিত দেখুন" : "বুক করুন"}</Link>
              : <span className="muted">বুকিং পূর্ণ</span>}
          </li>;
        })}</ul> : <p>এই মাসে কোনো সময় প্রকাশ করা হয়নি।</p>}
        {!openDays.size && nextOpen && <Link className="text-link" href={`${path}?month=${dayKey(nextOpen.slot.startsAt).slice(0, 7)}#time-${dayKey(nextOpen.slot.startsAt)}`}>পরবর্তী খালি সময় দেখুন →</Link>}
      </section>
    </>
  );
}
