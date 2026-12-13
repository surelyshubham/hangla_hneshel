import { asc, eq } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import AdSlot from "@/app/components/ad-slot";
import PublicHeader from "@/app/components/public-header";
import SiteFooter from "@/app/components/site-footer";
import { subscriptionPlans } from "@/db/schema";
import { getProductCheckoutAccess } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { publishedIssues } from "@/lib/issue-queries";
import { productCheckoutMessage } from "@/lib/payment-rules";

export const dynamic = "force-dynamic";

export default async function SubscribePage() {
  const [plans, checkout, previews] = await Promise.all([
    getDatabase().select().from(subscriptionPlans).where(eq(subscriptionPlans.active,true)).orderBy(asc(subscriptionPlans.durationMonths)),
    getProductCheckoutAccess("plan"),
    publishedIssues(1),
  ]);
  const canBuy = checkout === "ready" || checkout === "sign-in";
  const number = new Intl.NumberFormat("bn-IN");
  const amount = new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" });
  return <><PublicHeader/><main className="shell section">
    <Link className="text-link" href="/">← হোমে ফিরুন</Link>
    <div className="page-intro">
      <h1 className="section-title">সাবস্ক্রিপশন</h1>
      {canBuy
        ? <p>সদস্যপদ সক্রিয় থাকলে প্রকাশিত প্রিমিয়াম সংখ্যা পড়ুন। মেয়াদ শেষে স্বয়ংক্রিয়ভাবে নবায়ন হয় না।</p>
        : <p>{checkout === "closed" ? "সাবস্ক্রিপশন কেনা এখনো চালু হয়নি।" : productCheckoutMessage[checkout]}</p>}
    </div>
    <div className="cards">{plans.map(plan=><article className="feature-card" key={plan.id}>
      <h2>{plan.title}</h2>
      <p>{number.format(plan.durationMonths)} মাস · {amount.format(plan.priceInPaisa / 100)}</p>
      {canBuy && <Link className="btn dark" href={`/checkout/plan/${plan.id}`}>প্ল্যান বেছে নিন</Link>}
    </article>)}</div>
    {!plans.length && <p>প্ল্যান শীঘ্রই আসছে।</p>}
    {!canBuy && <p><Link className="btn dark" href={previews.length ? "/magazines" : "/reader"}>
      {previews.length ? "সংখ্যা ও প্রিভিউ দেখুন →" : "রিডারের নমুনা দেখুন →"}
    </Link></p>}
    <AdSlot className="ad-spaced" />
  </main><SiteFooter/></>;
}
