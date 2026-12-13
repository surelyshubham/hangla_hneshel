"use client";

import { useActionState } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import { cancelPopupBooking, decidePopupRequest, refreshPopupDeposit, retryPopupUpdates } from "./actions";

export default function BookingAdminAction({ id, payment }: { id: string; payment: boolean }) {
  const [state, action, pending] = useActionState(payment ? refreshPopupDeposit : cancelPopupBooking, { message: "" });
  return (
    <form action={action} onSubmit={event => {
      if (!payment && !window.confirm("বুকিংটি বাতিল করে সময় বা আসন খালি করতে চান?")) event.preventDefault();
    }}>
      <input type="hidden" name="id" value={id} />
      <button className="btn light" disabled={pending}>
        <PendingLabel pending={pending}>{payment ? "অগ্রিম পেমেন্ট যাচাই" : "বুকিং বাতিল"}</PendingLabel>
      </button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}

export function ReviewPopupForm({ id, replacement = false }: { id: string; replacement?: boolean }) {
  const [approval, approve, approving] = useActionState(decidePopupRequest.bind(null, "approve"), { message: "" });
  const [decline, reject, rejecting] = useActionState(decidePopupRequest.bind(null, "decline"), { message: "" });
  const pending = approving || rejecting;
  return <form action={approve} className="content-form">
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="replacement" value={String(replacement)} />
    <label>গ্রাহকের জন্য বার্তা (ঐচ্ছিক)<input name="reason" maxLength={500} /></label>
    <div className="popup-inline-links">
      <button className="btn dark" disabled={pending}>অনুমোদন করুন</button>
      <button className="btn light" formAction={reject} disabled={pending}>প্রত্যাখ্যান করুন</button>
    </div>
    {pending && <p role="status">সিদ্ধান্ত সংরক্ষণ হচ্ছে…</p>}
    {approval.message && <p role="status">{approval.message}</p>}
    {decline.message && <p role="status">{decline.message}</p>}
  </form>;
}

export function RetryPopupForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(retryPopupUpdates, { message: "" });
  return <form action={action}>
    <input type="hidden" name="id" value={id} />
    <button className="btn light" disabled={pending}><PendingLabel pending={pending}>ফেরত ও ইমেল যাচাই</PendingLabel></button>
    {state.message && <p role="status">{state.message}</p>}
  </form>;
}
