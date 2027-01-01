import "server-only";
import { and, desc, eq, gte, lt } from "drizzle-orm";
import { cache } from "react";
import { blogPosts, categories } from "@/db/schema";
import { getDatabase } from "@/lib/database";

export function publishedStories(range?: { start: Date; end: Date }) {
  return getDatabase().select().from(blogPosts).where(and(
    eq(blogPosts.status, "published"),
    range ? gte(blogPosts.publishedAt, range.start) : undefined,
    range ? lt(blogPosts.publishedAt, range.end) : undefined,
  )).orderBy(desc(blogPosts.publishedAt));
}
export const publishedStory = cache(async (slug: string) => {
  const [story] = await getDatabase().select({
    post: blogPosts,
    category: { name: categories.name, slug: categories.slug },
  }).from(blogPosts).leftJoin(categories, eq(blogPosts.categoryId, categories.id))
    .where(and(eq(blogPosts.status, "published"), eq(blogPosts.slug, slug))).limit(1);
  return story;
});
