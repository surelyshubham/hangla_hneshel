"use client";

import { useActionState } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import { cancelPopupBooking, refreshPopupDeposit } from "./actions";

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
