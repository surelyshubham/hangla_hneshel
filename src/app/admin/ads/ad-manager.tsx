"use client";

import { useActionState, useEffect, useRef } from "react";
import Image from "next/image";
import { createAdvertisement, deleteAdvertisement, setAdvertisementState, updateAdvertisement } from "./actions";
import type { AdFormState } from "./actions";
import { PendingLabel } from "@/app/components/loading-indicator";

type Ad = { id: string; title: string; destinationUrl: string; active: boolean };
const initial: AdFormState = { message: "" };

function Feedback({ message, success }: { message: string; success?: boolean }) {
  return message ? <p role="status" className={success ? "form-success" : "form-error"}>{message}</p> : null;
}

export function AdUploadForm() {
  const [state, action, pending] = useActionState(createAdvertisement, initial);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.success) form.current?.reset(); }, [state]);
  return <form action={action} ref={form} className="content-form">
    <label>বিজ্ঞাপনের নাম<input name="title" required maxLength={160} /></label>
    <label>যে লিংকে যাবে (ঐচ্ছিক)<input name="destinationUrl" type="url" maxLength={2048} placeholder="https://example.com" /></label>
    <label>ব্যানারের ছবি<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required aria-describedby="ad-file-help" /></label>
    <small id="ad-file-help" className="muted">JPEG, PNG বা WebP; সর্বোচ্চ ৭০০ KB। চওড়া ছবি ব্যবহার করুন।</small>
    <button className="btn dark" disabled={pending}><PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">বিজ্ঞাপন যোগ করুন</PendingLabel></button>
    <Feedback {...state} />
  </form>;
}

function AdCard({ ad }: { ad: Ad }) {
  const [edit, editAction, editing] = useActionState(updateAdvertisement, initial);
  const [toggle, toggleAction, toggling] = useActionState(setAdvertisementState, initial);
  const [remove, removeAction, removing] = useActionState(deleteAdvertisement, initial);
  return <article className="ad-admin-card">
    <div className="ad-admin-heading"><strong>{ad.title}</strong><span className={ad.active ? "badge" : "badge draft"}>{ad.active ? "সক্রিয়" : "বন্ধ"}</span></div>
    <div className="ad-admin-preview"><span>ব্যানারের ছবি</span><Image src={`/api/admin/advertisements/${ad.id}/image`} alt={ad.title} width={1200} height={300} unoptimized /></div>
    <form action={editAction} className="content-form ad-edit-form">
      <input type="hidden" name="id" value={ad.id} />
      <label>বিজ্ঞাপনের নাম<input name="title" defaultValue={ad.title} required maxLength={160} /></label>
      <label>যে লিংকে যাবে (ঐচ্ছিক)<input name="destinationUrl" type="url" defaultValue={ad.destinationUrl} maxLength={2048} /></label>
      <button className="btn light" disabled={editing}><PendingLabel pending={editing} label="সংরক্ষণ হচ্ছে…">তথ্য সংরক্ষণ</PendingLabel></button><Feedback {...edit} />
    </form>
    <div className="ad-admin-actions">
      <form action={toggleAction}><input type="hidden" name="id" value={ad.id} /><input type="hidden" name="enable" value={String(!ad.active)} /><button className="btn dark" disabled={toggling}><PendingLabel pending={toggling} label="পরিবর্তন হচ্ছে…">{ad.active ? "বিজ্ঞাপন বন্ধ করুন" : "এই বিজ্ঞাপন দেখান"}</PendingLabel></button><Feedback {...toggle} /></form>
      <form action={removeAction} onSubmit={event=>{if(!window.confirm("এই বিজ্ঞাপনটি মুছে ফেলতে চান?")) event.preventDefault();}}><input type="hidden" name="id" value={ad.id} /><button className="btn light" disabled={removing}><PendingLabel pending={removing} label="মুছে ফেলা হচ্ছে…">মুছে ফেলুন</PendingLabel></button><Feedback {...remove} /></form>
    </div>
  </article>;
}
export function AdList({ ads }: { ads: Ad[] }) { return ads.length ? <div className="ad-admin-list">{ads.map(ad=><AdCard key={ad.id} ad={ad} />)}</div> : <p className="muted">এখনো কোনো বিজ্ঞাপন যোগ করা হয়নি।</p>; }
