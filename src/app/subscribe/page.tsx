import Link from "@/app/components/pending-link";
import AdSlot from "@/app/components/ad-slot";
import PublicHeader from "@/app/components/public-header";
import SiteFooter from "@/app/components/site-footer";
import { subscriptionPlans } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { asc,eq } from "drizzle-orm";
import { cashfreeConfigured } from "@/lib/cashfree";

export const dynamic = "force-dynamic";
export default async function SubscribePage() {
  const plans=await getDatabase().select().from(subscriptionPlans).where(eq(subscriptionPlans.active,true)).orderBy(asc(subscriptionPlans.durationMonths));
  return <><PublicHeader/><main className="shell section"><Link className="text-link" href="/">← হোমে ফিরুন</Link><span className="eyebrow" style={{display:"block",marginTop:32}}>সদস্য হোন</span><h1 className="section-title">আপনার পড়ার পরের অধ্যায়</h1><p className="muted">সদস্যপদ সক্রিয় থাকলে প্রকাশিত প্রিমিয়াম সংখ্যা পড়ুন। মেয়াদ শেষে স্বয়ংক্রিয়ভাবে নবায়ন হয় না।</p><div className="cards">{plans.map(plan=><article className="feature-card" key={plan.id}><h2>{plan.title}</h2><p>{new Intl.NumberFormat("bn-IN").format(plan.durationMonths)} মাস · {new Intl.NumberFormat("bn-IN",{style:"currency",currency:"INR"}).format(plan.priceInPaisa/100)}</p>{cashfreeConfigured()?<Link className="btn dark" href={`/checkout/plan/${plan.id}`}>প্ল্যান বেছে নিন</Link>:<span>ক্রয় শীঘ্রই চালু হবে</span>}</article>)}</div>{!plans.length&&<p>প্ল্যান শীঘ্রই আসছে।</p>}{!cashfreeConfigured() && <p><Link className="btn dark" href="/magazines">ফ্রি প্রিভিউ পড়ুন →</Link></p>}<AdSlot className="ad-spaced" /></main><SiteFooter/></>;
}
