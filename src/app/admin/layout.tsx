import Link from "next/link";
import { notFound } from "next/navigation";

const links = [["/admin", "ওভারভিউ"], ["/admin/magazines", "ম্যাগাজিন"], ["/admin/issues", "সংখ্যা"], ["/admin/blog", "ব্লগ লেখা"], ["/admin/readers", "পাঠক"], ["/admin/subscriptions", "সাবস্ক্রিপশন"], ["/admin/payments", "পেমেন্ট"], ["/admin/ads", "বিজ্ঞাপন"]];

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  if (process.env.NODE_ENV !== "development") notFound();
  return <div className="admin-wrap"><aside className="admin-side"><Link className="brand" href="/">হ্যাংলা হেঁশেল<small>কনটেন্ট স্টুডিও</small></Link><nav aria-label="অ্যাডমিন মেনু">{links.map(([href,label])=><Link href={href} key={href}>{label}</Link>)}<Link href="/">সাইট দেখুন ↗</Link></nav></aside><main className="admin-main"><header className="admin-top"><h1>কনটেন্ট স্টুডিও</h1><span>টেস্ট</span></header><div className="admin-content"><div className="notice"><b>শুধু স্থানীয় পরীক্ষা:</b> ম্যাগাজিন ও ব্লগ Neon-এ সংরক্ষিত হয়। লগইন ও নিরাপত্তা এখনো চালু নয়; সাইটটি সর্বসাধারণের জন্য চালু করবেন না।</div>{children}</div></main></div>;
}
