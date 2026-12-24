import { notFound } from "next/navigation";
import Link from "@/app/components/pending-link";
import { requireReader } from "@/lib/authorization";
import { popupPaymentEnvironment } from "@/lib/cashfree";
import { popupApprovalEnabled, popupBookingNotice, popupDepositsConfigured, readerPopupBookings, upcomingPopups } from "@/lib/popup-data";
import { bookingDateInIndia, bookingDepositPaisa, formatPopupAmount, formatPopupDate, formatRestaurantRate, isPopupId, popupStatusLabel, withinCashfreeRefundWindow } from "@/lib/popup-rules";
import BookingForm from "../booking-form";

export default async function PopupBookingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ replace?: string }> }) {
  const [{ id }, reader] = await Promise.all([params, requireReader()]);
  if (!isPopupId(id)) notFound();
  const approval = popupApprovalEnabled();
  const [items, myBookings, query] = await Promise.all([upcomingPopups({ id }), readerPopupBookings(reader.id), searchParams]);
  const [item] = items;
  if (!item) notFound();
  const event = item.slot.kind === "event";
  const existing = approval ? myBookings.find(row => bookingDateInIndia(row.slot.startsAt) === bookingDateInIndia(item.slot.startsAt)) : undefined;
  const own = myBookings.find(row => row.slot.id === id);
  const replacing = existing && existing.booking.status === "confirmed" && existing.booking.id === query.replace && !existing.replacementId;
  const ownSeats = replacing && own ? (event ? own.booking.partySize : 1) : 0;
  const remaining = Math.max(0, item.slot.capacity - item.used + ownSeats);
  const now = new Date();
  const pendingCheckout = existing?.booking.status === "awaiting_deposit" && existing.booking.holdUntil && existing.booking.holdUntil > now;
  const environment = popupPaymentEnvironment();
  const depositsEnabled = popupDepositsConfigured(reader.email);
  const bookingNotice = popupBookingNotice(reader) ??
    (environment === "production" && !withinCashfreeRefundWindow(item.slot.startsAt, now) ? "অনুষ্ঠানের ১৮০ দিনের মধ্যে অগ্রিম দেওয়া যাবে।" : null);
  return (
    <>
      <Link className="text-link" href={event ? "/account/pop-ups" : `/account/restaurants/${item.slot.restaurantId}`}>← সময়সূচিতে ফিরুন</Link>
      <h2 className="account-title">{item.slot.title}</h2>
      <p>{item.restaurantName}, {item.city}</p>
      <p>{formatPopupDate(item.slot.startsAt)} – {formatPopupDate(item.slot.endsAt)} (IST)</p>
      {item.slot.description && <p className="popup-description">{item.slot.description}</p>}
      <p>{event ? `${formatPopupAmount(item.slot.ticketPriceInPaisa)} · প্রতি আসন` : formatRestaurantRate(item.priceInPaisa, item.priceUnit)}</p>
      {existing && <section className="panel">
        <h3>এই তারিখে আপনার বুকিং আছে</h3>
        <p>{existing.slot.title} · {formatPopupDate(existing.slot.startsAt)} (IST) · {popupStatusLabel[existing.booking.status]}</p>
        <div className="popup-inline-links">
          <Link className="text-link" href={`/account/bookings#${existing.booking.id}`}>আমার বুকিং দেখুন</Link>
          {pendingCheckout && depositsEnabled && <Link className="text-link" href={`/checkout/popup/${existing.booking.id}`}>অগ্রিম পেমেন্ট চালিয়ে যান</Link>}
          {existing.booking.status === "confirmed" && !existing.replacementId && !replacing &&
            <Link className="text-link" href={`/account/pop-ups/${id}?replace=${existing.booking.id}`}>বুকিং বদলের অনুরোধ করুন</Link>}
        </div>
        {replacing && <p>বদল অনুমোদন পেলে আগের বুকিংয়ের অগ্রিম নতুন বিলে যোগ হবে। আগের বুকিং ততক্ষণ সক্রিয় থাকবে।</p>}
        {existing.replacementId && <p>বুকিং বদলের অনুরোধ অনুমোদনের অপেক্ষায়।</p>}
      </section>}
      {existing && !replacing ? null : own && !approval ? <Link className="text-link" href={`/account/bookings#${own.booking.id}`}>আমার বুকিং দেখুন</Link>
        : !remaining ? <p className="empty-state">এই সময়ের বুকিং পূর্ণ হয়েছে।</p> : bookingNotice && !(replacing && reader.emailVerified) ? <p className="notice">{bookingNotice}</p> : (
        <BookingForm
          slotId={id} kind={item.slot.kind} unit={item.priceUnit}
          unitPrice={event ? item.slot.ticketPriceInPaisa : item.priceInPaisa}
          deposit={replacing ? 0 : approval ? bookingDepositPaisa : depositsEnabled ? item.slot.depositInPaisa : 0}
          minGuests={event ? 1 : item.minGuests}
          maxGuests={event ? remaining : item.maxGuests}
          sandbox={environment === "sandbox"}
          approval={approval}
          replacementId={replacing ? existing?.booking.id : undefined}
        />
      )}
    </>
  );
}
