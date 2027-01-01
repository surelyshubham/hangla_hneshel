import { permanentRedirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { publishedStory } from "@/lib/content-queries";
import { storyPath, validSlug } from "@/lib/story-paths";

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = validSlug(slug) ? await publishedStory(slug) : undefined;
  if (!story) return new Response(null, { status: 404 });

  permanentRedirect(storyPath(slug, story.category?.slug) + request.nextUrl.search);
}
