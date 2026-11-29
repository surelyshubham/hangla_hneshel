import Link from "next/link";
import { notFound } from "next/navigation";
import { publishedStory } from "@/lib/content-queries";
import AdSlot from "@/app/components/ad-slot";
export const dynamic = "force-dynamic";
export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = await publishedStory(slug);
  if (!story) notFound();
  return <main className="shell section"><Link href="/stories" className="text-link">← সব লেখা</Link><article className="article-body"><span className="eyebrow">গল্প</span><h1 className="section-title">{story.title}</h1><p className="article-excerpt">{story.excerpt}</p><div className="article-text">{story.body}</div></article><AdSlot className="ad-spaced" /></main>;
}
