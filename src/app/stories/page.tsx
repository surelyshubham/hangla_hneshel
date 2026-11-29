import Link from "next/link";
import { publishedStories } from "@/lib/content-queries";
export const dynamic = "force-dynamic";
export default async function StoriesPage() {
  const stories = await publishedStories();
  return <main className="shell section"><Link className="text-link" href="/">← হোমে ফিরুন</Link><div className="page-intro"><span className="eyebrow">রান্নাঘরের বাইরেও</span><h1 className="section-title">গল্প, স্বাদ আর স্মৃতি</h1><p>বাংলার রান্না, তার মানুষ আর তাদের গল্প নিয়ে আমাদের লেখালেখি।</p></div>{stories.length ? <div className="story-grid">{stories.map(story=><article className="story-tile" key={story.id}><div className="story-art" aria-hidden="true">✿</div><div className="story-copy"><span className="eyebrow">গল্প</span><h2>{story.title}</h2><p>{story.excerpt}</p><Link className="text-link" href={`/stories/${story.slug}`}>সম্পূর্ণ লেখা পড়ুন →</Link></div></article>)}</div> : <div className="empty-state"><h2>নতুন গল্প শীঘ্রই আসছে</h2><p>প্রকাশিত লেখাগুলো এখানে দেখা যাবে।</p></div>}<aside className="ad-space" style={{marginTop:40}} aria-label="বিজ্ঞাপনের স্থান"><span>বিজ্ঞাপন</span><p>আপনার ব্র্যান্ডের জন্য সংরক্ষিত স্থান</p><small>এখানে বিজ্ঞাপন প্রদর্শিত হবে</small></aside></main>;
}
