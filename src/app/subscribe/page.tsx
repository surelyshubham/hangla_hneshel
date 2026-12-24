import { and, asc, eq, gte } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import AdSlot from "@/app/components/ad-slot";
import PublicHeader from "@/app/components/public-header";
import SiteFooter from "@/app/components/site-footer";
import { subscriptionPlans } from "@/db/schema";
import { cataloguePaymentEnvironment, printCheckoutEnabled, productCheckoutConfigured } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import { subscriptionFormatLabel, validSubscriptionTerm } from "@/lib/subscription-rules";

export const dynamic = "force-dynamic";

export default async function SubscribePage() {
  const plans = (await getDatabase().select().from(subscriptionPlans)
    .where(and(eq(subscriptionPlans.active, true), gte(subscriptionPlans.priceInPaisa, 100)))
    .orderBy(asc(subscriptionPlans.durationMonths)))
    .filter(plan => validSubscriptionTerm(plan.format, plan.durationMonths));
  const onlineCheckout = productCheckoutConfigured("plan");
  const printCheckout = printCheckoutEnabled();
  const number = new Intl.NumberFormat("bn-IN");
  const amount = new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" });
  return <><PublicHeader /><main className="shell section">
    <Link className="text-link" href="/">← হোমে ফিরুন</Link>
    <div className="page-intro">
      <h1 className="section-title">সাবস্ক্রিপশন</h1>
      <p>অনলাইনে পড়ুন অথবা ডাকযোগে ছাপা ম্যাগাজিন পান।</p>
      {cataloguePaymentEnvironment() === "sandbox" && (onlineCheckout || printCheckout) && <p>এখন পরীক্ষামূলক পেমেন্ট চালু আছে।</p>}
    </div>
    <div className="cards">{plans.map(plan => {
      const print = plan.format === "print";
      const canBuy = print ? printCheckout : onlineCheckout;
      return <article className="feature-card" key={plan.id}>
        <span className="eyebrow">{subscriptionFormatLabel(plan.format)}</span>
        <h2>{plan.title}</h2>
        <p>{number.format(plan.durationMonths)} মাস · <strong>{amount.format(plan.priceInPaisa / 100)}</strong></p>
        <p>{print ? "জিএসটি ও ডাক খরচসহ। ভারতে ডাকযোগে ছাপা কপি পাবেন।" : "জিএসটি সহ। মেয়াদ চলাকালীন আমার সংগ্রহে প্রিমিয়াম সংখ্যা পড়ুন।"}</p>
        {canBuy ? <Link className="btn dark" href={`/checkout/${print ? "print_plan" : "plan"}/${plan.id}`}>
          {print ? "ছাপা প্ল্যান কিনুন" : "অনলাইন প্ল্যান কিনুন"}
        </Link> : <p>এই প্ল্যানের পেমেন্ট এখনো চালু হয়নি।</p>}
      </article>;
    })}</div>
    {!plans.length && <p>প্ল্যান শীঘ্রই আসছে।</p>}
    <p><Link className="text-link" href="/magazines">সংখ্যা ও বিনামূল্যের প্রিভিউ দেখুন →</Link></p>
    <AdSlot className="ad-spaced" />
  </main><SiteFooter /></>;
}
