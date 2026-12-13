"use client";

import { useActionState, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { startPdfUpload, uploadPdfChunk, finishPdfUpload, changeIssueStatus, updateIssueSettings, replaceIssuePdf, saveIssueCover, removeIssueCover, sendIssueUpdate } from "./actions";
import { MAX_PDF_BYTES, PDF_CHUNK_BYTES } from "@/lib/reader-rules";
import { PendingLabel } from "@/app/components/loading-indicator";

type Magazine = { id: string; title: string; status: string };

async function uploadPdf(file: File, setProgress: (percent: number) => void) {
  const start = await startPdfUpload(file.size);
  if (!start.uploadId) throw new Error(start.error);
  const total = Math.ceil(file.size / PDF_CHUNK_BYTES);
  for (let part = 0; part < total; part++) {
    const payload = new FormData();
    payload.set("uploadId", start.uploadId);
    payload.set("part", String(part));
    payload.set("chunk", file.slice(part * PDF_CHUNK_BYTES, (part + 1) * PDF_CHUNK_BYTES), "part.pdf");
    const result = await uploadPdfChunk(payload);
    if (result.error) throw new Error(result.error);
    setProgress(Math.round((part + 1) * 100 / total));
  }
  return start.uploadId;
}

export function IssueForm({ magazines }: { magazines: Magazine[] }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const file = values.get("pdf");
    if (file instanceof File && file.size > MAX_PDF_BYTES) {
      setMessage("সর্বোচ্চ ২০ MB-এর PDF নির্বাচন করুন।");
      return;
    }
    setBusy(true);
    setMessage("PDF আপলোড হচ্ছে…");
    setProgress(0);
    try {
      values.delete("pdf");
      if (file instanceof File && file.size) values.set("uploadId", await uploadPdf(file, setProgress));
      setMessage("PDF ও সংখ্যার তথ্য যাচাই হচ্ছে…");
      const saved = await finishPdfUpload(values);
      if (!saved.issueId) throw new Error(saved.error);
      form.reset();
      setMessage(saved.message ?? "সংখ্যা সংরক্ষিত হয়েছে।");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error && error.message ? error.message : "আপলোড করা যায়নি। আবার চেষ্টা করুন।");
    } finally { setBusy(false); }
  }

  return <form className="content-form" onSubmit={submit}>
    <label>ম্যাগাজিন<select name="magazineId" required defaultValue="">
      <option value="" disabled>ম্যাগাজিন বেছে নিন</option>
      {magazines.map(m => <option key={m.id} value={m.id}>{m.title}{m.status !== "published" && " (খসড়া)"}</option>)}
    </select></label>
    <label>সংখ্যার নাম<input name="title" required maxLength={200} /></label>
    <label>সংখ্যা নম্বর<input name="issueNumber" type="number" min="1" max="99999" defaultValue="1" required /></label>
    <label>PDF ফাইল<input type="file" name="pdf" accept="application/pdf,.pdf" /></label>
    <small>খসড়া হিসেবে তথ্য আগে রাখা যাবে। প্রকাশ করতে পাসওয়ার্ড ছাড়া PDF দিন। সর্বোচ্চ ২০ MB ও ২০০ পৃষ্ঠা।</small>
    <label>পাঠের ধরন<select name="premium" defaultValue="true">
      <option value="true">প্রিমিয়াম</option><option value="false">সম্পূর্ণ বিনামূল্যে</option>
    </select></label>
    <label>মূল্য (₹)<input name="price" type="number" min="0" max="9999999" step="0.01" defaultValue="0" required /></label>
    <label>বিনামূল্যের প্রিভিউ পৃষ্ঠা<input name="preview" type="number" min="0" max="200" defaultValue="4" required /></label>
    <label>অবস্থা<select name="status" defaultValue="draft">
      <option value="draft">খসড়া রাখুন</option><option value="published">প্রকাশ করুন</option>
    </select></label>
    <small>প্রকাশিত ম্যাগাজিনের প্রকাশিত সংখ্যাই ওয়েবসাইটে দেখা যাবে।</small>
    <button type="submit" className="btn dark" disabled={busy || !magazines.length}>
      <PendingLabel pending={busy} label="সংরক্ষণ হচ্ছে…">PDF ও সংখ্যা সংরক্ষণ করুন</PendingLabel>
    </button>
    {busy && <progress max={100} value={progress} aria-label="PDF আপলোডের অগ্রগতি" />}
    {message && <p role="status">{message}</p>}
  </form>;
}

export function StatusForm({ id, status }: { id: string; status: string }) {
  const [state, action, pending] = useActionState(changeIssueStatus, { message: "" });
  return <form action={action}>
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="status" value={status === "published" ? "draft" : "published"} />
    <button className="btn light" disabled={pending}>
      <PendingLabel pending={pending} label="পরিবর্তন হচ্ছে…">{status === "published" ? "খসড়া করুন" : "প্রকাশ করুন"}</PendingLabel>
    </button>
    {state.message && <small role="status">{state.message}</small>}
  </form>;
}

type Settings = {
  id: string; title: string; issueNumber: number; magazineId: string; magazines: Magazine[];
  preview: number; isPremium: boolean; pageCount: number; priceInPaisa: number;
};

