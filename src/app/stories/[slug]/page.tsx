import Link from "@/app/components/pending-link";
import { notFound } from "next/navigation";
import { publishedStory } from "@/lib/content-queries";
import AdSlot from "@/app/components/ad-slot";
import { cleanRichText } from "@/lib/content-rules";
import PublicHeader from "@/app/components/public-header";
import SiteFooter from "@/app/components/site-footer";
export const dynamic = "force-dynamic";
export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = await publishedStory(slug);
  if (!story) notFound();
  return <><PublicHeader/><main className="shell section"><Link href="/stories" className="text-link">← সব লেখা</Link><article className="article-body"><span className="eyebrow">গল্প</span><h1 className="section-title">{story.title}</h1><p className="article-excerpt">{story.excerpt}</p>{story.bodyFormat === "html" ? <div className="article-text rich-output" dangerouslySetInnerHTML={{__html: cleanRichText(story.body)}} /> : <div className="article-text">{story.body}</div>}</article><AdSlot className="ad-spaced" /></main><SiteFooter/></>;
}
