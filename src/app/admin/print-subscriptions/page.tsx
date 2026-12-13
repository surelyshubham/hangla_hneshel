import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { paymentOrders, printDeliveries, printDispatches } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { retryPrintDispatchNotice } from "./actions";
import { EditPrintAddress, RecordPrintDispatch } from "./print-forms";

export const dynamic = "force-dynamic";

export default async function PrintSubscriptions({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireRole(["administrator"]);
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Math.max(1, Number(params.page)) : 1;
  const db = getDatabase();
  const rows = await db.select({ order: paymentOrders, delivery: printDeliveries,
    ends: sql<Date>`(${paymentOrders.paidAt} at time zone 'Asia/Kolkata' + make_interval(months => ${paymentOrders.durationMonths})) at time zone 'Asia/Kolkata'`.mapWith(paymentOrders.paidAt),
  }).from(printDeliveries).innerJoin(paymentOrders, eq(paymentOrders.id, printDeliveries.orderId))
    .where(and(eq(paymentOrders.kind, "print_plan"), eq(paymentOrders.status, "paid"),
      q ? or(ilike(paymentOrders.guestEmail, `%${q}%`), ilike(printDeliveries.recipient, `%${q}%`)) : undefined))
    .orderBy(desc(paymentOrders.paidAt), desc(paymentOrders.id)).offset((page - 1) * 25).limit(26);
  const visible = rows.slice(0, 25);
  const dispatches = visible.length ? await db.select().from(printDispatches)
    .where(inArray(printDispatches.orderId, visible.map(row => row.order.id))).orderBy(desc(printDispatches.dispatchedAt)) : [];
  const date = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
  const amount = new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" });
  return <>
    <div className="panel-head"><h2>ছাপা সাবস্ক্রিপশনের অর্ডার</h2><Link className="text-link" href="/admin/plans">প্ল্যান ও মূল্য →</Link></div>
    <form className="form-row"><label>নাম বা ইমেল দিয়ে খুঁজুন <input name="q" defaultValue={q} maxLength={120} /></label><button className="btn light">খুঁজুন</button></form>
    <section className="panel table-scroll">
      <table className="table" aria-label="পরিশোধিত ছাপা অর্ডার">
        <thead><tr><th scope="col">প্রাপক ও অর্ডার</th><th scope="col">ডাক ঠিকানা</th><th scope="col">মেয়াদ ও মূল্য</th><th scope="col">পাঠানোর তথ্য</th></tr></thead>
        <tbody>{visible.map(({ order, delivery, ends }) => <tr key={order.id}>
          <th scope="row">{delivery.recipient}<small className="table-detail">{order.title}</small><small className="table-detail">{order.guestEmail}</small><small>{order.id}</small></th>
          <td>{delivery.address}<small className="table-detail">{delivery.city}, {delivery.state} {delivery.pin}</small><small className="table-detail">{delivery.phone}</small>
            <details><summary className="text-link">ঠিকানা সম্পাদনা করুন</summary><EditPrintAddress delivery={delivery} /></details></td>
          <td>{amount.format(order.amountPaisa / 100)}<small className="table-detail">জিএসটি ও ডাক খরচসহ</small>
            {order.paidAt && ends && <small className="table-detail">{date.format(order.paidAt)} – {date.format(ends)}</small>}
            {order.environment === "sandbox" && <small className="table-detail">পরীক্ষামূলক অর্ডার</small>}</td>
          <td><details><summary className="text-link">কপি পাঠানোর তথ্য</summary>
            <RecordPrintDispatch orderId={order.id} />
            <ul>{dispatches.filter(item => item.orderId === order.id).map(item => <li key={item.id}>
              {item.issueTitle} · {date.format(item.dispatchedAt)}{item.tracking && ` · ${item.tracking}`}
              {item.notifiedAt ? <small className="table-detail">ইমেল পাঠানোর জন্য গৃহীত</small> :
                <form action={retryPrintDispatchNotice}><input type="hidden" name="id" value={item.id} /><button className="btn light">ইমেল আবার পাঠান</button></form>}
            </li>)}</ul>
          </details></td>
        </tr>)}</tbody>
      </table>
      {!visible.length && <p>এই তালিকায় কোনো পরিশোধিত ছাপা অর্ডার নেই।</p>}
    </section>
    <nav className="purchase-actions" aria-label="অর্ডারের পৃষ্ঠা">
      {page > 1 && <Link className="text-link" href={`?q=${encodeURIComponent(q)}&page=${page-1}`}>← আগের পৃষ্ঠা</Link>}
      {rows.length > 25 && <Link className="text-link" href={`?q=${encodeURIComponent(q)}&page=${page+1}`}>পরের পৃষ্ঠা →</Link>}
    </nav>
  </>;
}
