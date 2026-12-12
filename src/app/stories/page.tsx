import Link from "@/app/components/pending-link";
import { asc } from "drizzle-orm";
import { categories } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { publishedStories } from "@/lib/content-queries";
import AdSlot from "@/app/components/ad-slot";
import PublicHeader from "@/app/components/public-header";
import SiteFooter from "@/app/components/site-footer";
export const dynamic = "force-dynamic";
export default async function StoriesPage({searchParams}:{searchParams:Promise<{category?:string}>}) {
  const {category}=await searchParams;
  const [stories, categoryList] = await Promise.all([publishedStories(), getDatabase().select().from(categories).orderBy(asc(categories.name))]);
  const selected=categoryList.find(c=>c.slug===category);
  const visible=category ? stories.filter(story=>story.categoryId===selected?.id) : stories;
  return <><PublicHeader/><main className="shell section"><div className="page-intro"><span className="eyebrow">রান্নাঘরের বাইরেও</span><h1 className="section-title">গল্প, স্বাদ আর স্মৃতি</h1><p>বাংলার রান্না, তার মানুষ আর তাদের গল্প নিয়ে আমাদের লেখালেখি।</p></div><nav aria-label="লেখার বিভাগ" className="category-links"><Link href="/stories">সব লেখা</Link>{categoryList.map(c=><Link key={c.id} href={`/stories?category=${c.slug}`} aria-current={selected?.id===c.id ? "page" : undefined}>{c.name}</Link>)}</nav>{visible.length ? <div className="story-grid">{visible.map(story=><article className="story-tile" key={story.id}><div className="story-art" aria-hidden="true">✿</div><div className="story-copy"><span className="eyebrow">{categoryList.find(c=>c.id===story.categoryId)?.name ?? "গল্প"}</span><h2>{story.title}</h2><p>{story.excerpt}</p><Link className="text-link" href={`/stories/${story.slug}`}>সম্পূর্ণ লেখা পড়ুন →</Link></div></article>)}</div> : <div className="empty-state"><h2>নতুন গল্প শীঘ্রই আসছে</h2><p>প্রকাশিত লেখাগুলো এখানে দেখা যাবে।</p></div>}<AdSlot className="ad-spaced" /></main><SiteFooter/></>;
}
