"use client";

import Image from "next/image";
import Link from "@/app/components/pending-link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useHydrated } from "@/lib/use-hydrated";
import type { MenuItem } from "@/lib/menu-order";

export default function SiteHeader({ items, checkoutEnabled }: {
  items: MenuItem[]; checkoutEnabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [submenu, setSubmenu] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const ready = useHydrated();
  const primaryItems = items.filter(item => !item.parentId);
  const hasMenu = primaryItems.length > 0;

  const close = useCallback(() => {
    setOpen(false);
    setSubmenu(null);
  }, []);

  useEffect(() => {
    if (!open && !submenu) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      close();
      document.getElementById(open ? "site-menu-toggle" : `submenu-toggle-${submenu}`)?.focus();
    }
    function onOutsidePointer(event: PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) close();
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onOutsidePointer);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onOutsidePointer);
    };
  }, [close, open, submenu]);

  return <header ref={header} className="topbar site-header"><div className="shell nav site-nav">
    <Link className="brand-logo" href="/" aria-label="হ্যাংলা হেঁশেল — হোম" onClick={close}><Image src="/hangla-logo.jpg" alt="হ্যাংলা হেঁশেল" width={576} height={237} priority /></Link>
    {hasMenu && <nav id="site-navigation" className={`links site-links${open ? " is-open" : ""}`} aria-label="প্রধান মেনু">
      {primaryItems.map(item => {
        const children = items.filter(child => child.parentId === item.id);
        return <div className="nav-item" key={item.id}>
          <Link href={item.href} onClick={close}>{item.label}</Link>
          {children.length > 0 && <>
            <button type="button" className="submenu-toggle" id={`submenu-toggle-${item.id}`} disabled={!ready} aria-label={`${item.label} সাবমেনু`}
              aria-controls={`submenu-${item.id}`}
              aria-expanded={submenu === item.id} onClick={() => setSubmenu(submenu === item.id ? null : item.id)}>▾</button>
            <div id={`submenu-${item.id}`} className="submenu" hidden={submenu !== item.id}>
              {children.map(child => <Link key={child.id} href={child.href} onClick={close}>{child.label}</Link>)}
            </div>
          </>}
        </div>;
      })}
    </nav>}
    <div className="nav-actions">
      <Link className="btn dark desktop-subscribe" href={checkoutEnabled ? "/subscribe" : "/magazines"} onClick={close}>
        {checkoutEnabled ? "সাবস্ক্রাইব" : "ফ্রি প্রিভিউ"}
      </Link>
      {hasMenu && <button type="button" className="menu-toggle" id="site-menu-toggle" disabled={!ready} aria-controls="site-navigation"
        aria-expanded={open} aria-label={open ? "মেনু বন্ধ করুন" : "মেনু খুলুন"} onClick={() => open ? close() : setOpen(true)}>
        <span></span><span></span><span></span>
      </button>}
    </div>
  </div></header>;
}
