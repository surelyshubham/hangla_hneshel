import Link from "@/app/components/pending-link";
import { asc } from "drizzle-orm";
import { categories } from "@/db/schema";
import { groupCategories } from "@/lib/categories";
import { getDatabase } from "@/lib/database";
import { editorialDateRange } from "@/lib/editorial-dates";
import { publishedStories } from "@/lib/content-queries";
import { splitStoryImage } from "@/lib/content-rules";
import AdSlot from "@/app/components/ad-slot";
import PublicHeader from "@/app/components/public-header";
import SiteFooter from "@/app/components/site-footer";
export const dynamic = "force-dynamic";
export default async function StoriesPage({ searchParams }: { searchParams: Promise<{ category?: string; date?: string; month?: string }> }) {
  const { category, date, month } = await searchParams;
  const range = editorialDateRange(date, month);
  const [stories, categoryList] = await Promise.all([publishedStories(range), getDatabase().select().from(categories).orderBy(asc(categories.name))]);
  const groups = groupCategories(categoryList);
  const selected = categoryList.find(item => item.slug === category);
  const selectedParent = groups.find(group => group.category.id === (selected?.parentId ?? selected?.id));
  const categoryById = new Map(categoryList.map(item => [item.id, item]));
  const visible = category ? stories.filter(story => {
    const item = story.categoryId ? categoryById.get(story.categoryId) : undefined;
    return selected && item && (item.id === selected.id || item.parentId === selected.id);
  }) : stories;
  function storiesHref(slug?: string, keepDates = true) {
    const params = new URLSearchParams();
    if (slug) params.set("category", slug);
    if (keepDates && range?.date) params.set("date", range.date);
    if (keepDates && range?.month) params.set("month", range.month);
    return params.size ? `/stories?${params}` : "/stories";
  }
  return (
    <>
      <PublicHeader />
      <main className="shell section">
        <div className="page-intro">
          <span className="eyebrow">রান্নাঘরের বাইরেও</span>
          <h1 className="section-title">{selected?.name ?? "গল্প, স্বাদ আর স্মৃতি"}</h1>
          <p>বাংলার রান্না, তার মানুষ আর তাদের গল্প নিয়ে আমাদের লেখালেখি।</p>
        </div>
        <form action="/stories" className="report-filters" aria-label="প্রকাশের তারিখ অনুযায়ী লেখা">
          {selected && <input type="hidden" name="category" value={selected.slug} />}
          <label>প্রকাশের তারিখ<input name="date" type="date" defaultValue={range?.date} /></label>
          <label>প্রকাশের মাস<input name="month" type="month" placeholder="YYYY-MM" defaultValue={range?.month} /></label>
          <button className="btn light">দেখুন</button>
          {range && <Link href={storiesHref(selected?.slug, false)} className="btn light">তারিখ সরান</Link>}
        </form>
        <nav aria-label="লেখার বিভাগ" className="category-links">
          <Link href={storiesHref()} aria-current={category ? undefined : "page"}>সব লেখা</Link>
          {groups.map(({ category: root }) => (
            <Link key={root.id} href={storiesHref(root.slug)}
              aria-current={selectedParent?.category.id === root.id ? "page" : undefined}>{root.name}</Link>
          ))}
        </nav>
        {selectedParent && selectedParent.children.length > 0 && (
          <nav aria-label={`${selectedParent.category.name} উপবিভাগ`} className="category-links">
            <Link href={storiesHref(selectedParent.category.slug)}
              aria-current={selected?.id === selectedParent.category.id ? "page" : undefined}>সব লেখা</Link>
            {selectedParent.children.map(child => (
              <Link key={child.id} href={storiesHref(child.slug)}
                aria-current={selected?.id === child.id ? "page" : undefined}>{child.name}</Link>
            ))}
          </nav>
        )}
        {visible.length ? (
          <div className="story-grid">
            {visible.map(story => {
              const storyCategory = story.categoryId ? categoryById.get(story.categoryId) : undefined;
              const image = story.bodyFormat === "html" ? splitStoryImage(story.body).image : null;
              return <article className="story-tile" key={story.id}>
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Uploaded and embedded covers use their own URLs.
                  <img className="story-tile-image" src={image.src} alt={image.alt} loading="lazy" />
                ) : <div className="story-art" aria-hidden="true">✿</div>}
                <div className="story-copy">
                  {storyCategory && <span className="eyebrow">{storyCategory.name}</span>}
                  <h2>{story.title}</h2>
                  <p>{story.excerpt}</p>
                  <Link className="text-link" href={`/stories/${story.slug}`}>সম্পূর্ণ লেখা পড়ুন →</Link>
                </div>
              </article>;
            })}
          </div>
        ) : (
          <div className="empty-state">
            {range || category
              ? <h2>এই বাছাইয়ে কোনো লেখা পাওয়া যায়নি।</h2>
              : <><h2>নতুন গল্প শীঘ্রই আসছে</h2><p>প্রকাশিত লেখাগুলো এখানে দেখা যাবে।</p></>}
          </div>
        )}
        <AdSlot className="ad-spaced" />
      </main>
      <SiteFooter />
    </>
  );
}
