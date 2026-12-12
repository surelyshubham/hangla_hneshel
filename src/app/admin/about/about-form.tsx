"use client";

import { useActionState, useState } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import { aboutLimits, type AboutContent } from "@/lib/about-content";
import { saveAboutPage } from "./actions";

export default function AboutForm({ content }: { content: AboutContent }) {
  const [state, action, pending] = useActionState(saveAboutPage, { message: "" });
  const [title, setTitle] = useState(content.title);
  const [summary, setSummary] = useState(content.summary);
  const [body, setBody] = useState(content.body);

  return (
    <form action={action} className="content-form">
      <label>শিরোনাম
        <input name="title" value={title} onChange={event => setTitle(event.target.value)} maxLength={aboutLimits.title} required />
      </label>
      <label>সংক্ষিপ্ত পরিচয়
        <textarea name="summary" value={summary} onChange={event => setSummary(event.target.value)} maxLength={aboutLimits.summary} rows={3} required />
      </label>
      <label>মূল লেখা
        <textarea name="body" value={body} onChange={event => setBody(event.target.value)} maxLength={aboutLimits.body} rows={10} aria-describedby="about-body-help" required />
      </label>
      <small id="about-body-help">নতুন অনুচ্ছেদের আগে একটি খালি লাইন রাখুন।</small>
      <button className="btn dark" disabled={pending}>
        <PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">সংরক্ষণ ও প্রকাশ করুন</PendingLabel>
      </button>
      {state.message && <p role="status" className={state.success ? "form-success" : "form-error"}>{state.message}</p>}
    </form>
  );
}
