import { notFound } from "next/navigation";
import Link from "@/app/components/pending-link";
import { requireReader } from "@/lib/authorization";
import { popupDepositsConfigured, upcomingPopups } from "@/lib/popup-data";
import { formatPopupAmount, formatPopupDate, formatRestaurantRate, isPopupId } from "@/lib/popup-rules";
import BookingForm from "../booking-form";

export default async function PopupBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const reader = await requireReader();
  const { id } = await params;
  if (!isPopupId(id)) notFound();
  const item = (await upcomingPopups({ id }))[0];
  if (!item) notFound();
  const event = item.slot.kind === "event";
  const remaining = Math.max(0, item.slot.capacity - item.used);
  return (
    <>
      <Link className="text-link" href={event ? "/account/pop-ups" : `/account/restaurants/${item.slot.restaurantId}`}>← সময়সূচিতে ফিরুন</Link>
      <h2 className="account-title">{item.slot.title}</h2>
      <p>{item.restaurantName}, {item.city}</p>
      <p>{formatPopupDate(item.slot.startsAt)} – {formatPopupDate(item.slot.endsAt)} (IST)</p>
      {item.slot.description && <p className="popup-description">{item.slot.description}</p>}
      <p>{event ? `${formatPopupAmount(item.slot.ticketPriceInPaisa)} · প্রতি আসন` : formatRestaurantRate(item.priceInPaisa, item.priceUnit)}</p>
      {!remaining ? <p className="empty-state">এই সময়ের বুকিং পূর্ণ হয়েছে।</p> : reader.emailVerified ? (
        <BookingForm
          slotId={id} kind={item.slot.kind} unit={item.priceUnit}
          unitPrice={event ? item.slot.ticketPriceInPaisa : item.priceInPaisa}
          deposit={popupDepositsConfigured() ? item.slot.depositInPaisa : 0}
          minGuests={event ? 1 : item.minGuests}
          maxGuests={event ? remaining : item.maxGuests}
          sandbox={process.env.CASHFREE_ENV === "sandbox"}
        />
      ) : <p>বুকিংয়ের জন্য আপনার ইমেল যাচাই করুন।</p>}
    </>
  );
}
