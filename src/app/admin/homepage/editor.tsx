"use client";

import { useState } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import { groupCategories, type Category } from "@/lib/categories";
import type { HomeEditorialSettings } from "@/lib/home-editorial";
import { useHydrated } from "@/lib/use-hydrated";
import { saveHomeEditorial } from "./actions";
import SortableList from "./sortable-list";

type Story = { id: string; title: string; status: string };

export default function HomeEditorialEditor({ settings, categories, posts }: {
  settings: HomeEditorialSettings; categories: Category[]; posts: Story[];
}) {
  const [layout, setLayout] = useState(settings);
  const [baseline, setBaseline] = useState(settings);
  const [sectionChoice, setSectionChoice] = useState("");
  const [storyChoice, setStoryChoice] = useState("");
  const [result, setResult] = useState<{ message: string; success?: boolean }>({ message: "" });
  const [pending, setPending] = useState(false);
  const ready = useHydrated();
  const disabled = !ready || pending;
  const dirty = JSON.stringify(layout) !== JSON.stringify(baseline);
  const sectionLabels = new Map<string, string>([["featured", "নির্বাচিত লেখা"], ["latest", "সাম্প্রতিক লেখা"]]);
  categories.forEach(category => sectionLabels.set(category.id, category.name));
  const storyLabels = new Map(posts.map(story => [story.id, story.status === "published" ? story.title : `${story.title} (অপ্রকাশিত)`]));
  const availableStories = posts.filter(story => story.status === "published" && !layout.featured.includes(story.id));
  const groups = groupCategories(categories);

  function update(key: keyof HomeEditorialSettings, ids: string[]) {
    setLayout(current => ({ ...current, [key]: ids }));
    setResult({ message: "" });
  }

  async function save() {
    if (disabled || !dirty) return;
    setPending(true);
    setResult({ message: "" });
    try {
      const next = await saveHomeEditorial(layout, baseline);
      setResult(next);
      if (next.success) setBaseline(layout);
    } catch {
      setResult({ message: "সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="panel-head editorial-heading">
        <h2>হোমপেজের লেখা সাজান</h2>
        <button type="button" className="btn dark" disabled={disabled || !dirty} onClick={save}>
          <PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">হোমপেজ সংরক্ষণ করুন</PendingLabel>
        </button>
      </div>
      {result.message && <p role="status" className={result.success ? "form-success" : "form-error"}>{result.message}</p>}
      {dirty && <p className="muted">বিন্যাস এখনো সংরক্ষিত হয়নি।</p>}
      <div className="menu-builder-layout home-editorial-layout">
        <section className="panel">
          <h2>হোমপেজের বিভাগ</h2>
          <p className="muted">বিভাগ বা উপবিভাগ যোগ করে তালিকায় ধরে টানুন।</p>
          <form className="content-form" onSubmit={event => {
            event.preventDefault();
            if (!sectionChoice || layout.sections.includes(sectionChoice)) return;
            update("sections", [...layout.sections, sectionChoice]);
            setSectionChoice("");
          }}>
            <label>হোমপেজে যোগ করুন
              <select value={sectionChoice} onChange={event => setSectionChoice(event.target.value)} disabled={disabled}>
                <option value="">বিভাগ বেছে নিন</option>
                {!layout.sections.includes("featured") && <option value="featured">নির্বাচিত লেখা</option>}
                {!layout.sections.includes("latest") && <option value="latest">সাম্প্রতিক লেখা</option>}
                {groups.map(({ category, children }) => children.length ? (
                  <optgroup key={category.id} label={category.name}>
                    {!layout.sections.includes(category.id) && <option value={category.id}>{category.name}</option>}
                    {children.filter(child => !layout.sections.includes(child.id)).map(child => (
                      <option value={child.id} key={child.id}>{child.name}</option>
                    ))}
                  </optgroup>
                ) : !layout.sections.includes(category.id) && <option value={category.id} key={category.id}>{category.name}</option>)}
              </select>
            </label>
            <button className="btn light" disabled={disabled || !sectionChoice}>বিভাগ যোগ করুন</button>
          </form>
          {layout.sections.length ? <SortableList ids={layout.sections} labels={sectionLabels} disabled={disabled}
            change={ids => update("sections", ids)} /> : <p className="muted">হোমপেজে কোনো লেখার বিভাগ সাজানো হয়নি।</p>}
        </section>
        <section className="panel">
          <h2>নির্বাচিত লেখা</h2>
          {availableStories.length > 0 && (
            <form className="content-form" onSubmit={event => {
              event.preventDefault();
              if (!storyChoice || layout.featured.includes(storyChoice)) return;
              update("featured", [...layout.featured, storyChoice]);
              setStoryChoice("");
            }}>
              <label>প্রকাশিত লেখা বেছে নিন
                <select value={storyChoice} onChange={event => setStoryChoice(event.target.value)} disabled={disabled}>
                  <option value="">লেখা নির্বাচন করুন</option>
                  {availableStories.map(story => <option value={story.id} key={story.id}>{story.title}</option>)}
                </select>
              </label>
              <button className="btn light" disabled={disabled || !storyChoice}>নির্বাচিত লেখায় যোগ করুন</button>
            </form>
          )}
          {!layout.sections.includes("featured") && <p className="muted">হোমপেজে দেখাতে নির্বাচিত লেখার বিভাগটি যোগ করুন।</p>}
          {layout.featured.length ? <SortableList ids={layout.featured} labels={storyLabels} disabled={disabled}
            change={ids => update("featured", ids)} /> : <p className="muted">এখনো কোনো লেখা নির্বাচন করা হয়নি।</p>}
        </section>
      </div>
    </>
  );
}
