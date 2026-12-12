import { desc, eq } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { popupBookings, popupSlots, restaurants } from "@/db/schema";
import { requireReader } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { popupDepositsConfigured } from "@/lib/popup-data";
import { formatPopupAmount, formatPopupDate, popupStatusLabel } from "@/lib/popup-rules";

const number = new Intl.NumberFormat("bn-IN");

export default async function BookingsPage() {
  const reader = await requireReader();
  const items = await getDatabase().select({
    booking: popupBookings, slot: popupSlots, venueName: restaurants.name, address: restaurants.address,
  }).from(popupBookings)
    .innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
    .innerJoin(restaurants, eq(restaurants.id, popupSlots.restaurantId))
    .where(eq(popupBookings.userId, reader.id)).orderBy(desc(popupBookings.createdAt));
  const now = new Date();
  return (
    <>
      <h2 className="account-title">আমার বুকিং</h2>
      <div className="popup-inline-links">
        <Link className="text-link" href="/account/restaurants">পপ-আপের রেস্তোরাঁ</Link>
        <Link className="text-link" href="/account/pop-ups">নির্ধারিত অনুষ্ঠান</Link>
      </div>
      {items.length ? items.map(({ booking, slot, venueName, address }) => {
        const expired = booking.status === "awaiting_deposit" && !!booking.holdUntil && booking.holdUntil <= now;
        const status = expired && !booking.paymentOrderId ? "expired" : booking.status;
        return <article className="panel popup-booking" key={booking.id} id={booking.id}>
          <div className="panel-head"><h3>{slot.title}</h3><span className="badge">{popupStatusLabel[status]}</span></div>
          <p>{venueName} · {address}</p>
          <p>{formatPopupDate(slot.startsAt)} – {formatPopupDate(slot.endsAt)} (IST)</p>
          <p>{number.format(booking.partySize)} {slot.kind === "event" ? "আসন" : "অতিথি"} · মোট {formatPopupAmount(booking.totalInPaisa)}</p>
          {booking.depositInPaisa > 0 && <p>অগ্রিম {formatPopupAmount(booking.depositInPaisa)}
            {status === "confirmed" ? ` পরিশোধিত · বাকি ${formatPopupAmount(booking.totalInPaisa - booking.depositInPaisa)}` : ""}</p>}
          {status === "awaiting_deposit" && !expired && popupDepositsConfigured() &&
            <Link className="btn dark" href={`/checkout/popup/${booking.id}`}>অগ্রিম দিন</Link>}
          {status === "awaiting_deposit" && booking.paymentOrderId && <p className="muted">অগ্রিম দিলে পেমেন্ট যাচাই হওয়ার পর এই পৃষ্ঠায় বুকিং নিশ্চিত দেখাবে।</p>}
          {booking.purpose && <p>{booking.purpose}</p>}
          {booking.requirements && <p className="popup-description">{booking.requirements}</p>}
          <small>বুকিং নম্বর {booking.id}</small>
        </article>;
      }) : <p className="empty-state">এখনো কোনো পপ-আপ বুকিং নেই।</p>}
    </>
  );
}
