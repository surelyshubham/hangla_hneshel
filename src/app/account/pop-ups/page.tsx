import Link from "@/app/components/pending-link";
import { requireReader } from "@/lib/authorization";
import { upcomingPopups } from "@/lib/popup-data";
import { formatPopupAmount, formatPopupDate } from "@/lib/popup-rules";

const number = new Intl.NumberFormat("bn-IN");

export default async function PopupEventsPage() {
  await requireReader();
  const events = await upcomingPopups({ kind: "event" });
  return (
    <>
      <h2 className="account-title">হ্যাংলা হেঁশেলের পপ-আপ</h2>
      <div className="popup-inline-links">
        <Link className="text-link" href="/account/restaurants">ব্যক্তিগত অনুষ্ঠানের রেস্তোরাঁ</Link>
        <Link className="text-link" href="/account/bookings">আমার বুকিং</Link>
      </div>
      {events.length ? <div className="popup-grid">{events.map(item => {
        const remaining = Math.max(0, item.slot.capacity - item.used);
        return <article className="popup-card" key={item.slot.id}>
          <div className="popup-card-copy">
            <h3>{item.slot.title}</h3>
            <p>{item.restaurantName}, {item.city}</p>
            <p>{formatPopupDate(item.slot.startsAt)} (IST)</p>
            {item.slot.description && <p className="popup-description">{item.slot.description}</p>}
            <p><strong>{formatPopupAmount(item.slot.ticketPriceInPaisa)}</strong> প্রতি আসন</p>
            {remaining > 0 ? <>
              <p>{number.format(remaining)}টি আসন খালি</p>
              <Link className="btn light" href={`/account/pop-ups/${item.slot.id}`}>আসন বুক করুন</Link>
            </> : <p className="muted">সব আসন বুক হয়েছে।</p>}
          </div>
        </article>;
      })}</div> : <p className="empty-state">এখনো কোনো আসন্ন অনুষ্ঠান প্রকাশ করা হয়নি।</p>}
    </>
  );
}
