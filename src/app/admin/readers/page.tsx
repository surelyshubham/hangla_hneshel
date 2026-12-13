import { and, desc, ilike, or, sql } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { authUser } from "@/db/auth-schema";
import { paymentOrders, subscriptions, users } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";

export const dynamic = "force-dynamic";

export default async function Readers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireRole(["administrator"]);
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Math.max(1, Number(params.page)) : 1;
  const rows = await getDatabase().select({ id: authUser.id, email: authUser.email, name: authUser.name,
    createdAt: authUser.createdAt, verified: authUser.emailVerified,
    purchased: sql<boolean>`exists (select 1 from ${paymentOrders} orders where orders.kind in ('issue', 'plan', 'print_plan')
      and orders.status = 'paid' and (orders.user_id = "auth_user".id or
        ("auth_user".email_verified and orders.user_id is null and orders.guest_email = lower("auth_user".email))))`,
    active: sql<boolean>`exists (select 1 from ${subscriptions} member where member.user_id = "auth_user".id
      and member.starts_at <= now() and member.ends_at > now() and (member.revoked_at is null or member.revoked_at > now()))`,
  }).from(authUser).where(and(sql`not exists (select 1 from ${users} staff where staff.auth_user_id = "auth_user".id and staff.role in ('administrator', 'editor'))`,
    q ? or(ilike(authUser.name, `%${q}%`), ilike(authUser.email, `%${q}%`)) : undefined))
    .orderBy(desc(authUser.createdAt), desc(authUser.id)).offset((page - 1) * 25).limit(26);
  const date = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
  return <>
    <h2>পাঠক</h2>
    <form className="report-filters"><label>নাম বা ইমেল<input name="q" defaultValue={q} maxLength={120} /></label><button className="btn light">খুঁজুন</button></form>
    <div className="panel table-scroll"><table className="table" aria-label="পাঠকদের তালিকা">
      <thead><tr><th scope="col">পাঠক</th><th scope="col">নিবন্ধন</th><th scope="col">ইমেল যাচাই</th><th scope="col">কেনাকাটা</th><th scope="col">অনলাইন সদস্যপদ</th></tr></thead>
      <tbody>{rows.slice(0,25).map(reader => <tr key={reader.id}><th scope="row">{reader.name}<small className="table-detail">{reader.email}</small></th>
        <td>{date.format(reader.createdAt)}</td><td>{reader.verified ? "যাচাইকৃত" : "বাকি"}</td><td>{reader.purchased ? "পরিশোধিত" : "কেনাকাটা নেই"}</td><td>{reader.active ? "সক্রিয়" : "সক্রিয় নেই"}</td></tr>)}</tbody>
    </table>{!rows.length && <p>এই তালিকায় কোনো পাঠক নেই।</p>}</div>
    <nav className="purchase-actions" aria-label="পাঠক তালিকার পৃষ্ঠা">
      {page > 1 && <Link className="text-link" href={`?q=${encodeURIComponent(q)}&page=${page-1}`}>← আগের পৃষ্ঠা</Link>}
      {rows.length > 25 && <Link className="text-link" href={`?q=${encodeURIComponent(q)}&page=${page+1}`}>পরের পৃষ্ঠা →</Link>}
    </nav>
  </>;
}
