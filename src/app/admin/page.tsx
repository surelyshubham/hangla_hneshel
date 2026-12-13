import Link from "@/app/components/pending-link";
import { count, eq } from "drizzle-orm";
import { blogPosts, magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { redirect } from "next/navigation";
import { adminCommerceCounts, adminReportRange } from "@/lib/admin-reporting";

export const dynamic = "force-dynamic";
export default async function AdminHome({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string; environment?: string }> }) {
  const user = await requireRole(["administrator", "editor"]);
  if (user.role === "editor") redirect("/admin/blog");
  const db = getDatabase();
  const range = adminReportRange(await searchParams);
  const [magazineCount, storyCount, draftCount, commerce] = await Promise.all([
    db.select({ value: count() }).from(magazines).where(eq(magazines.status, "published")),
    db.select({ value: count() }).from(blogPosts).where(eq(blogPosts.status, "published")),
    db.select({ value: count() }).from(blogPosts).where(eq(blogPosts.status, "draft")),
    adminCommerceCounts(range),
  ]);
  const format = new Intl.NumberFormat("bn-BD");
  const money = new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" });
  return <>
    <h2>লেনদেন ও পাঠক</h2>
    <form className="report-filters">
      <label>সময়কাল<select name="period" defaultValue={range.period}><option value="today">আজ</option><option value="7">শেষ ৭ দিন</option><option value="30">শেষ ৩০ দিন</option><option value="custom">নির্দিষ্ট তারিখ</option></select></label>
      <label>শুরু<input type="date" name="from" defaultValue={range.fromLabel} /></label><label>শেষ<input type="date" name="to" defaultValue={range.toLabel} /></label>
      <label>পেমেন্টের ধরন<select name="environment" defaultValue={range.environment}><option value="production">বাস্তব পেমেন্ট</option><option value="sandbox">পরীক্ষামূলক পেমেন্ট</option><option value="unknown">ধরন অজানা</option></select></label>
      <button className="btn light">প্রয়োগ করুন</button>
    </form>
    <p className="muted">{range.fromLabel} – {range.toLabel} (ভারতীয় সময়)</p>
    <div className="stat-grid" aria-label="লেনদেন ও পাঠকের পরিসংখ্যান">
      <Link className="stat" href={`/admin/payments?environment=${range.environment}`}><span>পরিশোধিত লেনদেন</span><strong>{format.format(commerce.paid)}</strong></Link>
      <div className="stat"><span>ম্যাগাজিন ও সদস্যপদে প্রাপ্ত</span><strong>{money.format((commerce.issues + commerce.plans) / 100)}</strong><small>সংখ্যা {money.format(commerce.issues/100)} · প্ল্যান {money.format(commerce.plans/100)}</small></div>
      <div className="stat"><span>পপ-আপ অগ্রিম</span><strong>{money.format(commerce.deposits / 100)}</strong><small>নিশ্চিত ফেরত {money.format(commerce.refunds / 100)}</small></div>
      <div className="stat"><span>মোট নিট আদায়</span><strong>{money.format((commerce.issues + commerce.plans + commerce.deposits - commerce.refunds) / 100)}</strong></div>
      <div className="stat"><span>পরিশোধকারী গ্রাহক</span><strong>{format.format(commerce.paidBuyers)}</strong></div>
      <Link className="stat" href="/admin/readers"><span>নতুন পাঠক</span><strong>{format.format(commerce.registrations.all)}</strong><small>যাচাইকৃত {format.format(commerce.registrations.verified)}</small></Link>
      <Link className="stat" href="/admin/subscriptions"><span>বর্তমান সক্রিয় অনলাইন সদস্যপদ</span><strong>{format.format(commerce.memberships.active)}</strong><small>৩০ দিনে শেষ হবে {format.format(commerce.memberships.expiring)}</small></Link>
    </div>
    <div className="panel"><h2>প্রকাশনার অবস্থা</h2><div className="admin-grid">
      <Link className="admin-link" href="/admin/magazines"><b>প্রকাশিত ম্যাগাজিন</b><span>{format.format(magazineCount[0].value)}</span></Link>
      <Link className="admin-link" href="/admin/blog"><b>প্রকাশিত লেখা</b><span>{format.format(storyCount[0].value)}</span></Link>
      <Link className="admin-link" href="/admin/blog"><b>ব্লগের খসড়া</b><span>{format.format(draftCount[0].value)}</span></Link>
    </div></div>
  </>;
}
