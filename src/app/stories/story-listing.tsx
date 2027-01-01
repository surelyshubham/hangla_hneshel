import Link from "@/app/components/pending-link";
import { asc } from "drizzle-orm";
import { notFound, permanentRedirect } from "next/navigation";
import { categories } from "@/db/schema";
import { groupCategories } from "@/lib/categories";
import { getDatabase } from "@/lib/database";
import { editorialDateRange } from "@/lib/editorial-dates";
import { publishedStories } from "@/lib/content-queries";
import { splitStoryImage } from "@/lib/content-rules";
import { canUseCategoryPath, storyListPath, storyPath } from "@/lib/story-paths";
import AdSlot from "@/app/components/ad-slot";
import PublicHeader from "@/app/components/public-header";
import SiteFooter from "@/app/components/site-footer";
export type StoryListFilters = { date?: string; month?: string };

export default async function StoryListing({ category, date, month, legacy = false }: StoryListFilters & {
  category?: string;
  legacy?: boolean;
}) {
  const range = editorialDateRange(date, month);
  const [stories, categoryList] = await Promise.all([publishedStories(range), getDatabase().select().from(categories).orderBy(asc(categories.name))]);
  const groups = groupCategories(categoryList);
  const selected = categoryList.find(item => item.slug === category);
  if (category && !selected) notFound();
  if (legacy && selected && canUseCategoryPath(selected.slug)) permanentRedirect(storyListPath(selected.slug, range));
  const selectedParent = groups.find(group => group.category.id === (selected?.parentId ?? selected?.id));
  const categoryById = new Map(categoryList.map(item => [item.id, item]));
  const visible = category ? stories.filter(story => {
    const item = story.categoryId ? categoryById.get(story.categoryId) : undefined;
    return selected && item && (item.id === selected.id || item.parentId === selected.id);
  }) : stories;
  function storiesHref(slug?: string, keepDates = true) {
    return storyListPath(slug, keepDates ? range : undefined);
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
        <form action={selected && canUseCategoryPath(selected.slug) ? storyListPath(selected.slug) : "/stories"}
          className="report-filters" aria-label="প্রকাশের তারিখ অনুযায়ী লেখা">
          {selected && !canUseCategoryPath(selected.slug) && <input type="hidden" name="category" value={selected.slug} />}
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
                  <Link className="text-link" href={storyPath(story.slug, storyCategory?.slug)}>সম্পূর্ণ লেখা পড়ুন →</Link>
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
