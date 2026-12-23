"use client";

import { useActionState, useState } from "react";
import type { popupSlots } from "@/db/schema";
import { PendingLabel } from "@/app/components/loading-indicator";
import { bookingDepositPaisa, formatPopupAmount } from "@/lib/popup-rules";
import { savePopupSlot } from "./actions";

type Slot = typeof popupSlots.$inferSelect;
type Venue = { id: string; name: string; city: string; active: boolean };

function datetimeInput(value?: Date) {
  return value ? new Date(value.getTime() + 330 * 60_000).toISOString().slice(0, 16) : undefined;
}

export default function SlotForm({ venues, slot, approval }: { venues: Venue[]; slot?: Slot; approval: boolean }) {
  const [kind, setKind] = useState<Slot["kind"]>(slot?.kind ?? "private");
  const [state, action, pending] = useActionState(savePopupSlot, { message: "" });

  return (
    <form action={action} className="content-form popup-form">
      {slot && <input name="id" type="hidden" value={slot.id} />}
      {slot ? (
        <input name="restaurantId" type="hidden" value={slot.restaurantId} />
      ) : (
        <label>রেস্তোরাঁ<select name="restaurantId" defaultValue="" required>
          <option value="" disabled>রেস্তোরাঁ বেছে নিন</option>
          {venues.map(venue => <option value={venue.id} key={venue.id}>
            {venue.name} · {venue.city}{venue.active ? "" : " · খসড়া"}
          </option>)}
        </select></label>
      )}
      <label>সময়সূচির ধরন<select name="kind" value={kind} onChange={event => setKind(event.target.value === "event" ? "event" : "private")}>
        <option value="private">ব্যক্তিগত পপ-আপের সময়</option>
        <option value="event">হ্যাংলা হেঁশেলের অনুষ্ঠান</option>
      </select></label>
      <label>শিরোনাম<input name="title" required={kind === "event"} maxLength={180} defaultValue={slot?.title} /></label>
      <label>বিবরণ<textarea name="description" maxLength={2000} defaultValue={slot?.description} /></label>
      <div className="popup-fields">
        <label>শুরুর তারিখ ও সময়<input name="startsAt" type="datetime-local" required defaultValue={datetimeInput(slot?.startsAt)} /></label>
        <label>শেষের তারিখ ও সময়<input name="endsAt" type="datetime-local" required defaultValue={datetimeInput(slot?.endsAt)} /></label>
      </div>
      <small>ভারতীয় সময় (IST)</small>
      {kind === "event" && <div className="popup-fields">
        <label>মোট আসন<input name="capacity" type="number" min={1} max={10000} required defaultValue={slot?.kind === "event" ? slot.capacity : undefined} /></label>
        <label>প্রতি আসনের মূল্য (₹)<input name="ticketPrice" type="number" min={0} max="9999999.99" step="0.01" required defaultValue={slot?.kind === "event" ? (slot.ticketPriceInPaisa / 100).toFixed(2) : undefined} /></label>
      </div>}
      {approval ? <p>একটি বুকিংয়ে পরীক্ষামূলক অগ্রিম {formatPopupAmount(bookingDepositPaisa)}। একই বুকিংয়ে একাধিক আসন নিলেও অগ্রিমের পরিমাণ একই।</p> : <>
        <label>{kind === "event" ? "প্রতি আসনে অগ্রিম (₹)" : "প্রতি বুকিংয়ে অগ্রিম (₹)"}
          <input name="deposit" type="number" min={0} max="9999999.99" step="0.01" defaultValue={(Number(slot?.depositInPaisa ?? 0) / 100).toFixed(2)} />
        </label>
        <small>অগ্রিম ছাড়া বুকিংয়ের জন্য ০ দিন। অনলাইন অগ্রিম চালু থাকলে এটি নেওয়া হবে।</small>
      </>}
      <label className="popup-check"><input name="active" type="checkbox" defaultChecked={slot?.active} /> ক্যালেন্ডারে প্রকাশ করুন</label>
      <button className="btn dark" disabled={pending}><PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">সময়সূচি সংরক্ষণ</PendingLabel></button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
