import { and,eq } from "drizzle-orm";
import { notFound,redirect } from "next/navigation";
import Link from "@/app/components/pending-link";
import PublicHeader from "@/app/components/public-header";
import SupportLinks from "@/app/components/support-links";
import { getRequestSession } from "@/lib/authorization";
import { cataloguePaymentEnvironment, guestIssueCheckoutEnabled, paymentEnvironment, popupPaymentEnvironment, printCheckoutEnabled, productCheckoutAccess, sandboxCheckoutTesters } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import { paymentOrders,popupBookings,popupSlots,subscriptionPlans } from "@/db/schema";
import { popupBookingNotice, popupDepositsConfigured } from "@/lib/popup-data";
import { formatPopupAmount, formatPopupDate, isPopupId } from "@/lib/popup-rules";
import { publishedIssue } from "@/lib/issue-queries";
import { issueCanBePurchased } from "@/lib/reader-rules";
import { productCheckoutMessage } from "@/lib/payment-rules";
import { validSubscriptionTerm } from "@/lib/subscription-rules";
import CheckoutForm from "./checkout-form";
export const dynamic="force-dynamic";
export default async function Checkout({params}:{params:Promise<{kind:string;id:string}>}){
  const {kind,id}=await params;if((kind!=="issue"&&kind!=="plan"&&kind!=="print_plan"&&kind!=="popup")||!isPopupId(id))notFound();
  const session = await getRequestSession();
  const next = encodeURIComponent(`/checkout/${kind}/${id}`);
  const loginHref = `/login?next=${next}`;
  const registerHref = `/register?next=${next}`;
  if (kind === "popup") {
    if (!session) redirect(loginHref);
    const [item] = await getDatabase().select({
      title: popupSlots.title, amount: popupBookings.depositInPaisa, total: popupBookings.totalInPaisa,
      status: popupBookings.status, phone: popupBookings.phone, expires: popupBookings.holdUntil,
      approval: popupBookings.approvalRequired, fee: popupBookings.gatewayFeeInPaisa,
      orderId: popupBookings.paymentOrderId, orderEnvironment: paymentOrders.environment,
    }).from(popupBookings).innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
      .leftJoin(paymentOrders, eq(popupBookings.paymentOrderId, paymentOrders.id))
      .where(and(eq(popupBookings.id, id), eq(popupBookings.userId, session.user.id)));
    if (!item) notFound();
    if (item.status !== "awaiting_deposit" || !item.expires || item.expires <= new Date()) redirect("/account/bookings");
    const environment = item.orderId ? item.orderEnvironment ?? paymentEnvironment() : popupPaymentEnvironment();
    return (
      <>
        <PublicHeader />
        <main className="shell section">
          <Link href="/account/bookings" className="text-link">← আমার বুকিং</Link>
          <h1>পপ-আপের অগ্রিম পেমেন্ট</h1>
          <p>{item.title}</p>
          <p>মোট {formatPopupAmount(item.total)} · এখন অগ্রিম {formatPopupAmount(item.amount)}</p>
          {item.fee > 0 && <p>ফি {formatPopupAmount(item.fee)} · এখন মোট পেমেন্ট {formatPopupAmount(item.amount + item.fee)}</p>}
          <p>সময় ধরে রাখা হয়েছে {formatPopupDate(item.expires)} পর্যন্ত (IST)। {item.approval ? "পেমেন্ট যাচাই হলে আপনার অনুরোধ অনুমোদনের জন্য পাঠানো হবে।" : "পেমেন্ট যাচাই হলে বুকিং নিশ্চিত হবে।"}</p>
          {item.approval && <p>অনুষ্ঠান শুরুর আগে বাতিল করলে ₹৯৯ ফেরত পাবেন। অনুরোধ প্রত্যাখ্যাত হলে পুরো পেমেন্ট ফেরত পাবেন। অনুমোদন পেলে অগ্রিম মূল বিলের সঙ্গে সমন্বয় করা হবে।</p>}
          {environment === "sandbox" && <p>এটি পরীক্ষামূলক পেমেন্ট।</p>}
          {environment && popupDepositsConfigured(session.user.email, environment) && session.user.emailVerified
            ? <CheckoutForm kind={kind} id={id} phone={item.phone} expectedMode={environment} />
            : <p>{popupBookingNotice(session.user) ?? "এখন অনলাইন অগ্রিম দেওয়া যাচ্ছে না।"}</p>}
          <Link className="text-link" href="/contact">সহায়তার জন্য যোগাযোগ</Link>
        </main>
      </>
    );
  }
  const print = kind === "print_plan";
  let title: string, price: number, months: number | undefined;
  if (kind === "issue") {
    const item = await publishedIssue(id);
    if (!item || !issueCanBePurchased(item)) notFound();
    title = item.title;
    price = item.priceInPaisa;
  } else {
    const [item] = await getDatabase().select().from(subscriptionPlans)
      .where(and(eq(subscriptionPlans.id, id), eq(subscriptionPlans.active, true), eq(subscriptionPlans.format, print ? "print" : "online"))).limit(1);
    if (!item || item.priceInPaisa < 100 || !validSubscriptionTerm(item.format, item.durationMonths)) notFound();
    title = item.title;
    price = item.priceInPaisa;
    months = item.durationMonths;
  }
  const directCheckout = kind === "issue" && guestIssueCheckoutEnabled();
  const access = print ? (printCheckoutEnabled() ? "ready" : "closed") : directCheckout ? "ready" : productCheckoutAccess(kind, session?.user);
  const guestEmail = print || (directCheckout && !session?.user.emailVerified) ? session?.user.email ?? "" : undefined;
  const sandbox = cataloguePaymentEnvironment() === "sandbox";
  return (
    <>
      <PublicHeader />
      <main className="shell section">
        <Link href={months ? "/subscribe" : "/magazines"} className="text-link">{months ? "← প্ল্যানে ফিরুন" : "← ম্যাগাজিনে ফিরুন"}</Link>
        <h1>{kind === "issue" ? "সংখ্যা কিনুন" : print ? "ছাপা সাবস্ক্রিপশন কিনুন" : "অনলাইন সাবস্ক্রিপশন কিনুন"}</h1>
        <p>{title} · {new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" }).format(price / 100)}</p>
        {months && <p>{new Intl.NumberFormat("bn-IN").format(months)} মাস · জিএসটি{print ? " ও ডাক খরচ" : ""} সহ মোট মূল্য</p>}
        {kind === "issue" && <Link href={`/reader/${id}`} className="text-link">প্রিভিউ পড়ুন →</Link>}
        <div className="checkout-policies">
          <p>{print ? "ভারতের ঠিকানায় ডাকযোগে ছাপা কপি পাবেন। অর্ডারের রসিদ ও পাঠানোর খবর ইমেলে পাবেন।" : guestEmail !== undefined ? "সরাসরি পেমেন্ট করুন। পেমেন্টের পরে একই ইমেল দিয়ে সংখ্যাটি আপনার সংগ্রহে নিন।" : "পেমেন্ট নিশ্চিত হলে আপনার অ্যাকাউন্টে পড়ার সুযোগ চালু হবে।"}</p>
          {sandbox && access === "ready" && <p>এটি পরীক্ষামূলক পেমেন্ট। Cashfree-এর টেস্ট কার্ড ব্যবহার করুন।</p>}
          {sandbox && kind === "issue" && access === "sign-in" && sandboxCheckoutTesters().length > 0 && <p>{productCheckoutMessage.restricted}</p>}
          <SupportLinks label="ক্রয়ের শর্ত ও সহায়তা" />
        </div>
        {access === "ready" && <CheckoutForm kind={kind} id={id} guestEmail={guestEmail} quotedPrice={price} />}
        {access === "sign-in" && <>
          <p>{months ? "সাবস্ক্রিপশনটি আপনার অ্যাকাউন্টে যোগ করতে লগইন করুন বা নতুন অ্যাকাউন্ট তৈরি করুন।" : "সংখ্যাটি আপনার সংগ্রহে রাখতে লগইন করুন বা একটি পাঠক অ্যাকাউন্ট তৈরি করুন।"}</p>
          <div className="purchase-actions">
            <Link className="btn dark" href={loginHref}>লগইন করে এগিয়ে যান</Link>
            <Link className="btn light" href={registerHref}>অ্যাকাউন্ট তৈরি করুন</Link>
          </div>
        </>}
        {access !== "ready" && access !== "sign-in" && <p>{productCheckoutMessage[access]}</p>}
        {access === "verify" && <Link className="text-link" href={`${loginHref}#verify-email`}>যাচাই লিংক আবার পাঠান →</Link>}
      </main>
    </>
  );
}
