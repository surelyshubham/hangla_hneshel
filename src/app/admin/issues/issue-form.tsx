"use client";
import { useActionState, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { startPdfUpload,uploadPdfChunk,finishPdfUpload,changeIssueStatus,updateIssueSettings,replaceIssuePdf,saveIssueCover,removeIssueCover } from "./actions";
import { MAX_PDF_BYTES,PDF_CHUNK_BYTES } from "@/lib/reader-rules";
import { PendingLabel } from "@/app/components/loading-indicator";
type Magazine={id:string;title:string;status:string};
export function IssueForm({magazines}:{magazines:Magazine[]}) {
  const [message,setMessage]=useState(""),[busy,setBusy]=useState(false),[progress,setProgress]=useState(0);
  const router=useRouter();
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault(); const form=event.currentTarget, values=new FormData(form), file=values.get("pdf");
    if(!(file instanceof File)||!file.size||file.size>MAX_PDF_BYTES){setMessage("সর্বোচ্চ ২০ MB-এর PDF নির্বাচন করুন।");return;}
    setBusy(true);setMessage("PDF আপলোড হচ্ছে…");setProgress(0);
    try {
      const start=await startPdfUpload(file.size); if(!start.uploadId)throw Error(start.error);
      const total=Math.ceil(file.size/PDF_CHUNK_BYTES);
      for(let i=0;i<total;i++){const chunk=new FormData();chunk.set("uploadId",start.uploadId);chunk.set("part",String(i));chunk.set("chunk",file.slice(i*PDF_CHUNK_BYTES,Math.min(file.size,(i+1)*PDF_CHUNK_BYTES)),"part.pdf");const result=await uploadPdfChunk(chunk);if(result.error)throw Error(result.error);setProgress(Math.round((i+1)*100/total));}
      values.delete("pdf");values.set("uploadId",start.uploadId);setMessage("PDF যাচাই ও সংরক্ষণ হচ্ছে…");const saved=await finishPdfUpload(values);if(!saved.issueId)throw Error(saved.error);form.reset();setProgress(0);setMessage("সংখ্যা সংরক্ষিত হয়েছে। প্রকাশিত ম্যাগাজিনে এটি দেখা যাবে।");router.refresh();
    } catch(error){setMessage(error instanceof Error && error.message ? error.message : "আপলোড করা যায়নি। আবার চেষ্টা করুন।");} finally {setBusy(false);}
  }
  return <form className="content-form" onSubmit={submit}>
    <label>ম্যাগাজিন<select name="magazineId" required defaultValue=""><option value="" disabled>ম্যাগাজিন বেছে নিন</option>{magazines.map(m=><option key={m.id} value={m.id}>{m.title}{m.status!=="published" ? " (খসড়া)":""}</option>)}</select></label>
    <label>সংখ্যার নাম<input name="title" required maxLength={200}/></label>
    <label>সংখ্যা নম্বর<input name="issueNumber" type="number" min="1" max="99999" defaultValue="1" required/></label>
    <label>মূল্য (₹)<input name="price" type="number" min="0" max="9999999" step="0.01" defaultValue="0" required/></label>
    <label>PDF ফাইল<input type="file" name="pdf" accept="application/pdf,.pdf" required/></label><small>সর্বোচ্চ ২০ MB ও ২০০ পৃষ্ঠা; পাসওয়ার্ড ছাড়া PDF।</small>
    <label>পাঠের ধরন<select name="premium" defaultValue="true"><option value="true">প্রিমিয়াম — নির্দিষ্ট পৃষ্ঠা ফ্রি প্রিভিউ</option><option value="false">সম্পূর্ণ বিনামূল্যে</option></select></label>
    <label>বিনামূল্যের প্রিভিউ পৃষ্ঠা<input name="preview" type="number" min="0" max="200" defaultValue="4" required/></label>
    <label>অবস্থা<select name="status" defaultValue="draft"><option value="draft">খসড়া</option><option value="published">প্রকাশ করুন</option></select></label>
    <small>পাঠকের কাছে দেখতে ম্যাগাজিন এবং সংখ্যাটি দুটিই প্রকাশিত হতে হবে।</small>
    <small>প্রিমিয়াম সংখ্যায় প্রিভিউয়ের পরের পৃষ্ঠাগুলো লক থাকবে। পেমেন্ট ও গ্রাহকের প্রবেশাধিকার এখনো চালু হয়নি।</small>
    <button type="submit" className="btn dark" disabled={busy||!magazines.length}><PendingLabel pending={busy} label="অপেক্ষা করুন…">PDF আপলোড ও সংরক্ষণ করুন</PendingLabel></button>
    {busy && <progress max={100} value={progress} aria-label="PDF আপলোডের অগ্রগতি"/>}{message && <p role="status">{message}</p>}
  </form>;
}
export function StatusForm({id,status}:{id:string;status:string}){const [state,action,pending]=useActionState(changeIssueStatus,{message:""});return <form action={action}><input type="hidden" name="id" value={id}/><input type="hidden" name="status" value={status==="published"?"draft":"published"}/><button className="btn light" disabled={pending}><PendingLabel pending={pending} label="পরিবর্তন হচ্ছে…">{status==="published"?"খসড়া করুন":"প্রকাশ করুন"}</PendingLabel></button>{state.message && <small role="status">{state.message}</small>}</form>;}
export function IssueSettings({id,title,issueNumber,magazineId,magazines,preview,isPremium,pageCount,priceInPaisa}:{id:string;title:string;issueNumber:number;magazineId:string;magazines:Magazine[];preview:number;isPremium:boolean;pageCount:number;priceInPaisa:number}){
  const [state,action,pending]=useActionState(updateIssueSettings,{message:""});
  return <details><summary>সংখ্যা সম্পাদনা করুন</summary>
    <form action={action} className="content-form" aria-label={`${title} সংখ্যার তথ্য সম্পাদনা`}>
      <input type="hidden" name="id" value={id}/>
      <label>ম্যাগাজিন<select name="magazineId" defaultValue={magazineId} required>{magazines.map(m=><option key={m.id} value={m.id}>{m.title}{m.status!=="published"?" (খসড়া)":""}</option>)}</select></label>
      <label>সংখ্যার নাম<input name="title" defaultValue={title} maxLength={200} required/></label>
      <label>সংখ্যা নম্বর<input name="issueNumber" type="number" min="1" max="99999" defaultValue={issueNumber} required/></label>
      <label>মূল্য (₹)<input name="price" type="number" min="0" max="9999999" step="0.01" defaultValue={(priceInPaisa/100).toFixed(2)} required/></label>
      <label>পাঠের ধরন<select name="premium" defaultValue={String(isPremium)}><option value="true">প্রিমিয়াম</option><option value="false">সম্পূর্ণ বিনামূল্যে</option></select></label>
      <label>প্রিভিউ পৃষ্ঠা<input name="preview" type="number" min="0" max={pageCount} defaultValue={preview} required/></label>
      <button className="btn light" disabled={pending}><PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">তথ্য সংরক্ষণ</PendingLabel></button>{state.message && <p role="status">{state.message}</p>}
    </form>
    <CoverForm id={id} title={title}/><ReplacePdf id={id} title={title}/>
  </details>;
}

