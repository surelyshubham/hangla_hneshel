"use client";

import { useActionState } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import { cancelMyPopup } from "../pop-ups/actions";

export default function CancelBooking({ id, refund }: { id: string; refund: string | null }) {
  const [state, action, pending] = useActionState(cancelMyPopup, { message: "" });
  return <form action={action} onSubmit={event => {
    const message = refund ? `বুকিং বাতিল করবেন? ${refund} মূল পেমেন্ট পদ্ধতিতে ফেরত দেওয়া হবে।` : "এই বুকিং বাতিল করবেন?";
    if (!window.confirm(message)) event.preventDefault();
  }}>
    <input type="hidden" name="id" value={id} />
    <button className="btn light" disabled={pending}><PendingLabel pending={pending}>বুকিং বাতিল করুন</PendingLabel></button>
    {state.message && <p role="status">{state.message}</p>}
  </form>;
}
