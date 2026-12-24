import { and, desc, eq } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { paymentOrders, popupBookings, popupRefunds, popupReplacements, popupSlots, restaurants } from "@/db/schema";
import { requireReader } from "@/lib/authorization";
import { paymentEnvironment, popupPaymentEnvironment } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import { popupApprovalEnabled, popupDepositsConfigured } from "@/lib/popup-data";
import { bookingRefundPaisa, formatPopupAmount, formatPopupDate, popupRefundStatusLabel, popupStatusLabel } from "@/lib/popup-rules";
import CancelBooking from "./cancel-booking";

const number = new Intl.NumberFormat("bn-IN");

export default async function BookingsPage() {
  const reader = await requireReader();
  const items = await getDatabase().select({
    booking: popupBookings, slot: popupSlots, venueName: restaurants.name, address: restaurants.address,
    payment: { status: paymentOrders.status, amount: paymentOrders.amountPaisa, environment: paymentOrders.environment },
    refund: popupRefunds, replacementId: popupReplacements.id,
  }).from(popupBookings)
    .innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
    .innerJoin(restaurants, eq(restaurants.id, popupSlots.restaurantId))
    .leftJoin(paymentOrders, eq(paymentOrders.id, popupBookings.paymentOrderId))
    .leftJoin(popupRefunds, eq(popupRefunds.bookingId, popupBookings.id))
    .leftJoin(popupReplacements, and(eq(popupReplacements.bookingId, popupBookings.id), eq(popupReplacements.status, "pending")))
    .where(eq(popupBookings.userId, reader.id)).orderBy(desc(popupBookings.createdAt));
  const now = new Date();
  return (
    <>
      <h2 className="account-title">আমার বুকিং</h2>
      <div className="popup-inline-links">
        <Link className="text-link" href="/account/restaurants">পপ-আপের রেস্তোরাঁ</Link>
        <Link className="text-link" href="/account/pop-ups">নির্ধারিত অনুষ্ঠান</Link>
      </div>
      {items.length ? items.map(({ booking, slot, venueName, address, payment, refund, replacementId }) => {
        const expired = booking.status === "awaiting_deposit" && !!booking.holdUntil && booking.holdUntil <= now;
        const status = expired && !booking.paymentOrderId ? "expired" : booking.status;
        const amountPaid = payment?.status === "paid" ? payment.amount : 0;
        const environment = payment ? payment.environment ?? paymentEnvironment() : popupPaymentEnvironment();
        const canCancel = popupApprovalEnabled() && slot.startsAt > now && ["awaiting_deposit", "pending_approval", "confirmed"].includes(status);
        return <article className="panel popup-booking" key={booking.id} id={booking.id}>
          <div className="panel-head"><h3>{slot.title}</h3><span className={`badge booking-status booking-status-${status}`}>{popupStatusLabel[status]}</span></div>
          <p>{venueName} · {address}</p>
          <p>{formatPopupDate(slot.startsAt)} – {formatPopupDate(slot.endsAt)} (IST)</p>
          <p>{number.format(booking.partySize)} {slot.kind === "event" ? "আসন" : "অতিথি"} · মোট {formatPopupAmount(booking.totalInPaisa)}</p>
          {amountPaid ? <p>গৃহীত পেমেন্ট {formatPopupAmount(amountPaid)} · <Link href={`/account/history#${booking.paymentOrderId}`}>পেমেন্টের ইতিহাস</Link></p>
            : <p>কোনো পেমেন্ট নেওয়া হয়নি।</p>}
          {booking.gatewayFeeInPaisa > 0 && <p>ফি {formatPopupAmount(booking.gatewayFeeInPaisa)}</p>}
          {amountPaid > 0 && status === "confirmed" && <p>বিলে সমন্বিত অগ্রিম {formatPopupAmount(booking.depositInPaisa)} · বাকি {formatPopupAmount(booking.totalInPaisa - booking.depositInPaisa)}</p>}
          {refund && <p>{popupRefundStatusLabel(refund.status)} · {formatPopupAmount(refund.amountPaisa)}</p>}
          {replacementId && <p>বুকিং বদলের অনুরোধ অনুমোদনের অপেক্ষায়।</p>}
          {booking.reviewReason && <p>{booking.reviewReason}</p>}
          {status === "awaiting_deposit" && !expired && popupDepositsConfigured(reader.email, environment) &&
            <Link className="btn dark" href={`/checkout/popup/${booking.id}`}>অগ্রিম দিন</Link>}
          {status === "awaiting_deposit" && booking.paymentOrderId && <p className="muted">{booking.approvalRequired ? "পেমেন্ট যাচাই হলে অনুরোধ অনুমোদনের জন্য পাঠানো হবে।" : "অগ্রিম যাচাই হলে এই পৃষ্ঠায় বুকিং নিশ্চিত দেখাবে।"}</p>}
          {status === "cancelled" && !amountPaid && <p className="booking-cancelled-note">বুকিং বাতিল হয়েছে। কোনো টাকা ফেরতের প্রয়োজন নেই।</p>}
          {status === "cancelled" && amountPaid > 0 && refund && <p className="booking-cancelled-note">বুকিং বাতিল হয়েছে। ফেরতের অবস্থা উপরে দেখুন।</p>}
          {canCancel && <CancelBooking id={booking.id} title={slot.title} refund={amountPaid ? formatPopupAmount(bookingRefundPaisa(amountPaid, booking.depositInPaisa, "customer")) : null} />}
          {booking.purpose && <p>{booking.purpose}</p>}
          {booking.requirements && <p className="popup-description">{booking.requirements}</p>}
          <small>বুকিং নম্বর {booking.id}</small>
        </article>;
      }) : <p className="empty-state">এখনো কোনো পপ-আপ বুকিং নেই।</p>}
    </>
  );
}
