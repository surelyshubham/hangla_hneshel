"use client";

import { useActionState, useId, useRef } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import { cancelMyPopup } from "../pop-ups/actions";

export default function CancelBooking({ id, title, refund }: { id: string; title: string; refund: string | null }) {
  const [state, action, pending] = useActionState(cancelMyPopup, { message: "" });
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  return <>
    <button type="button" className="btn light" onClick={() => dialog.current?.showModal()}>বুকিং বাতিল করুন</button>
    <dialog ref={dialog} className="booking-cancel-dialog" aria-labelledby={heading} onCancel={event => { if (pending) event.preventDefault(); }}>
      <h4 id={heading}>বুকিং বাতিল করবেন?</h4>
      <p>{title}</p>
      <p>{refund ? `${refund} মূল পেমেন্ট পদ্ধতিতে ফেরত দেওয়া হবে।` : "এই বুকিংয়ের জন্য কোনো পেমেন্ট নেওয়া হয়নি।"}</p>
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <div className="popup-inline-links">
          <button type="button" className="btn light" disabled={pending} onClick={() => dialog.current?.close()}>বুকিং রাখুন</button>
          <button className="btn booking-cancel-button" disabled={pending}><PendingLabel pending={pending} label="বাতিল হচ্ছে…">বাতিল নিশ্চিত করুন</PendingLabel></button>
        </div>
        {state.message && <p role="status">{state.message}</p>}
      </form>
    </dialog>
  </>;
}
