import { and, desc, eq, gt, isNotNull, isNull, or, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "@/app/components/pending-link";
import IssueCover from "@/app/components/issue-cover";
import { requireReader } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { claimGuestIssueOrders } from "@/lib/guest-issue-orders";
import { activeMembership } from "@/lib/membership";
import { formatPopupAmount, popupRefundStatusLabel } from "@/lib/popup-rules";
import { paymentStatusLabel } from "@/lib/payment-rules";
import { issueCovers, issueEntitlements, issuePdfs, issues, magazines, paymentOrders, popupBookings, popupRefunds, subscriptions } from "@/db/schema";

export const dynamic = "force-dynamic";
const date = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

export default async function AccountSection({ params }: { params: Promise<{ section: string }> }) {
  const [{ section }, user] = await Promise.all([params, requireReader()]);
  if (section === "profile") return <><h2 className="account-title">প্রোফাইল</h2><div className="panel"><p>নাম: {user.name}</p><p>ইমেল: {user.email}</p></div></>;
  const db = getDatabase();
  if (section === "library") {
    await claimGuestIssueOrders(user);
    const membership = await activeMembership(user.id);
    const library = await db.select({ id: issues.id, title: issues.title, magazine: magazines.title,
      premium: issues.isPremium, bought: isNotNull(issueEntitlements.id),
      hasCover: sql<boolean>`exists (select 1 from ${issueCovers} where ${issueCovers.issueId} = ${issues.id})`,
    }).from(issues).innerJoin(magazines, eq(issues.magazineId, magazines.id)).innerJoin(issuePdfs, eq(issuePdfs.issueId, issues.id))
      .leftJoin(issueEntitlements, and(eq(issueEntitlements.issueId, issues.id), eq(issueEntitlements.userId, user.id), isNull(issueEntitlements.revokedAt)))
      .where(and(eq(issues.status, "published"), eq(magazines.status, "published"), gt(issues.pageCount, 0), membership ? undefined : isNotNull(issueEntitlements.id)))
      .orderBy(desc(issues.publishedAt), desc(issues.createdAt));
    return <>
      <h2 className="account-title">আমার সংগ্রহ</h2>
      {membership && <p>অনলাইন সদস্যপদ সক্রিয় · {date.format(membership.endsAt)} পর্যন্ত <Link className="text-link" href="/account/subscription">সদস্যপদ দেখুন →</Link></p>}
      {library.length ? <div className="cards">{library.map(issue => <article className="issue-card" key={issue.id}>
        <IssueCover id={issue.id} title={issue.title} hasCover={issue.hasCover} />
        <div className="issue-card-copy"><span className="eyebrow">{issue.bought ? "কেনা সংখ্যা" : issue.premium ? "সদস্যপদে অন্তর্ভুক্ত" : "বিনামূল্যে"}</span>
          <h3>{issue.title}</h3><p>{issue.magazine}</p>
          <Link href={`/reader/${issue.id}`} className="btn dark" aria-label={`${issue.title} পড়ুন`}>পড়ুন</Link>
        </div>
      </article>)}</div> : <p>আপনার সংগ্রহ এখনো খালি।</p>}
      <div className="purchase-actions"><Link className="text-link" href="/magazines">ম্যাগাজিন দেখুন →</Link>
        {!membership && <Link className="text-link" href="/subscribe">সাবস্ক্রিপশন দেখুন →</Link>}</div>
    </>;
  }
  if (section === "subscription") {
    const now = new Date();
    const [membership, scheduled] = await Promise.all([activeMembership(user.id, now), db.select({ start: subscriptions.startsAt, end: subscriptions.endsAt })
      .from(subscriptions).where(and(eq(subscriptions.userId, user.id), gt(subscriptions.startsAt, now), or(isNull(subscriptions.revokedAt), gt(subscriptions.revokedAt, now))))
      .orderBy(desc(subscriptions.endsAt)).limit(1)]);
    return <>
      <h2 className="account-title">আমার সাবস্ক্রিপশন</h2>
      {membership ? <section className="panel"><h3>{membership.title ?? "অনলাইন সদস্যপদ"}</h3><p>সদস্যপদ সক্রিয়। {date.format(membership.startsAt)} – {date.format(membership.endsAt)}</p>
        <Link className="btn dark" href="/account/library">আমার সংগ্রহে পড়ুন</Link>
      </section> : <p>কোনো সক্রিয় অনলাইন সাবস্ক্রিপশন নেই।</p>}
      {scheduled[0] && <p>নবায়নের মেয়াদ {date.format(scheduled[0].start)} – {date.format(scheduled[0].end)}</p>}
      <p><Link className="text-link" href="/subscribe">{membership ? "সদস্যপদ নবায়নের প্ল্যান দেখুন →" : "প্ল্যান দেখুন →"}</Link></p>
    </>;
  }
  if (section === "history") {
    await claimGuestIssueOrders(user);
    const orders = await db.select({ order: paymentOrders, bookingId: popupBookings.id, refund: popupRefunds }).from(paymentOrders)
      .leftJoin(popupBookings, eq(popupBookings.paymentOrderId, paymentOrders.id))
      .leftJoin(popupRefunds, eq(popupRefunds.paymentOrderId, paymentOrders.id))
      .where(eq(paymentOrders.userId, user.id)).orderBy(desc(paymentOrders.createdAt));
    return <><h2 className="account-title">পেমেন্টের ইতিহাস</h2>
      {orders.length ? <div className="panel table-scroll"><table className="table" aria-label="পেমেন্টের ইতিহাস">
        <thead><tr><th scope="col">পণ্য</th><th scope="col">তারিখ</th><th scope="col">মোট</th><th scope="col">অবস্থা</th></tr></thead>
        <tbody>{orders.map(({ order, bookingId, refund }) => <tr key={order.id} id={order.id}>
          <th scope="row">{order.title}{bookingId && <small className="table-detail"><Link className="text-link" href={`/account/bookings#${bookingId}`}>বুকিং দেখুন →</Link></small>}</th>
          <td>{date.format(order.paidAt ?? order.createdAt)}</td><td>{formatPopupAmount(order.amountPaisa)}</td><td>{paymentStatusLabel(order.status)}
            {refund && <small className="table-detail">{popupRefundStatusLabel(refund.status)}</small>}</td>
        </tr>)}</tbody>
      </table></div> : <p>এখনো কোনো পেমেন্ট রেকর্ড নেই। <Link className="text-link" href="/magazines">ম্যাগাজিন দেখুন →</Link></p>}
    </>;
  }
  notFound();
}
