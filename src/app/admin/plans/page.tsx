import { asc } from "drizzle-orm";
import { subscriptionPlans } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { PlanForm } from "./plan-form";
export const dynamic="force-dynamic";
export default async function Plans(){await requireRole(["administrator"]);const plans=await getDatabase().select().from(subscriptionPlans).orderBy(asc(subscriptionPlans.durationMonths));return <><h2>সাবস্ক্রিপশন প্ল্যান</h2><p>মূল্য ও মেয়াদ পরিবর্তন করুন। পেমেন্ট সংযোগ চালু না হওয়া পর্যন্ত প্ল্যান কেনা যাবে না।</p><section className="panel"><h3>নতুন প্ল্যান</h3><PlanForm/></section>{plans.map(plan=><section className="panel" key={plan.id}><h3>{plan.title}</h3><PlanForm plan={plan}/></section>)}</>;}
