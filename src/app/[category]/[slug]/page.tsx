import { notFound, permanentRedirect } from "next/navigation";
import { publishedStory } from "@/lib/content-queries";
import { canUseCategoryPath, storyPath, uncategorizedStoryPrefix, validSlug } from "@/lib/story-paths";
import StoryArticle, { articleMetadata } from "@/app/stories/article";

export const dynamic = "force-dynamic";

type Params = Promise<{ category: string; slug: string }>;

async function resolveArticle(params: Params) {
  const { category, slug } = await params;
  if ((!canUseCategoryPath(category) && category !== uncategorizedStoryPrefix) || !validSlug(slug)) notFound();
  const story = await publishedStory(slug);
  if (!story) notFound();
  const path = storyPath(slug, story.category?.slug);
  if (path !== `/${category}/${slug}`) permanentRedirect(path);
  return story;
}

export async function generateMetadata({ params }: { params: Params }) {
  return articleMetadata(await resolveArticle(params));
}

export default async function CategoryArticlePage({ params }: { params: Params }) {
  return <StoryArticle story={await resolveArticle(params)} />;
}