export function IssueSettings({ id, title, issueNumber, magazineId, magazines, preview, isPremium, pageCount, priceInPaisa }: Settings) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("পরিবর্তন সংরক্ষণ হচ্ছে…");
    try {
      const saved = await updateIssueSettings(values);
      if (!saved.issueId) throw new Error(saved.error);
      setMessage(saved.message ?? "পরিবর্তন সংরক্ষিত হয়েছে।");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error && error.message ? error.message : "পরিবর্তন সংরক্ষণ করা যায়নি।");
    } finally { setBusy(false); }
  }

  return <>
  <details className="issue-editor">
    <summary>তথ্য ও মূল্য সম্পাদনা</summary>
    <form onSubmit={submit} className="content-form" aria-label={`${title} সংখ্যার তথ্য সম্পাদনা`}>
      <input type="hidden" name="id" value={id} />
      <label>ম্যাগাজিন<select name="magazineId" defaultValue={magazineId} required>
        {magazines.map(m => <option key={m.id} value={m.id}>{m.title}{m.status !== "published" && " (খসড়া)"}</option>)}
      </select></label>
      <label>সংখ্যার নাম<input name="title" defaultValue={title} maxLength={200} required /></label>
      <label>সংখ্যা নম্বর<input name="issueNumber" type="number" min="1" max="99999" defaultValue={issueNumber} required /></label>
      <label>পাঠের ধরন<select name="premium" defaultValue={String(isPremium)}>
        <option value="true">প্রিমিয়াম</option><option value="false">সম্পূর্ণ বিনামূল্যে</option>
      </select></label>
      <label>মূল্য (₹)<input name="price" type="number" min="0" max="9999999" step="0.01" defaultValue={(priceInPaisa / 100).toFixed(2)} required /></label>
      <label>বিনামূল্যের প্রিভিউ পৃষ্ঠা<input name="preview" type="number" min="0" max="200" defaultValue={preview} required /></label>
      <button className="btn dark" disabled={busy}>
        <PendingLabel pending={busy} label="সংরক্ষণ হচ্ছে…">তথ্য সংরক্ষণ করুন</PendingLabel>
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  </details>
  <details className="issue-editor"><summary>{pageCount ? "PDF বদলান" : "PDF যোগ করুন"}</summary><PdfReplacement id={id} /></details>
  <details className="issue-editor"><summary>প্রচ্ছদ বদলান</summary><CoverForm id={id} title={title} /></details>
  </>;
}

function PdfReplacement({ id }: { id: string }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("pdf");
    if (!(file instanceof File) || !file.size || file.size > MAX_PDF_BYTES) {
      setMessage("সর্বোচ্চ ২০ MB-এর একটি PDF নির্বাচন করুন।");
      return;
    }
    setBusy(true); setProgress(0); setMessage("");
    try {
      const values = new FormData();
      values.set("id", id);
      values.set("uploadId", await uploadPdf(file, setProgress));
      const result = await replaceIssuePdf(values);
      if (!result.issueId) throw new Error(result.error);
      form.reset();
      setMessage(result.message ?? "PDF সংরক্ষিত হয়েছে।");
      router.refresh();
    } catch (error) { setMessage(error instanceof Error && error.message ? error.message : "PDF বদলানো যায়নি।"); }
    finally { setBusy(false); }
  }
  return <form className="content-form" onSubmit={submit} aria-label="PDF বদলান">
    <label>নতুন PDF<input name="pdf" type="file" accept="application/pdf,.pdf" required /></label>
    <button className="btn dark" disabled={busy}><PendingLabel pending={busy}>PDF সংরক্ষণ করুন</PendingLabel></button>
    {busy && <progress max={100} value={progress} aria-label="PDF আপলোডের অগ্রগতি" />}
    {message && <p role="status">{message}</p>}
  </form>;
}

export function IssueNoticeForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(sendIssueUpdate, { message: "" });
  return <form action={action}><input type="hidden" name="id" value={id} />
    <button className="btn light" disabled={pending}><PendingLabel pending={pending}>পাঠকদের জানান</PendingLabel></button>
    {state.message && <small role="status">{state.message}</small>}
  </form>;
}

function CoverForm({ id, title }: { id: string; title: string }) {
  const [state, action, pending] = useActionState(saveIssueCover, { message: "" });
  const [removed, remove, removing] = useActionState(removeIssueCover, { message: "" });
  return <>
    <form action={action} className="content-form" aria-label={`${title} প্রচ্ছদ`}>
      <input type="hidden" name="id" value={id} />
      <label>প্রচ্ছদের ছবি<input type="file" name="image" accept="image/jpeg,image/png,image/webp" required /></label>
      <small>JPEG, PNG বা WebP। সর্বোচ্চ ৭০০ KB।</small>
      <button className="btn light" disabled={pending}><PendingLabel pending={pending}>প্রচ্ছদ সংরক্ষণ</PendingLabel></button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
    <form action={remove}>
      <input type="hidden" name="id" value={id} />
      <button className="btn light" disabled={removing}>নিজস্ব প্রচ্ছদ সরান</button>
      {removed.message && <p role="status">{removed.message}</p>}
    </form>
  </>;
}
