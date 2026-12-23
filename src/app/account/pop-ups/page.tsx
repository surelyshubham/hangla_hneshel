import Link from "@/app/components/pending-link";
import { requireReader } from "@/lib/authorization";
import { popupApprovalEnabled, popupBookingNotice, readerPopupBookings, upcomingPopups } from "@/lib/popup-data";
import { formatPopupAmount, formatPopupDate } from "@/lib/popup-rules";

const number = new Intl.NumberFormat("bn-IN");

export default async function PopupEventsPage() {
  const reader = await requireReader();
  const [events, bookings] = await Promise.all([upcomingPopups({ kind: "event" }), readerPopupBookings(reader.id)]);
  const mine = new Map(bookings.map(row => [row.slot.id, row.booking.id]));
  const bookingNotice = popupBookingNotice(reader);
  return (
    <>
      <h2 className="account-title">হ্যাংলা হেঁশেলের পপ-আপ</h2>
      <div className="popup-inline-links">
        <Link className="text-link" href="/account/restaurants">ব্যক্তিগত অনুষ্ঠানের রেস্তোরাঁ</Link>
        <Link className="text-link" href="/account/bookings">আমার বুকিং</Link>
      </div>
      {events.length > 0 && bookingNotice && <p className="notice">{bookingNotice}</p>}
      {events.length ? <div className="popup-grid">{events.map(item => {
        const remaining = Math.max(0, item.slot.capacity - item.used);
        return <article className="popup-card" key={item.slot.id}>
          <div className="popup-card-copy">
            <h3>{item.slot.title}</h3>
            <p>{item.restaurantName}, {item.city}</p>
            <p>{formatPopupDate(item.slot.startsAt)} (IST)</p>
            {item.slot.description && <p className="popup-description">{item.slot.description}</p>}
            <p><strong>{formatPopupAmount(item.slot.ticketPriceInPaisa)}</strong> প্রতি আসন</p>
            {mine.has(item.slot.id) ? <div className="popup-inline-links">
              <Link className="btn light" href={`/account/bookings#${mine.get(item.slot.id)}`}>আমার বুকিং দেখুন</Link>
              {popupApprovalEnabled() && <Link className="text-link" href={`/account/pop-ups/${item.slot.id}`}>বুকিং বদলের বিকল্প</Link>}
            </div> : remaining > 0 ? <>
              <p>{number.format(remaining)}টি আসন খালি</p>
              <Link className="btn light" href={`/account/pop-ups/${item.slot.id}`}>{bookingNotice ? "বিস্তারিত দেখুন" : "আসন বুক করুন"}</Link>
            </> : <p className="muted">সব আসন বুক হয়েছে।</p>}
          </div>
        </article>;
      })}</div> : <p className="empty-state">এখনো কোনো আসন্ন অনুষ্ঠান প্রকাশ করা হয়নি।</p>}
    </>
  );
}