function CoverForm({id,title}:{id:string;title:string}) {
  const [state,action,pending]=useActionState(saveIssueCover,{message:""});
  const [removed,remove,removing]=useActionState(removeIssueCover,{message:""});
  return <><form action={action} className="content-form" aria-label={`${title} প্রচ্ছদ`}><input type="hidden" name="id" value={id}/><label>প্রচ্ছদের ছবি<input type="file" name="image" accept="image/jpeg,image/png,image/webp" required/></label><small>JPEG, PNG বা WebP; সর্বোচ্চ ৭০০ KB। নতুন ছবি দিলে আগেরটি বদলে যাবে।</small><button className="btn light" disabled={pending}><PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">প্রচ্ছদ সংরক্ষণ</PendingLabel></button>{state.message&&<p role="status">{state.message}</p>}</form><form action={remove}><input type="hidden" name="id" value={id}/><button className="btn light" disabled={removing}>নিজস্ব প্রচ্ছদ সরান</button>{removed.message&&<p role="status">{removed.message}</p>}</form></>;
}

function ReplacePdf({id,title}:{id:string;title:string}) {
  const [message,setMessage]=useState(""),[busy,setBusy]=useState(false),[progress,setProgress]=useState(0);
  const router=useRouter();
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();const form=event.currentTarget,file=new FormData(form).get("pdf");
    if(!(file instanceof File)||!file.size||file.size>MAX_PDF_BYTES){setMessage("সর্বোচ্চ ২০ MB-এর PDF নির্বাচন করুন।");return;}
    setBusy(true);setProgress(0);setMessage("PDF আপলোড হচ্ছে…");
    try {
      const start=await startPdfUpload(file.size);if(!start.uploadId)throw Error(start.error);
      const total=Math.ceil(file.size/PDF_CHUNK_BYTES);
      for(let i=0;i<total;i++){const chunk=new FormData();chunk.set("uploadId",start.uploadId);chunk.set("part",String(i));chunk.set("chunk",file.slice(i*PDF_CHUNK_BYTES,Math.min(file.size,(i+1)*PDF_CHUNK_BYTES)),"part.pdf");const result=await uploadPdfChunk(chunk);if(result.error)throw Error(result.error);setProgress(Math.round((i+1)*100/total));}
      const values=new FormData();values.set("uploadId",start.uploadId);values.set("issueId",id);setMessage("PDF যাচাই ও সংরক্ষণ হচ্ছে…");
      const result=await replaceIssuePdf(values);if(!result.issueId)throw Error(result.error);
      form.reset();setMessage("নতুন PDF সংরক্ষিত হয়েছে।");router.refresh();
    } catch(error){setMessage(error instanceof Error && error.message?error.message:"PDF বদলানো যায়নি। আবার চেষ্টা করুন।");} finally {setBusy(false);}
  }
  return <form className="content-form" onSubmit={submit} aria-label={`${title} PDF বদলান`}>
    <label>নতুন PDF ফাইল<input type="file" name="pdf" accept="application/pdf,.pdf" required/></label>
    <small>সর্বোচ্চ ২০ MB ও ২০০ পৃষ্ঠা। নতুন PDF ছোট হলে প্রিভিউ পৃষ্ঠার সীমা নতুন পৃষ্ঠা সংখ্যার সঙ্গে কমবে। সংরক্ষণ করলে পুরনো PDF বদলে যাবে।</small>
    <button type="submit" className="btn light" disabled={busy}><PendingLabel pending={busy} label="অপেক্ষা করুন…">PDF বদলান</PendingLabel></button>
    {busy && <progress max={100} value={progress} aria-label="PDF আপলোডের অগ্রগতি"/>}{message && <p role="status">{message}</p>}
  </form>;
}
