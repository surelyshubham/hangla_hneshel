"use client";

import { useActionState, useState } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import { onlineTerms, subscriptionFormatLabel, type SubscriptionFormat } from "@/lib/subscription-rules";
import { savePlan } from "./actions";

type Plan = { id: string; title: string; format: SubscriptionFormat; durationMonths: number; priceInPaisa: number; active: boolean };

export function PlanForm({ plan }: { plan?: Plan }) {
  const [state, action, pending] = useActionState(savePlan, { message: "" });
  const [format, setFormat] = useState<SubscriptionFormat>(plan?.format ?? "online");
  const [months, setMonths] = useState(plan?.durationMonths ?? 12);
  const terms = format === "print" ? [12] : onlineTerms;
  return <form action={action} className="content-form" aria-label={plan ? `${plan.title} সম্পাদনা` : "নতুন প্ল্যান"}>
    {plan && <input type="hidden" name="id" value={plan.id} />}
    <label>প্ল্যানের নাম<input name="title" defaultValue={plan?.title} required maxLength={120} /></label>
    <label>সংস্করণ<select name="format" value={format} onChange={event => {
      const selected = event.target.value as SubscriptionFormat;
      setFormat(selected);
      if (selected === "print") setMonths(12);
    }}>
      <option value="online">{subscriptionFormatLabel("online")}</option>
      <option value="print">{subscriptionFormatLabel("print")}</option>
    </select></label>
    <label>মেয়াদ (মাস)<select name="months" value={months} onChange={event => setMonths(Number(event.target.value))}>
      {terms.map(term => <option key={term} value={term}>{new Intl.NumberFormat("bn-IN").format(term)}</option>)}
    </select></label>
    <label>মোট মূল্য (₹)<input name="price" type="number" min="0" max="9999999" step="0.01"
      defaultValue={plan?.priceInPaisa ? (plan.priceInPaisa / 100).toFixed(2) : ""} /></label>
    <small>জিএসটি{format === "print" ? " ও ডাক খরচ" : ""} সহ মোট মূল্য লিখুন। খসড়ায় মূল্য পরে যোগ করা যাবে।</small>
    <label className="form-check"><input type="checkbox" name="active" defaultChecked={plan?.active} /> প্ল্যান প্রকাশ করুন</label>
    <button className="btn dark" disabled={pending}><PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">প্ল্যান সংরক্ষণ</PendingLabel></button>
    {state.message && <p role="status">{state.message}</p>}
  </form>;
}
