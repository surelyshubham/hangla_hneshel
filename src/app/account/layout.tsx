import Link from "@/app/components/pending-link";
import Image from "next/image";
import AdSlot from "@/app/components/ad-slot";
import { requireReader } from "@/lib/authorization";
import SignOut from "@/app/admin/sign-out";
import { Suspense } from "react";

const links = [["/account", "ওভারভিউ"], ["/account/library", "আমার সংগ্রহ"], ["/account/subscription", "সাবস্ক্রিপশন"], ["/account/restaurants", "পপ-আপের রেস্তোরাঁ"], ["/account/pop-ups", "নির্ধারিত অনুষ্ঠান"], ["/account/bookings", "আমার বুকিং"], ["/account/history", "পেমেন্টের ইতিহাস"], ["/account/profile", "প্রোফাইল"], ["/contact", "গ্রাহক সহায়তা"]];

export default async function AccountLayout({ children }: Readonly<{children: React.ReactNode}>) {
  await requireReader();
  return <div className="account-page"><header className="account-header"><Link className="brand-logo account-logo" href="/" aria-label="হ্যাংলা হেঁশেল — হোম"><Image src="/hangla-logo.jpg" alt="হ্যাংলা হেঁশেল" width={576} height={237} priority /></Link><Link className="text-link" href="/">← মূল সাইট</Link></header><div className="account-container"><aside className="account-side"><span className="eyebrow">পাঠকের কোণ</span><h1>আমার অ্যাকাউন্ট</h1><nav aria-label="অ্যাকাউন্ট মেনু">{links.map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</nav><SignOut/></aside><main className="account-main">{children}<div className="account-ads"><Suspense fallback={null}><AdSlot className="ad-spaced" /></Suspense></div></main></div></div>;
}
