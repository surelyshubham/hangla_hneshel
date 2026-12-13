"use client";

import { useActionState } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import { recordPrintDispatch, savePrintAddress } from "./actions";

type Delivery = { orderId: string; recipient: string; phone: string; address: string; city: string; state: string; pin: string };

export function EditPrintAddress({ delivery }: { delivery: Delivery }) {
  const [state, action, busy] = useActionState(savePrintAddress, { message: "" });
  return <form className="content-form" action={action} aria-label="ডাক ঠিকানা সম্পাদনা">
    <input type="hidden" name="orderId" value={delivery.orderId} />
    <label>প্রাপকের নাম<input name="recipient" defaultValue={delivery.recipient} maxLength={120} required /></label>
    <label>ফোন<input name="phone" defaultValue={delivery.phone} inputMode="tel" pattern="[0-9]{10}" maxLength={10} required /></label>
    <label>ঠিকানা<textarea name="address" defaultValue={delivery.address} maxLength={300} required /></label>
    <label>শহর বা জেলা<input name="city" defaultValue={delivery.city} maxLength={100} required /></label>
    <label>রাজ্য বা কেন্দ্রশাসিত অঞ্চল<input name="state" defaultValue={delivery.state} maxLength={100} required /></label>
    <label>পিন কোড<input name="pin" defaultValue={delivery.pin} inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} required /></label>
    <button className="btn light" disabled={busy}><PendingLabel pending={busy}>ঠিকানা সংরক্ষণ</PendingLabel></button>
    {state.message && <p role="status">{state.message}</p>}
  </form>;
}

export function RecordPrintDispatch({ orderId }: { orderId: string }) {
  const [state, action, busy] = useActionState(recordPrintDispatch, { message: "" });
  return <form className="content-form" action={action} aria-label="কপি পাঠানোর তথ্য যোগ করুন">
    <input type="hidden" name="orderId" value={orderId} />
    <label>ম্যাগাজিনের সংখ্যা<input name="issueTitle" maxLength={160} required /></label>
    <label>ট্র্যাকিং নম্বর (ঐচ্ছিক)<input name="tracking" maxLength={100} /></label>
    <button className="btn dark" disabled={busy}><PendingLabel pending={busy}>পাঠানো হয়েছে হিসেবে লিখুন</PendingLabel></button>
    {state.message && <p role="status">{state.message}</p>}
  </form>;
}
