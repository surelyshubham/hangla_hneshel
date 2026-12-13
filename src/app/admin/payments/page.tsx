import { paymentStatusLabel } from "@/lib/payment-rules";
import { desc,eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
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

export default async function Payments() {
  await requireRole(["administrator"]);
  const orders = await getDatabase().select({
    id: paymentOrders.id, title: paymentOrders.title, amount: paymentOrders.amountPaisa, status: paymentOrders.status,
    created: paymentOrders.createdAt, email: authUser.email, guestEmail: paymentOrders.guestEmail,
    receiptId: issuePaymentReceipts.orderId, receiptAcceptedAt: issuePaymentReceipts.acceptedAt,
  }).from(paymentOrders).leftJoin(authUser, eq(paymentOrders.userId, authUser.id))
    .leftJoin(issuePaymentReceipts, eq(issuePaymentReceipts.orderId, paymentOrders.id))
    .orderBy(desc(paymentOrders.createdAt)).limit(100);
  const amount = new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" });
  const date = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
  return <>
    <h2>পেমেন্ট</h2>
    <p>সর্বশেষ ১০০টি অর্ডার। অপেক্ষমাণ অর্ডারের জন্য পেমেন্ট প্রদানকারীর তথ্য যাচাই করুন।</p>
    <div className="panel">
      {orders.length ? <ul className="content-list">{orders.map(order => <li key={order.id}>
        <div>
          <strong>{order.title}</strong>
          <div>{order.email ?? order.guestEmail} · {amount.format(order.amount / 100)} · {paymentStatusLabel(order.status)}</div>
          <small>{order.id} · {date.format(order.created)}</small>
          {order.receiptId && <div>{order.receiptAcceptedAt ? "ইমেল পাঠানোর জন্য গৃহীত" : "রসিদের ইমেল অপেক্ষমাণ"}</div>}
        </div>
        {order.receiptId && !order.receiptAcceptedAt && <form action={retryReceipt}>
          <input type="hidden" name="orderId" value={order.id} />
          <button className="btn light">রসিদ পাঠানোর চেষ্টা করুন</button>
        </form>}
      </li>)}</ul> : <p>এখনো কোনো অর্ডার নেই।</p>}
    </div>
  </>;
}
