import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { authUser } from "@/db/auth-schema";
import { paymentOrders, subscriptions } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";

export const dynamic = "force-dynamic";

export default async function Subscriptions({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requireRole(["administrator"]);
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const status = params.status === "active" || params.status === "expired" || params.status === "scheduled" ? params.status : "";
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Math.max(1, Number(params.page)) : 1;
  const state = sql<string>`case when ${subscriptions.revokedAt} <= now() then 'revoked' when ${subscriptions.endsAt} <= now() then 'expired'
    when ${subscriptions.startsAt} > now() then 'scheduled' else 'active' end`;
  const rows = await getDatabase().select({ membership: subscriptions, name: authUser.name, email: authUser.email,
    title: paymentOrders.title, state }).from(subscriptions).innerJoin(authUser, eq(authUser.id, subscriptions.userId))
    .leftJoin(paymentOrders, eq(paymentOrders.id, subscriptions.sourceOrderId))
    .where(and(q ? or(ilike(authUser.name, `%${q}%`), ilike(authUser.email, `%${q}%`)) : undefined,
      status ? sql`${state} = ${status}` : undefined)).orderBy(desc(subscriptions.createdAt), desc(subscriptions.id)).offset((page-1)*25).limit(26);
  const date = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
  const labels: Record<string, string> = { active: "সক্রিয়", expired: "মেয়াদ শেষ", scheduled: "নির্ধারিত", revoked: "বাতিল" };
  const query = `?q=${encodeURIComponent(q)}&status=${status}`;
  return <>
    <div className="panel-head"><h2>অনলাইন সাবস্ক্রিপশন</h2><Link className="text-link" href="/admin/print-subscriptions">ছাপা কপির অর্ডার →</Link></div>
    <form className="report-filters"><label>নাম বা ইমেল<input name="q" defaultValue={q} maxLength={120} /></label>
      <label>অবস্থা<select name="status" defaultValue={status}><option value="">সব</option><option value="active">সক্রিয়</option><option value="expired">মেয়াদ শেষ</option><option value="scheduled">নির্ধারিত</option></select></label><button className="btn light">খুঁজুন</button></form>
    <div className="panel table-scroll"><table className="table" aria-label="অনলাইন সাবস্ক্রিপশনের তালিকা">
      <thead><tr><th scope="col">পাঠক</th><th scope="col">প্ল্যান</th><th scope="col">শুরু</th><th scope="col">শেষ</th><th scope="col">অর্ডার</th><th scope="col">অবস্থা</th></tr></thead>
      <tbody>{rows.slice(0,25).map(row => <tr key={row.membership.id}><th scope="row">{row.name}<small className="table-detail">{row.email}</small></th>
        <td>{row.title ?? "অনলাইন সদস্যপদ"}</td><td>{date.format(row.membership.startsAt)}</td><td>{date.format(row.membership.endsAt)}</td>
        <td>{row.membership.sourceOrderId ?? "—"}</td><td>{labels[row.state]}</td></tr>)}</tbody>
    </table>{!rows.length && <p>এই তালিকায় কোনো অনলাইন সদস্যপদ নেই।</p>}</div>
    <nav className="purchase-actions" aria-label="সাবস্ক্রিপশনের পৃষ্ঠা">
      {page > 1 && <Link className="text-link" href={`${query}&page=${page-1}`}>← আগের পৃষ্ঠা</Link>}
      {rows.length > 25 && <Link className="text-link" href={`${query}&page=${page+1}`}>পরের পৃষ্ঠা →</Link>}
    </nav>
  </>;
}
