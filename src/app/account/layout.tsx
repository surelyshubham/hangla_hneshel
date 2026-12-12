import Link from "@/app/components/pending-link";
import Image from "next/image";
import AdSlot from "@/app/components/ad-slot";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import SignOut from "@/app/admin/sign-out";

const links = [["/account", "ওভারভিউ"], ["/account/library", "আমার সংগ্রহ"], ["/account/subscription", "সাবস্ক্রিপশন"], ["/account/history", "পেমেন্টের ইতিহাস"], ["/account/profile", "প্রোফাইল"], ["/contact", "গ্রাহক সহায়তা"]];

export default async function AccountLayout({ children }: Readonly<{children: React.ReactNode}>) {
  const session=await auth.api.getSession({headers:await headers()});if(!session)redirect("/login?next=account");
  return <div className="account-page"><header className="account-header"><Link className="brand-logo account-logo" href="/" aria-label="হ্যাংলা হেঁশেল — হোম"><Image src="/hangla-logo.jpg" alt="হ্যাংলা হেঁশেল" width={576} height={237} priority /></Link><Link className="text-link" href="/">← মূল সাইট</Link></header><div className="account-container"><aside className="account-side"><span className="eyebrow">পাঠকের কোণ</span><h1>আমার অ্যাকাউন্ট</h1><nav aria-label="অ্যাকাউন্ট মেনু">{links.map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</nav><SignOut/></aside><main className="account-main">{children}<AdSlot className="ad-spaced" /></main></div></div>;
}
