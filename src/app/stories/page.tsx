import Link from "@/app/components/pending-link";
import { asc } from "drizzle-orm";
import { categories } from "@/db/schema";
import { groupCategories } from "@/lib/categories";
import { getDatabase } from "@/lib/database";
import { publishedStories } from "@/lib/content-queries";
import AdSlot from "@/app/components/ad-slot";
import PublicHeader from "@/app/components/public-header";
import SiteFooter from "@/app/components/site-footer";
export const dynamic = "force-dynamic";
export default async function StoriesPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const [stories, categoryList] = await Promise.all([publishedStories(), getDatabase().select().from(categories).orderBy(asc(categories.name))]);
  const groups = groupCategories(categoryList);
  const selected = categoryList.find(item => item.slug === category);
  const selectedParent = groups.find(group => group.category.id === (selected?.parentId ?? selected?.id));
  const categoryById = new Map(categoryList.map(item => [item.id, item]));
  const visible = category ? stories.filter(story => {
    const item = story.categoryId ? categoryById.get(story.categoryId) : undefined;
    return selected && item && (item.id === selected.id || item.parentId === selected.id);
  }) : stories;
  return (
    <>
      <PublicHeader />
      <main className="shell section">
        <div className="page-intro">
          <span className="eyebrow">রান্নাঘরের বাইরেও</span>
          <h1 className="section-title">গল্প, স্বাদ আর স্মৃতি</h1>
          <p>বাংলার রান্না, তার মানুষ আর তাদের গল্প নিয়ে আমাদের লেখালেখি।</p>
        </div>
        <nav aria-label="লেখার বিভাগ" className="category-links">
          <Link href="/stories" aria-current={category ? undefined : "page"}>সব লেখা</Link>
          {groups.map(({ category: root }) => (
            <Link key={root.id} href={`/stories?category=${root.slug}`}
              aria-current={selectedParent?.category.id === root.id ? "page" : undefined}>{root.name}</Link>
          ))}
        </nav>
        {selectedParent && selectedParent.children.length > 0 && (
          <nav aria-label={`${selectedParent.category.name} উপবিভাগ`} className="category-links">
            <Link href={`/stories?category=${selectedParent.category.slug}`}
              aria-current={selected?.id === selectedParent.category.id ? "page" : undefined}>সব লেখা</Link>
            {selectedParent.children.map(child => (
              <Link key={child.id} href={`/stories?category=${child.slug}`}
                aria-current={selected?.id === child.id ? "page" : undefined}>{child.name}</Link>
            ))}
          </nav>
        )}
        {visible.length ? (
          <div className="story-grid">
            {visible.map(story => {
              const storyCategory = story.categoryId ? categoryById.get(story.categoryId) : undefined;
              return <article className="story-tile" key={story.id}>
                <div className="story-art" aria-hidden="true">✿</div>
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
          <div className="empty-state"><h2>নতুন গল্প শীঘ্রই আসছে</h2><p>প্রকাশিত লেখাগুলো এখানে দেখা যাবে।</p></div>
        )}
        <AdSlot className="ad-spaced" />
      </main>
      <SiteFooter />
    </>
  );
}
