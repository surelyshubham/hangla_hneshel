"use client";

import { useActionState, useEffect, useRef } from "react";
import { createBlogPost, createMagazine, updateMagazineDetails } from "./actions";
import { PendingLabel } from "@/app/components/loading-indicator";

export default function ContentForm({ type, canPublish = true }: { type: "magazine" | "blog"; canPublish?: boolean }) {
  const [state, action, pending] = useActionState(type === "blog" ? createBlogPost : createMagazine, { message: "" });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.success) form.current?.reset(); }, [state]);
  return <form ref={form} action={action} className="content-form">
    <label>শিরোনাম<input name="title" required maxLength={type === "blog" ? 220 : 200} /></label>
    {type === "blog" ? <><label>সারাংশ<textarea name="excerpt" required maxLength={500} rows={2} /></label><label>সম্পূর্ণ লেখা<textarea name="body" required maxLength={30000} rows={9} /></label></> : <label>বিবরণ<textarea name="description" required maxLength={5000} rows={4} /></label>}
    <label>অবস্থা<select name="status" defaultValue="draft"><option value="draft">খসড়া</option>{canPublish && <option value="published">প্রকাশ করুন</option>}</select></label>
    <button className="btn dark" type="submit" disabled={pending}><PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">সংরক্ষণ করুন</PendingLabel></button>
    {state.message && <p role="status" className={state.success ? "form-success" : "form-error"}>{state.message}</p>}
  </form>;
}

export function MagazineDetailsForm({ magazine }: { magazine: { id: string; title: string; description: string } }) {
  const [state, action, pending] = useActionState(updateMagazineDetails, { message: "" });
  return <form className="content-form" action={action} aria-label={`${magazine.title} তথ্য সম্পাদনা`}>
    <input type="hidden" name="id" value={magazine.id} />
    <label>শিরোনাম<input name="title" defaultValue={magazine.title} maxLength={200} required /></label>
    <label>বিবরণ<textarea name="description" defaultValue={magazine.description} maxLength={5000} rows={4} required /></label>
    <button className="btn dark" disabled={pending}><PendingLabel pending={pending}>তথ্য সংরক্ষণ করুন</PendingLabel></button>
    {state.message && <p role="status">{state.message}</p>}
  </form>;
}
