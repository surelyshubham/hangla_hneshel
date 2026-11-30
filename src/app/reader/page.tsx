"use client";

import Link from "@/app/components/pending-link";
import { useState } from "react";
import AdSlot from "@/app/components/ad-slot";
import SiteLogo from "@/app/components/site-logo";

const pages = [
  { label: "প্রচ্ছদ", title: "রান্নাঘরের গল্প", subtitle: "বর্ষা সংখ্যা · ২০২৬", body: "রান্না, স্মৃতি আর বাংলার ঘরের স্বাদ নিয়ে আমাদের বিশেষ আয়োজন।" },
  { label: "সম্পাদকের কথা", title: "স্বাদে জড়ানো গল্প", subtitle: "আমাদের কথা", body: "একটি রান্নাঘর শুধু রান্নার জায়গা নয়। সেখানে জমে থাকে পরিবারের গল্প, পরিচিত স্বাদ আর একসঙ্গে কাটানো মুহূর্ত।" },
  { label: "এই সংখ্যায়", title: "পাতায় পাতায়", subtitle: "সূচিপত্র", body: "ঋতুর রান্না  ·  প্রিয় রেসিপি  ·  মানুষের গল্প  ·  ঘরের স্বাদ" },
  { label: "বিশেষ লেখা", title: "বর্ষার দুপুরে", subtitle: "রান্নার গল্প", body: "জানালার বাইরে বৃষ্টি আর ঘরে পরিচিত রান্নার গন্ধ। এমন দিনের গল্প নিয়েই এই আয়োজন।" },
];

export default function ReaderPage() {
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(100);
  const locked = page === pages.length;
  const current = pages[page];
  const number = new Intl.NumberFormat("bn-BD");

  return <main className="reader-page">
    <header className="reader-header"><div className="reader-header-start"><SiteLogo className="brand-logo reader-logo"/><Link className="reader-back" href="/magazines">← ম্যাগাজিনে ফিরুন</Link></div><div className="reader-heading"><strong>রান্নাঘরের গল্প</strong><small>বর্ষা সংখ্যা · নমুনা পাঠ</small></div><Link className="reader-subscribe" href="/subscribe">সাবস্ক্রিপশন</Link></header>
    <div className="reader-banner">এটি রিডারের ডেমো। নমুনা পাতা দেখানো হচ্ছে; আসল PDF ও পেমেন্ট পরে যুক্ত হবে।</div>
    <div className="reader-toolbar"><div className="reader-paging"><button disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="আগের পাতা">←</button><span>{locked ? "প্রিমিয়াম পাতা" : `পাতা ${number.format(page + 1)} / ৪`}</span><button disabled={locked} onClick={() => setPage(page + 1)} aria-label="পরের পাতা">→</button></div><div className="reader-paging"><button disabled={zoom === 80} onClick={() => setZoom(zoom - 10)} aria-label="ছোট করুন">−</button><span>{zoom}%</span><button disabled={zoom === 120} onClick={() => setZoom(zoom + 10)} aria-label="বড় করুন">＋</button></div></div>
    <div className="reader-stage"><article className={`reader-sheet ${page === 0 ? "reader-cover" : ""} ${locked ? "reader-locked" : ""}`} style={{ width: `calc(min(560px, 100vw - 32px) * ${zoom / 100})` }}>
      <span className="reader-sheet-top">হ্যাংলা হেঁশেল <span>{locked ? "প্রিমিয়াম সংখ্যা" : current.label}</span></span>
      {locked ? <div className="lock-content"><span className="lock-icon" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none"><rect x="5" y="10" width="14" height="11" rx="2" stroke="currentColor" strokeWidth="1.8"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg></span><span className="eyebrow">বিনামূল্যের প্রিভিউ শেষ</span><h1>বাকি পাতাগুলো পড়ুন</h1><p>সম্পূর্ণ সংখ্যাটি পড়তে ম্যাগাজিনটি কিনুন অথবা যোগ্য সাবস্ক্রিপশন নিন।</p><Link className="btn dark" href="/subscribe">মূল্য পরিশোধের তথ্য দেখুন →</Link><small>পেমেন্ট সুবিধা শীঘ্রই চালু হবে।</small></div> : <div className="reader-sheet-content"><span className="eyebrow">{current.subtitle}</span><h1>{current.title}</h1><div className="reader-illustration" aria-hidden="true">✿</div><p>{current.body}</p></div>}
      <span className="reader-page-number">{locked ? "🔒" : number.format(page + 1)}</span>
    </article></div>
    <div className="reader-bottom"><span>বিনামূল্যের নমুনা · ৪টি পাতা</span>{!locked && <button className="text-link reader-next" onClick={() => setPage(page + 1)}>{page === pages.length - 1 ? "বাকি পাতা দেখুন 🔒" : "পরের পাতা →"}</button>}</div>
    <div className="reader-ad"><AdSlot /></div>
  </main>;
}
