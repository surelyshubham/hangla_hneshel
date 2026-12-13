import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/app/components/pending-link";
import PublicHeader from "@/app/components/public-header";
import { getRequestSession } from "@/lib/authorization";
import { getGuestIssueReceipt } from "@/lib/guest-issue-orders";
import { isPopupId } from "@/lib/popup-rules";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function IssueReceipt({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ key?: string | string[] }>;
}) {
  const [{ id }, { key }] = await Promise.all([params, searchParams]);
  if (!isPopupId(id) || typeof key !== "string") notFound();
  const order = await getGuestIssueReceipt(id, key);
  if (!order) notFound();
  const paid = order.status === "paid";
  const print = order.kind === "print_plan";
  const library = encodeURIComponent("/account/library");
  const session = paid && !print ? await getRequestSession() : null;
  const price = new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" }).format(order.amount / 100);
  return <>
    <PublicHeader />
    <main className="shell section">
      <Link href={print ? "/subscribe" : "/magazines"} className="text-link">{print ? "← প্ল্যানে ফিরুন" : "← ম্যাগাজিনে ফিরুন"}</Link>
      <h1>{paid ? "পেমেন্ট সফল হয়েছে" : "পেমেন্টের অবস্থা"}</h1>
      <p>{order.title} · {price}</p>
      {paid ? <>
        <p>পেমেন্টের রসিদ কেনার সময় দেওয়া ইমেল ঠিকানায় পাঠানো হবে।</p>
        {print ? <p>ছাপা কপি আপনার দেওয়া ঠিকানায় ডাকযোগে পাঠানো হবে। পাঠানোর খবর ইমেলে পাবেন।</p> : <>
        <p>পেমেন্টের সময় দেওয়া ইমেল দিয়ে লগইন করুন বা অ্যাকাউন্ট তৈরি করুন। সংখ্যাটি আপনার সংগ্রহে পাবেন।</p>
        <div className="purchase-actions">
          <Link className="btn dark" href={session?.user.emailVerified ? "/account/library" : `/login?next=${library}`}>আমার সংগ্রহে যান</Link>
          <Link className="btn light" href={`/register?next=${library}`}>অ্যাকাউন্ট তৈরি করুন</Link>
        </div>
        </>}
      </> : <>
        <p>পেমেন্ট এখনো নিশ্চিত হয়নি। পেমেন্ট করে থাকলে কিছুক্ষণ পর অবস্থা দেখুন।</p>
        <div className="purchase-actions">
          <a className="btn dark" href={`/checkout/receipt/${id}?key=${key}`}>অবস্থা আবার দেখুন</a>
          {order.issueId && <Link className="btn light" href={`/checkout/issue/${order.issueId}`}>চেকআউটে ফিরুন</Link>}
          {print && order.planId && <Link className="btn light" href={`/checkout/print_plan/${order.planId}`}>চেকআউটে ফিরুন</Link>}
        </div>
      </>}
    </main>
  </>;
}
