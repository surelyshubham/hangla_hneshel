"use client";

import { useActionState, useState } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import { formatPopupAmount, popupPrice } from "@/lib/popup-rules";
import { reservePopup } from "./actions";

type Props = {
  slotId: string;
  kind: "private" | "event";
  unit: "event" | "guest";
  unitPrice: number;
  deposit: number;
  minGuests: number;
  maxGuests: number;
  sandbox: boolean;
  approval?: boolean;
  replacementId?: string;
};

export default function BookingForm({ slotId, kind, unit, unitPrice, deposit, minGuests, maxGuests, sandbox, approval, replacementId }: Props) {
  const [partySize, setPartySize] = useState(String(minGuests));
  const [state, action, pending] = useActionState(reservePopup, { message: "" });
  const validQuantity = Number.isInteger(Number(partySize)) && Number(partySize) >= minGuests && Number(partySize) <= maxGuests;
  const price = popupPrice(kind, unit, unitPrice, deposit, validQuantity ? Number(partySize) : minGuests, approval);
  return (
    <form action={action} className="content-form popup-form">
      <input type="hidden" name="slotId" value={slotId} />
      {replacementId && <input type="hidden" name="replace" value={replacementId} />}
      <input type="hidden" name="total" value={price.totalInPaisa} />
      <input type="hidden" name="deposit" value={price.depositInPaisa} />
      <div className="popup-fields">
        <label>{kind === "event" ? "আসনের সংখ্যা" : "অতিথির সংখ্যা"}
          <input type="number" name="partySize" required min={minGuests} max={maxGuests} value={partySize} onChange={event => setPartySize(event.target.value)} />
        </label>
        <label>মোবাইল নম্বর<input name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={24} required /></label>
      </div>
      {kind === "private" && <label>অনুষ্ঠানের ধরন<input name="purpose" placeholder="যেমন ব্যক্তিগত নৈশভোজ" maxLength={140} required /></label>}
      <label>{kind === "private" ? "খাবার, রান্নাঘর ও বিশেষ প্রয়োজন" : "বিশেষ প্রয়োজন (ঐচ্ছিক)"}
        <textarea name="requirements" maxLength={1500} />
      </label>
      <div className="popup-price" aria-live="polite">
        <strong>মোট {formatPopupAmount(price.totalInPaisa)}</strong>
        {price.depositInPaisa > 0 && <>
          <span>এখন অগ্রিম {formatPopupAmount(price.depositInPaisa)}</span>
          {sandbox && <small>পরীক্ষামূলক পেমেন্ট</small>}
        </>}
      </div>
      {approval && !replacementId && <label className="popup-check"><input type="checkbox" name="acceptTerms" required />
        অনুমোদনের পর অগ্রিম মোট বিলে যোগ হবে। অনুষ্ঠান শুরুর আগে বাতিল করলে ₹৯৯ ফেরত পাবেন। অনুরোধ প্রত্যাখ্যাত হলে সম্পূর্ণ পেমেন্ট ফেরত পাবেন।
      </label>}
      <button className="btn dark" disabled={pending || !validQuantity}>
        <PendingLabel pending={pending} label="বুকিং হচ্ছে…">
          {replacementId ? "বুকিং বদলের অনুরোধ পাঠান" : approval ? "অগ্রিম দিন ও অনুরোধ পাঠান" : price.depositInPaisa > 0 ? "সময় ধরে অগ্রিম দিন" : "বুকিং নিশ্চিত করুন"}
        </PendingLabel>
      </button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
