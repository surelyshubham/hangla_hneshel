import type { popupBookings, popupRefunds, popupSlots } from "@/db/schema";
import { formatPopupAmount, formatPopupDate, popupStatusLabel } from "@/lib/popup-rules";
import BookingAdminAction, { ReviewPopupForm, RetryPopupForm } from "./booking-actions";
import { popupRefundStatusLabel } from "@/lib/popup-rules";

type Item = {
  booking: typeof popupBookings.$inferSelect;
  slot: typeof popupSlots.$inferSelect;
  venueName: string;
  customerName: string;
  customerEmail: string;
  payment: { status: string; amount: number; environment: "sandbox" | "production" | null } | null;
  refund: typeof popupRefunds.$inferSelect | null;
  replacement: { id: string | null; title: string | null; startsAt: Date | null; partySize: number | null; total: number | null };
  pendingNotice: boolean;
};

const number = new Intl.NumberFormat("bn-IN");

export default function AdminBookings({ items, approval }: { items: Item[]; approval: boolean }) {
  const now = new Date();
  return (
    <section className="panel">
      <h2>{approval ? "অনুমোদনের অপেক্ষায় ও সাম্প্রতিক বুকিং" : "সাম্প্রতিক বুকিং"}</h2>
      {!items.length && <p>এখনো কোনো পপ-আপ বুকিং নেই।</p>}
      {items.map(({ booking, slot, venueName, customerName, customerEmail, payment, refund, replacement, pendingNotice }) => {
        const expired = booking.status === "awaiting_deposit" && !booking.paymentOrderId && !!booking.holdUntil && booking.holdUntil <= now;
        const status = expired ? "expired" : booking.status;
        return <details className="popup-editor" key={booking.id} id={`booking-${booking.id}`} open={approval && (status === "pending_approval" || !!replacement.id)}>
          <summary>{slot.title} · {customerName} · {popupStatusLabel[status]}</summary>
          <dl className="popup-facts">
            <div><dt>রেস্তোরাঁ</dt><dd>{venueName}</dd></div>
            <div><dt>সময়</dt><dd>{formatPopupDate(slot.startsAt)} – {formatPopupDate(slot.endsAt)} (IST)</dd></div>
            <div><dt>গ্রাহক</dt><dd>{customerName} · {customerEmail} · {booking.phone}</dd></div>
            <div><dt>{slot.kind === "event" ? "আসন" : "অতিথি"}</dt><dd>{number.format(booking.partySize)}</dd></div>
            <div><dt>মূল্য</dt><dd>মোট {formatPopupAmount(booking.totalInPaisa)} · অগ্রিম {formatPopupAmount(booking.depositInPaisa)}</dd></div>
            <div><dt>গৃহীত পেমেন্ট</dt><dd>{formatPopupAmount(payment?.status === "paid" ? payment.amount : 0)}
              {payment?.environment && <small> · {payment.environment === "sandbox" ? "পরীক্ষামূলক" : "লাইভ"}</small>}</dd></div>
            {refund && <div><dt>ফেরত</dt><dd>{formatPopupAmount(refund.amountPaisa)} · {popupRefundStatusLabel(refund.status)}</dd></div>}
            {booking.purpose && <div><dt>অনুষ্ঠানের ধরন</dt><dd>{booking.purpose}</dd></div>}
            {booking.requirements && <div><dt>প্রয়োজন</dt><dd>{booking.requirements}</dd></div>}
            <div><dt>বুকিং নম্বর</dt><dd>{booking.id}</dd></div>
          </dl>
          {approval && status === "pending_approval" && <ReviewPopupForm id={booking.id} />}
          {approval && replacement.id && replacement.startsAt && <section>
            <h3>বুকিং বদলের অনুরোধ</h3>
            <p>{replacement.title} · {formatPopupDate(replacement.startsAt)} (IST) · {replacement.partySize} জন · {formatPopupAmount(replacement.total ?? 0)}</p>
            <ReviewPopupForm id={replacement.id} replacement />
          </section>}
          {approval && pendingNotice && <p className="muted">বুকিংয়ের ইমেল পাঠানো বাকি।</p>}
          {approval && (booking.approvalRequired || pendingNotice || refund) && <RetryPopupForm id={booking.id} />}
          {status === "awaiting_deposit" && booking.paymentOrderId && <BookingAdminAction id={booking.id} payment />}
          {!booking.paymentOrderId && (status === "confirmed" || status === "awaiting_deposit") &&
            <BookingAdminAction id={booking.id} payment={false} />}
        </details>;
      })}
    </section>
  );
}
