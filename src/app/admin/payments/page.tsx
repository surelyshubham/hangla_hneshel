import { paymentStatusLabel } from "@/lib/payment-rules";
import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import Link from "@/app/components/pending-link";
import { issuePaymentReceipts, paymentOrders } from "@/db/schema";
import { authUser } from "@/db/auth-schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { dispatchIssuePaymentReceipt } from "@/lib/issue-payment-receipts";
import { isPopupId } from "@/lib/popup-rules";
export const dynamic="force-dynamic";

async function retryReceipt(data: FormData) {
  "use server";
  await requireRole(["administrator"]);
  const id = data.get("orderId");
  if (typeof id === "string" && isPopupId(id)) await dispatchIssuePaymentReceipt(id);
  revalidatePath("/admin/payments");
}

export default async function Payments({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; environment?: string; status?: string }> }) {
  await requireRole(["administrator"]);
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Math.max(1, Number(params.page)) : 1;
  const environment = params.environment === "sandbox" || params.environment === "production" || params.environment === "unknown" ? params.environment : "";
  const status = params.status === "paid" || params.status === "pending" || params.status === "expired" ? params.status : "";
  const orders = await getDatabase().select({
    id: paymentOrders.id, title: paymentOrders.title, amount: paymentOrders.amountPaisa, status: paymentOrders.status,
    created: paymentOrders.createdAt, email: authUser.email, guestEmail: paymentOrders.guestEmail,
    kind: paymentOrders.kind, environment: paymentOrders.environment, paidAt: paymentOrders.paidAt,
    receiptId: issuePaymentReceipts.orderId, receiptAcceptedAt: issuePaymentReceipts.acceptedAt,
  }).from(paymentOrders).leftJoin(authUser, eq(paymentOrders.userId, authUser.id))
    .leftJoin(issuePaymentReceipts, eq(issuePaymentReceipts.orderId, paymentOrders.id))
    .where(and(status ? eq(paymentOrders.status, status) : undefined,
      environment === "unknown" ? isNull(paymentOrders.environment) : environment ? eq(paymentOrders.environment, environment) : undefined,
      q ? or(ilike(paymentOrders.title, `%${q}%`), ilike(authUser.email, `%${q}%`), ilike(paymentOrders.guestEmail, `%${q}%`), sql`${paymentOrders.id}::text = ${q}`) : undefined))
    .orderBy(desc(paymentOrders.createdAt), desc(paymentOrders.id)).offset((page-1)*25).limit(26);
  const amount = new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" });
  const date = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
  const kinds: Record<string, string> = { issue: "সংখ্যা", plan: "অনলাইন সদস্যপদ", print_plan: "ছাপা সদস্যপদ", popup: "পপ-আপ অগ্রিম" };
  const query = `?q=${encodeURIComponent(q)}&environment=${environment}&status=${status}`;
  return <>
    <h2>পেমেন্ট</h2>
    <form className="report-filters"><label>পণ্য, ইমেল বা অর্ডার নম্বর<input name="q" defaultValue={q} maxLength={120} /></label>
      <label>পেমেন্টের ধরন<select name="environment" defaultValue={environment}><option value="">সব</option><option value="production">বাস্তব</option><option value="sandbox">পরীক্ষামূলক</option><option value="unknown">অজানা</option></select></label>
      <label>অবস্থা<select name="status" defaultValue={status}><option value="">সব</option><option value="paid">পরিশোধিত</option><option value="pending">অপেক্ষমাণ</option><option value="expired">সময় পেরিয়েছে</option></select></label>
      <button className="btn light">খুঁজুন</button>
    </form>
    <div className="panel table-scroll">
      <table className="table" aria-label="পেমেন্টের তালিকা">
        <thead><tr><th scope="col">অর্ডার</th><th scope="col">গ্রাহক</th><th scope="col">তারিখ</th><th scope="col">সংস্করণ</th><th scope="col">মূল্য</th><th scope="col">অবস্থা</th><th scope="col">রসিদ</th></tr></thead>
        <tbody>{orders.slice(0,25).map(order => <tr key={order.id}>
          <th scope="row">{order.title}<small className="table-detail">{order.id}</small></th>
          <td>{order.email ?? order.guestEmail}</td><td>{date.format(order.paidAt ?? order.created)}</td>
          <td>{kinds[order.kind] ?? order.kind}<small className="table-detail">{order.environment === "production" ? "বাস্তব" : order.environment === "sandbox" ? "পরীক্ষামূলক" : "অজানা"}</small></td>
          <td>{amount.format(order.amount / 100)}</td><td>{paymentStatusLabel(order.status)}</td>
          <td>{order.receiptId ? order.receiptAcceptedAt ? "পাঠানোর জন্য গৃহীত" : <form action={retryReceipt}>
          <input type="hidden" name="orderId" value={order.id} />
          <button className="btn light">রসিদ পাঠানোর চেষ্টা করুন</button>
          </form> : "—"}</td>
        </tr>)}</tbody>
      </table>
      {!orders.length && <p>এই তালিকায় কোনো অর্ডার নেই।</p>}
    </div>
    <nav className="purchase-actions" aria-label="পেমেন্ট তালিকার পৃষ্ঠা">
      {page > 1 && <Link className="text-link" href={`${query}&page=${page-1}`}>← আগের পৃষ্ঠা</Link>}
      {orders.length > 25 && <Link className="text-link" href={`${query}&page=${page+1}`}>পরের পৃষ্ঠা →</Link>}
    </nav>
  </>;
}
