"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return <header className="topbar site-header"><div className="shell nav site-nav">
    <Link className="brand-logo" href="/" aria-label="হ্যাংলা হেঁশেল — হোম" onClick={() => setOpen(false)}><Image src="/hangla-logo.jfif" alt="হ্যাংলা হেঁশেল" width={576} height={237} priority /></Link>
    <nav id="site-navigation" className={`links site-links${open ? " is-open" : ""}`} aria-label="প্রধান মেনু">
      <Link href="/magazines" onClick={() => setOpen(false)}>ম্যাগাজিন</Link>
      <Link href="/stories" onClick={() => setOpen(false)}>গল্প ও রেসিপি</Link>
      <Link href="/#about" onClick={() => setOpen(false)}>আমাদের কথা</Link>
      <Link href="/account" onClick={() => setOpen(false)}>আমার অ্যাকাউন্ট</Link>
      <Link className="mobile-subscribe" href="/subscribe" onClick={() => setOpen(false)}>সাবস্ক্রাইব করুন →</Link>
    </nav>
    <div className="nav-actions"><Link className="btn dark desktop-subscribe" href="/subscribe">সাবস্ক্রাইব</Link><button type="button" className="menu-toggle" aria-controls="site-navigation" aria-expanded={open} aria-label={open ? "মেনু বন্ধ করুন" : "মেনু খুলুন"} onClick={() => setOpen(!open)}><span></span><span></span><span></span></button></div>
  </div></header>;
}
