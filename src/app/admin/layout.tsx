import Link from "next/link";
import { requireRole } from "@/lib/authorization";
import SignOut from "./sign-out";

const links = [["/admin", "ওভারভিউ"], ["/admin/magazines", "ম্যাগাজিন"], ["/admin/issues", "সংখ্যা"], ["/admin/blog", "ব্লগ লেখা"], ["/admin/readers", "পাঠক"], ["/admin/subscriptions", "সাবস্ক্রিপশন"], ["/admin/payments", "পেমেন্ট"], ["/admin/ads", "বিজ্ঞাপন"]];

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await requireRole(["administrator", "editor"]);
  const visibleLinks = user.role === "administrator" ? links : links.filter(([href]) => href === "/admin/blog");
  return <div className="admin-wrap"><aside className="admin-side"><Link className="brand" href="/">হ্যাংলা হেঁশেল<small>কনটেন্ট স্টুডিও</small></Link><nav aria-label="অ্যাডমিন মেনু">{visibleLinks.map(([href,label])=><Link href={href} key={href}>{label}</Link>)}<Link href="/">সাইট দেখুন ↗</Link></nav></aside><main className="admin-main"><header className="admin-top"><h1>কনটেন্ট স্টুডিও</h1><SignOut /></header><div className="admin-content">{children}</div></main></div>;
}
