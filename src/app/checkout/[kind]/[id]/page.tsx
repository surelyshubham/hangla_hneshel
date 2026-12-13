import { and,eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound,redirect } from "next/navigation";
import Link from "@/app/components/pending-link";
import PublicHeader from "@/app/components/public-header";
import SupportLinks from "@/app/components/support-links";
import { auth } from "@/lib/auth";
import { cashfreeConfigured } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import { issues,magazines,popupBookings,popupSlots,subscriptionPlans } from "@/db/schema";
import { popupDepositsConfigured } from "@/lib/popup-data";
import { formatPopupAmount, formatPopupDate, isPopupId } from "@/lib/popup-rules";
import CheckoutForm from "./checkout-form";
export const dynamic="force-dynamic";
export default async function Checkout({params}:{params:Promise<{kind:string;id:string}>}){
  const {kind,id}=await params;if(!["issue","plan","popup"].includes(kind)||!isPopupId(id))notFound();
  const session=await auth.api.getSession({headers:await headers()});if(!session)redirect(`/login?next=${encodeURIComponent(`/checkout/${kind}/${id}`)}`);
  const db=getDatabase();let title:string,price:number;
  if (kind === "popup") {
    const [item] = await db.select({
      title: popupSlots.title, amount: popupBookings.depositInPaisa, total: popupBookings.totalInPaisa,
      status: popupBookings.status, phone: popupBookings.phone, expires: popupBookings.holdUntil,
      approval: popupBookings.approvalRequired, fee: popupBookings.gatewayFeeInPaisa,
    }).from(popupBookings).innerJoin(popupSlots, eq(popupSlots.id, popupBookings.slotId))
      .where(and(eq(popupBookings.id, id), eq(popupBookings.userId, session.user.id)));
    if (!item) notFound();
    if (item.status !== "awaiting_deposit" || !item.expires || item.expires <= new Date()) redirect("/account/bookings");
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
          {process.env.CASHFREE_ENV === "sandbox" && <p>এটি পরীক্ষামূলক পেমেন্ট।</p>}
          {popupDepositsConfigured(session.user.email) && session.user.emailVerified
            ? <CheckoutForm kind={kind} id={id} phone={item.phone} />
            : <p>এখন অনলাইন অগ্রিম দেওয়া যাচ্ছে না।</p>}
          <Link className="text-link" href="/contact">সহায়তার জন্য যোগাযোগ</Link>
        </main>
      </>
    );
  }
  if(kind==="issue"){const [item]=await db.select({title:issues.title,price:issues.priceInPaisa}).from(issues).innerJoin(magazines,eq(issues.magazineId,magazines.id)).where(and(eq(issues.id,id),eq(issues.status,"published"),eq(magazines.status,"published"),eq(issues.isPremium,true))).limit(1);if(!item||item.price<1)notFound();title=item.title;price=item.price;}
  else{const [item]=await db.select().from(subscriptionPlans).where(and(eq(subscriptionPlans.id,id),eq(subscriptionPlans.active,true))).limit(1);if(!item)notFound();title=item.title;price=item.priceInPaisa;}
  return (
    <>
      <PublicHeader />
      <main className="shell section">
        <Link href="/magazines" className="text-link">← ম্যাগাজিনে ফিরুন</Link>
        <h1>অর্ডার নিশ্চিত করুন</h1>
        <p>{title} · {new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" }).format(price / 100)}</p>
        <div className="checkout-policies">
          <p>পেমেন্ট নিশ্চিত হলে আপনার অ্যাকাউন্টে পড়ার সুযোগ চালু হবে।</p>
          <SupportLinks label="ক্রয়ের শর্ত ও সহায়তা" />
        </div>
        {cashfreeConfigured() && session.user.emailVerified
          ? <CheckoutForm kind={kind} id={id} />
          : <p>পেমেন্ট সুবিধা এখনো চালু হয়নি।</p>}
      </main>
    </>
  );
}
