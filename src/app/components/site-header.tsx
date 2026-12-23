"use client";

import Image from "next/image";
import Link from "@/app/components/pending-link";
import { useEffect, useState } from "react";
import { useHydrated } from "@/lib/use-hydrated";

type Menu = { id: string; label: string; href: string; parentId: string | null; position: number };
export default function SiteHeader({ items, checkoutEnabled }: { items: Menu[]; checkoutEnabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [submenu, setSubmenu] = useState<string | null>(null);
  const ready = useHydrated();

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return <header className="topbar site-header"><div className="shell nav site-nav">
    <Link className="brand-logo" href="/" aria-label="হ্যাংলা হেঁশেল — হোম" onClick={() => setOpen(false)}><Image src="/hangla-logo.jpg" alt="হ্যাংলা হেঁশেল" width={576} height={237} priority /></Link>
    <nav id="site-navigation" className={`links site-links${open ? " is-open" : ""}`} aria-label="প্রধান মেনু">
      {items.filter(item => !item.parentId).map(item => {
        const children = items.filter(child => child.parentId === item.id);
        return <div className="nav-item" key={item.id}>
          <Link href={item.href} onClick={() => setOpen(false)}>{item.label}</Link>
          {children.length > 0 && <>
            <button type="button" className="submenu-toggle" disabled={!ready} aria-label={`${item.label} সাবমেনু`}
              aria-expanded={submenu === item.id} onClick={() => setSubmenu(submenu === item.id ? null : item.id)}>▾</button>
            {submenu === item.id && <div className="submenu">
              {children.map(child => <Link key={child.id} href={child.href} onClick={() => { setOpen(false); setSubmenu(null); }}>{child.label}</Link>)}
            </div>}
          </>}
        </div>;
      })}
      {!items.some(item => item.href === "/contact" || item.href === "/contact/") && (
        <div className="nav-item"><Link href="/contact" onClick={() => setOpen(false)}>যোগাযোগ</Link></div>
      )}
      <Link className="mobile-subscribe" href={checkoutEnabled ? "/subscribe" : "/magazines"} onClick={() => setOpen(false)}>{checkoutEnabled ? "সাবস্ক্রাইব করুন →" : "ফ্রি প্রিভিউ পড়ুন →"}</Link>
    </nav>
    <div className="nav-actions">
      <Link className="btn dark desktop-subscribe" href={checkoutEnabled ? "/subscribe" : "/magazines"}>
        {checkoutEnabled ? "সাবস্ক্রাইব" : "ফ্রি প্রিভিউ"}
      </Link>
      <button type="button" className="menu-toggle" disabled={!ready} aria-controls="site-navigation"
        aria-expanded={open} aria-label={open ? "মেনু বন্ধ করুন" : "মেনু খুলুন"} onClick={() => setOpen(!open)}>
        <span></span><span></span><span></span>
      </button>
    </div>
  </div></header>;
}
