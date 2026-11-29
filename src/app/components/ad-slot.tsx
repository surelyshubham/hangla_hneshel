"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

type Ad = { id: string; title: string; destinationUrl: string };
export default function AdSlot({ className = "" }: { className?: string }) {
  const [ad, setAd] = useState<Ad | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/advertisements/active", { cache: "no-store", signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (!controller.signal.aborted) setAd(data?.ad ?? null); })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const image = ad && <Image src={`/api/advertisements/${ad.id}/image`} alt={ad.title} width={1600} height={400} unoptimized />;
  return <aside className={`ad-space ${ad ? "ad-space-active" : ""} ${className}`} aria-label="বিজ্ঞাপনের স্থান">
    <span>বিজ্ঞাপন</span>
    {ad ? ad.destinationUrl ? <a className="ad-banner" href={ad.destinationUrl} target="_blank" rel="noopener noreferrer sponsored" aria-label={`${ad.title} (নতুন ট্যাবে খুলবে)`}>{image}</a> : <div className="ad-banner">{image}</div> : <><p>আপনার ব্র্যান্ডের জন্য সংরক্ষিত স্থান</p><small>এখানে বিজ্ঞাপন প্রদর্শিত হবে</small></>}
  </aside>;
}
