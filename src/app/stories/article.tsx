import type { Metadata } from "next";
import Link from "@/app/components/pending-link";
import type { publishedStory } from "@/lib/content-queries";
import AdSlot from "@/app/components/ad-slot";
import { splitStoryImage } from "@/lib/content-rules";
import PublicHeader from "@/app/components/public-header";
import SiteFooter from "@/app/components/site-footer";
import { storyListPath, storyPath } from "@/lib/story-paths";

type Story = NonNullable<Awaited<ReturnType<typeof publishedStory>>>;

export function articleMetadata({ post, category }: Story): Metadata {
  return {
    title: post.title,
    description: post.excerpt,
    alternates: {
      canonical: new URL(storyPath(post.slug, category?.slug), "https://www.hanglamagazine.com"),
    },
  };
}

export default function StoryArticle({ story }: { story: Story }) {
  const { post, category } = story;
  const richText = post.bodyFormat === "html" ? splitStoryImage(post.body) : null;
  return <>
    <PublicHeader />
    <main className="shell section story-page">
      <article className="article-body">
        {richText?.image && (
          // eslint-disable-next-line @next/next/no-img-element -- Uploaded and embedded images retain their own dimensions.
          <img className="article-lead-image" src={richText.image.src} alt={richText.image.alt}
            title={richText.image.title} fetchPriority="high" />
        )}
        <h1 className="section-title">{post.title}</h1>
        {category && <Link href={storyListPath(category.slug)} className="eyebrow">{category.name}</Link>}
        <p className="article-excerpt">{post.excerpt}</p>
        {richText
          ? <div className="article-text rich-output" dangerouslySetInnerHTML={{ __html: richText.html }} />
          : <div className="article-text">{post.body}</div>}
        <Link href="/stories" className="text-link story-back">← সব লেখা</Link>
      </article>
      <AdSlot className="ad-spaced" />
    </main>
    <SiteFooter />
  </>;
}
