import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { blogPosts, categories } from "@/db/schema";
import { getDatabase } from "@/lib/database";

export function publishedStories() { return getDatabase().select().from(blogPosts).where(eq(blogPosts.status, "published")).orderBy(desc(blogPosts.publishedAt)); }
export async function publishedStory(slug: string) {
  const [story] = await getDatabase().select({
    post: blogPosts,
    category: { name: categories.name, slug: categories.slug },
  }).from(blogPosts).leftJoin(categories, eq(blogPosts.categoryId, categories.id))
    .where(and(eq(blogPosts.status, "published"), eq(blogPosts.slug, slug))).limit(1);
  return story;
}
