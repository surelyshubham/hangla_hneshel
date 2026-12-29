import Link from "@/app/components/pending-link";
import { count, eq } from "drizzle-orm";
import { magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { adminCommerceCounts, adminReportRange } from "@/lib/admin-reporting";
import { adminPostTotals, listAdminPosts, postScope } from "@/lib/admin-posts";
import PostTable, { PostStatusSummary } from "./post-table";

export const dynamic = "force-dynamic";
type DashboardQuery = { period?: string; from?: string; to?: string; environment?: string };

export default async function AdminHome({ searchParams }: { searchParams: Promise<DashboardQuery> }) {
  const user = await requireRole(["administrator", "editor"]);
  const scope = postScope(user);
  const [totals, posts] = await Promise.all([adminPostTotals(scope), listAdminPosts(scope, 5)]);
  return <>
    <div className="panel-head editorial-heading">
      <h2>কনটেন্ট ওভারভিউ</h2>
      <Link href="/admin/blog" className="btn dark">নতুন লেখা</Link>
    </div>
    <PostStatusSummary totals={totals} href={status => `/admin/content?status=${status}`} />
    <section className="panel" aria-labelledby="recent-posts-title">
      <div className="panel-head editorial-heading">
        <h2 id="recent-posts-title">সাম্প্রতিক লেখা</h2>
        <Link href="/admin/content" className="text-link">সব লেখা →</Link>
      </div>
      <PostTable posts={posts} canPublish={user.role === "administrator"} />
    </section>
    {user.role === "administrator" && <CommerceOverview searchParams={searchParams} />}
  </>;
}

async function CommerceOverview({ searchParams }: { searchParams: Promise<DashboardQuery> }) {
  const db = getDatabase();
  const range = adminReportRange(await searchParams);
  const [magazineCount, commerce] = await Promise.all([
    db.select({ value: count() }).from(magazines).where(eq(magazines.status, "published")),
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
      <Link className="stat" href="/admin/magazines"><span>প্রকাশিত ম্যাগাজিন</span><strong>{format.format(magazineCount[0].value)}</strong></Link>
    </div>
  </>;
}
