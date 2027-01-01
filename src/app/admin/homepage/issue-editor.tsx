"use client";

import { useState } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import type { HomeIssueSettings } from "@/lib/home-issues";
import { useHydrated } from "@/lib/use-hydrated";
import { saveHomeIssues } from "./issue-actions";
import SortableList from "./sortable-list";

export type IssueOption = { id: string; label: string; available: boolean };

function IssuePicker({ ids, labels, options, disabled, change }: {
  ids: string[];
  labels: Map<string, string>;
  options: IssueOption[];
  disabled: boolean;
  change: (ids: string[]) => void;
}) {
  const [choice, setChoice] = useState("");
  const available = options.filter(issue => issue.available && !ids.includes(issue.id));
  const selected = available.find(issue => issue.id === choice);

  return <>
    {available.length > 0 && (
      <form className="content-form" onSubmit={event => {
        event.preventDefault();
        if (!selected) return;
        change([...ids, selected.id]);
        setChoice("");
      }}>
        <label>প্রকাশিত সংখ্যা বেছে নিন
          <select value={selected?.id ?? ""} onChange={event => setChoice(event.target.value)} disabled={disabled}>
            <option value="">সংখ্যা বেছে নিন</option>
            {available.map(issue => <option value={issue.id} key={issue.id}>{issue.label}</option>)}
          </select>
        </label>
        <button className="btn light" disabled={disabled || !selected}>সংখ্যা যোগ করুন</button>
      </form>
    )}
    {ids.length
      ? <SortableList ids={ids} labels={labels} disabled={disabled} change={change} />
      : <p className="muted">এখনো কোনো সংখ্যা বেছে নেওয়া হয়নি।</p>}
  </>;
}

export default function HomeIssueEditor({ settings, options, automaticIds }: {
  settings: HomeIssueSettings;
  options: IssueOption[];
  automaticIds: string[];
}) {
  const [layout, setLayout] = useState(settings);
  const [baseline, setBaseline] = useState(settings);
  const [result, setResult] = useState<{ message: string; success?: boolean }>({ message: "" });
  const [pending, setPending] = useState(false);
  const hydrated = useHydrated();
  const disabled = !hydrated || pending;
  const dirty = JSON.stringify(layout) !== JSON.stringify(baseline);
  const labels = new Map(options.map(issue => [issue.id, issue.available ? issue.label : `${issue.label} (অপ্রকাশিত)`]));

  function update(changes: Partial<HomeIssueSettings>) {
    setLayout(current => ({ ...current, ...changes }));
    setResult({ message: "" });
  }

  async function save() {
    if (disabled || !dirty) return;
    setPending(true);
    setResult({ message: "" });
    try {
      const saved = await saveHomeIssues(layout, baseline);
      setResult(saved);
      if (saved.success) setBaseline(layout);
    } catch {
      setResult({ message: "ম্যাগাজিনের তালিকা সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" });
    } finally {
      setPending(false);
    }
  }

  return <div className="home-issue-editor">
    <div className="panel-head editorial-heading">
      <h2>হোমপেজের ম্যাগাজিন সাজান</h2>
      <button type="button" className="btn dark" disabled={disabled || !dirty} onClick={save}>
        <PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">ম্যাগাজিনের বিন্যাস সংরক্ষণ করুন</PendingLabel>
      </button>
    </div>
    {result.message && <p role="status" className={result.success ? "form-success" : "form-error"}>{result.message}</p>}
    {dirty && <p className="menu-unsaved">ম্যাগাজিনের বিন্যাস এখনো সংরক্ষিত হয়নি।</p>}
    <div className="menu-builder-layout home-editorial-layout">
      <section className="panel" aria-labelledby="newest-issues-editor">
        <h2 id="newest-issues-editor">নতুন সংখ্যা</h2>
        <div className="content-form">
          <label>নতুন সংখ্যা দেখানোর ধরন
            <select name="newest-mode" value={layout.newestAutomatic ? "automatic" : "manual"} disabled={disabled}
              onChange={event => {
                const newestAutomatic = event.target.value === "automatic";
                update({
                  newestAutomatic,
                  newest: !newestAutomatic && !layout.newest.length ? automaticIds : layout.newest,
                });
              }}>
              <option value="automatic">প্রকাশের তারিখ অনুযায়ী নতুন চারটি</option>
              <option value="manual">নিজের পছন্দের সংখ্যা ও ক্রম</option>
            </select>
          </label>
        </div>
        {layout.newestAutomatic
          ? <ol className="home-issue-automatic-list">{automaticIds.map(id => <li key={id}>{labels.get(id)}</li>)}</ol>
          : <IssuePicker ids={layout.newest} labels={labels} options={options} disabled={disabled} change={newest => update({ newest })} />}
      </section>
      <section className="panel" aria-labelledby="bestseller-issues-editor">
        <h2 id="bestseller-issues-editor">বেস্টসেলার ম্যাগাজিন</h2>
        <p className="muted">সংখ্যা যোগ করে ধরে টানুন। প্রথম সংখ্যা বেছে নিলে বিভাগটি হোমপেজে দেখানো হবে।</p>
        <IssuePicker ids={layout.bestsellers} labels={labels} options={options} disabled={disabled}
          change={bestsellers => update({ bestsellers })} />
      </section>
    </div>
  </div>;
}
