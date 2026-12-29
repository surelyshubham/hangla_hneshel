import Link from "@/app/components/pending-link";
import Image from "next/image";
import { requireRole } from "@/lib/authorization";
import SignOut from "./sign-out";

const links = [["/admin", "ওভারভিউ"], ["/admin/content", "সব লেখা"], ["/admin/blog", "ব্লগ লেখা"], ["/admin/homepage", "হোমপেজের লেখা"], ["/admin/hero", "হোমপেজ স্লাইড"], ["/admin/about", "আমাদের কথা"], ["/admin/magazines", "ম্যাগাজিন"], ["/admin/issues", "সংখ্যা"], ["/admin/categories", "বিভাগ"], ["/admin/menus", "মেনু"], ["/admin/readers", "পাঠক"], ["/admin/plans", "প্ল্যান ও মূল্য"], ["/admin/subscriptions", "সাবস্ক্রিপশন"], ["/admin/print-subscriptions", "ছাপা কপির অর্ডার"], ["/admin/payments", "পেমেন্ট"], ["/admin/restaurants", "রেস্তোরাঁ"], ["/admin/pop-ups", "পপ-আপ ক্যালেন্ডার ও বুকিং"], ["/admin/ads", "বিজ্ঞাপন"]];

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await requireRole(["administrator", "editor"]);
  const visibleLinks = user.role === "administrator" ? links : links.filter(([href]) => href === "/admin" || href === "/admin/blog" || href === "/admin/content");
  return <div className="admin-wrap"><aside className="admin-side"><Link className="admin-logo" href="/" aria-label="হ্যাংলা হেঁশেল — হোম"><Image src="/hangla-logo.jpg" alt="হ্যাংলা হেঁশেল" width={576} height={237} priority /></Link><span className="admin-brand-caption">কনটেন্ট স্টুডিও</span><nav aria-label="অ্যাডমিন মেনু">{visibleLinks.map(([href,label])=><Link href={href} key={href}>{label}</Link>)}<Link href="/account">পাঠকের প্যানেল দেখুন ↗</Link><Link href="/">সাইট দেখুন ↗</Link></nav></aside><main className="admin-main"><header className="admin-top"><h1>কনটেন্ট স্টুডিও</h1><SignOut /></header><div className="admin-content">{children}</div></main></div>;
}
