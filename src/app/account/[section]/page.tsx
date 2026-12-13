import { paymentStatusLabel } from "@/lib/payment-rules";
import Link from "@/app/components/pending-link";
import { notFound } from "next/navigation";
import { and,desc,eq,gt,isNull,lte,or } from "drizzle-orm";
import { requireReader } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { claimGuestIssueOrders } from "@/lib/guest-issue-orders";
import { issueEntitlements,issues,magazines,subscriptions,paymentOrders,popupBookings,popupRefunds } from "@/db/schema";
import { formatPopupAmount, popupRefundStatusLabel } from "@/lib/popup-rules";
export const dynamic="force-dynamic";
export default async function AccountSection({params}:{params:Promise<{section:string}>}){
  const [{section}, user] = await Promise.all([params, requireReader()]);
  if (section === "library" || section === "history") await claimGuestIssueOrders(user);
  const session = { user };
  const db = getDatabase();
  if(section==="profile")return <><h2 className="account-title">প্রোফাইল</h2><div className="panel"><p>নাম: {session.user.name}</p><p>ইমেল: {session.user.email}</p></div></>;
  if(section==="library"){const now=new Date();const active=await db.select({id:subscriptions.id}).from(subscriptions).where(and(eq(subscriptions.userId,session.user.id),lte(subscriptions.startsAt,now),gt(subscriptions.endsAt,now),or(isNull(subscriptions.revokedAt),gt(subscriptions.revokedAt,now)))).limit(1);const owned=active.length?await db.select({id:issues.id,title:issues.title}).from(issues).innerJoin(magazines,eq(issues.magazineId,magazines.id)).where(and(eq(issues.status,"published"),eq(magazines.status,"published"))):await db.select({id:issues.id,title:issues.title}).from(issueEntitlements).innerJoin(issues,eq(issueEntitlements.issueId,issues.id)).innerJoin(magazines,eq(issues.magazineId,magazines.id)).where(and(eq(issueEntitlements.userId,session.user.id),isNull(issueEntitlements.revokedAt),eq(issues.status,"published"),eq(magazines.status,"published")));return <><h2 className="account-title">আমার সংগ্রহ</h2>{owned.length?<ul>{owned.map(issue=><li key={issue.id}><Link className="text-link" href={`/reader/${issue.id}`}>{issue.title} →</Link></li>)}</ul>:<p>আপনার সংগ্রহ এখনো খালি।</p>}<Link className="text-link" href="/magazines">ম্যাগাজিন দেখুন →</Link></>;}
  if(section==="subscription"){const now=new Date();const active=await db.select().from(subscriptions).where(and(eq(subscriptions.userId,session.user.id),lte(subscriptions.startsAt,now),gt(subscriptions.endsAt,now),or(isNull(subscriptions.revokedAt),gt(subscriptions.revokedAt,now)))).limit(1);return <><h2 className="account-title">আমার সাবস্ক্রিপশন</h2>{active.length?<p>সদস্যপদ সক্রিয়। শেষ হবে: {new Intl.DateTimeFormat("bn-IN",{dateStyle:"long",timeZone:"Asia/Kolkata"}).format(active[0].endsAt)}</p>:<p>কোনো সক্রিয় সাবস্ক্রিপশন নেই।</p>}<Link className="text-link" href="/subscribe">প্ল্যান ও ক্রয়ের অবস্থা দেখুন →</Link></>;}
  if (section === "history") {
    const orders = await db.select({ order: paymentOrders, bookingId: popupBookings.id, refund: popupRefunds }).from(paymentOrders)
      .leftJoin(popupBookings, eq(popupBookings.paymentOrderId, paymentOrders.id))
      .leftJoin(popupRefunds, eq(popupRefunds.paymentOrderId, paymentOrders.id))
      .where(eq(paymentOrders.userId, user.id)).orderBy(desc(paymentOrders.createdAt));
    return <><h2 className="account-title">পেমেন্টের ইতিহাস</h2><p>অপেক্ষমাণ পেমেন্ট নিশ্চিত হতে কিছু সময় লাগতে পারে।</p>
      {orders.length ? <ul>{orders.map(({ order, bookingId, refund }) => <li key={order.id} id={order.id}>
        {order.title} · {formatPopupAmount(order.amountPaisa)} · {paymentStatusLabel(order.status)}
        {refund && <p>{popupRefundStatusLabel(refund.status)} · {formatPopupAmount(refund.amountPaisa)}</p>}
        {bookingId && <Link className="text-link" href={`/account/bookings#${bookingId}`}>বুকিং দেখুন →</Link>}
      </li>)}</ul> : <p>এখনো কোনো পেমেন্ট রেকর্ড নেই। <Link className="text-link" href="/account/bookings">আমার বুকিং দেখুন</Link></p>}
    </>;
  }
  notFound();
}
