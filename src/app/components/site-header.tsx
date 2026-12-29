"use client";

import Image from "next/image";
import Link from "@/app/components/pending-link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useHydrated } from "@/lib/use-hydrated";
import type { groupCategories } from "@/lib/categories";

type Menu = { id: string; label: string; href: string; parentId: string | null; position: number };
type CategoryGroups = ReturnType<typeof groupCategories>;

function CategoryMenu({ groups, close }: { groups: CategoryGroups; close: () => void }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <ul className="category-menu-list">
      {groups.map(({ category, children }) => {
        const childrenId = `menu-categories-${category.id}`;
        const isOpen = expanded === category.id;
        return <li key={category.id}>
          <div className="category-menu-row">
            <Link href={`/stories?category=${category.slug}`} prefetch={false} onClick={close}>{category.name}</Link>
            {children.length > 0 && (
              <button className="category-menu-toggle submenu-toggle" type="button"
                aria-label={`${category.name} উপবিভাগ`} aria-controls={childrenId} aria-expanded={isOpen}
                onClick={() => setExpanded(isOpen ? null : category.id)}>▾</button>
            )}
          </div>
          {children.length > 0 && (
            <ul id={childrenId} className="category-menu-children" hidden={!isOpen}>
              {children.map(child => <li key={child.id}>
                <Link href={`/stories?category=${child.slug}`} prefetch={false} onClick={close}>{child.name}</Link>
              </li>)}
            </ul>
          )}
        </li>;
      })}
    </ul>
  );
}

export default function SiteHeader({ items, categoryGroups, checkoutEnabled }: {
  items: Menu[]; categoryGroups: CategoryGroups; checkoutEnabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [submenu, setSubmenu] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const ready = useHydrated();
  const storiesLink = items.find(item => item.href === "/stories" || item.href === "/stories/");
  const categoryHost = storiesLink && (storiesLink.parentId ?? storiesLink.id);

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
    <nav id="site-navigation" className={`links site-links${open ? " is-open" : ""}`} aria-label="প্রধান মেনু">
      {items.filter(item => !item.parentId).map(item => {
        const children = items.filter(child => child.parentId === item.id);
        const showCategories = categoryGroups.length > 0 && categoryHost === item.id;
        return <div className={`nav-item${showCategories ? " has-category-menu" : ""}`} key={item.id}>
          <Link href={item.href} onClick={close}>{item.label}</Link>
          {(children.length > 0 || showCategories) && <>
            <button type="button" className="submenu-toggle" id={`submenu-toggle-${item.id}`} disabled={!ready} aria-label={`${item.label} সাবমেনু`}
              aria-controls={`submenu-${item.id}`}
              aria-expanded={submenu === item.id} onClick={() => setSubmenu(submenu === item.id ? null : item.id)}>▾</button>
            <div id={`submenu-${item.id}`} className={`submenu${showCategories ? " category-submenu" : ""}`} hidden={submenu !== item.id}>
              {children.map(child => <Link key={child.id} href={child.href} onClick={close}>{child.label}</Link>)}
              {submenu === item.id && showCategories && <CategoryMenu groups={categoryGroups} close={close} />}
            </div>
          </>}
        </div>;
      })}
      {!items.some(item => item.href === "/contact" || item.href === "/contact/") && (
        <div className="nav-item"><Link href="/contact" onClick={close}>যোগাযোগ</Link></div>
      )}
      <Link className="mobile-subscribe" href={checkoutEnabled ? "/subscribe" : "/magazines"} onClick={close}>{checkoutEnabled ? "সাবস্ক্রাইব করুন →" : "ফ্রি প্রিভিউ পড়ুন →"}</Link>
    </nav>
    <div className="nav-actions">
      <Link className="btn dark desktop-subscribe" href={checkoutEnabled ? "/subscribe" : "/magazines"} onClick={close}>
        {checkoutEnabled ? "সাবস্ক্রাইব" : "ফ্রি প্রিভিউ"}
      </Link>
      <button type="button" className="menu-toggle" id="site-menu-toggle" disabled={!ready} aria-controls="site-navigation"
        aria-expanded={open} aria-label={open ? "মেনু বন্ধ করুন" : "মেনু খুলুন"} onClick={() => open ? close() : setOpen(true)}>
        <span></span><span></span><span></span>
      </button>
    </div>
  </div></header>;
}
