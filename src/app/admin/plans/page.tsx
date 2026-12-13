import { asc } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { subscriptionPlans } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { subscriptionFormatLabel } from "@/lib/subscription-rules";
import { PlanForm } from "./plan-form";

export const dynamic = "force-dynamic";

export default async function Plans() {
  await requireRole(["administrator"]);
  const plans = await getDatabase().select().from(subscriptionPlans).orderBy(asc(subscriptionPlans.format), asc(subscriptionPlans.durationMonths));
  const number = new Intl.NumberFormat("bn-IN");
  const amount = new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" });
  return <>
    <div className="panel-head"><h2>সাবস্ক্রিপশন প্ল্যান</h2><Link className="text-link" href="/admin/print-subscriptions">ছাপা কপির অর্ডার →</Link></div>
    <div className="panel table-scroll">
      <table className="table" aria-label="সাবস্ক্রিপশন প্ল্যান">
        <thead><tr><th scope="col">প্ল্যান</th><th scope="col">সংস্করণ</th><th scope="col">মেয়াদ</th><th scope="col">জিএসটি সহ মূল্য</th><th scope="col">অবস্থা</th><th scope="col">পদক্ষেপ</th></tr></thead>
        <tbody>{plans.map(plan => <tr key={plan.id}>
          <th scope="row">{plan.title}</th><td>{subscriptionFormatLabel(plan.format)}</td><td>{number.format(plan.durationMonths)} মাস</td>
          <td>{plan.priceInPaisa ? <>{amount.format(plan.priceInPaisa / 100)}{plan.format === "print" && <small className="table-detail">ডাক খরচসহ</small>}</> : "মূল্য নির্ধারণ বাকি"}</td>
          <td>{plan.active ? "প্রকাশিত" : "খসড়া"}</td>
          <td><details><summary className="text-link">সম্পাদনা করুন</summary><PlanForm key={`${plan.id}:${plan.format}:${plan.durationMonths}:${plan.priceInPaisa}:${plan.active}`} plan={plan} /></details></td>
        </tr>)}</tbody>
      </table>
      {!plans.length && <p>এখনো কোনো প্ল্যান নেই।</p>}
    </div>
    <details className="panel"><summary>নতুন প্ল্যান যোগ করুন</summary><PlanForm /></details>
  </>;
}
