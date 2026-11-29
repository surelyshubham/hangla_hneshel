import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { blogPosts, magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";

export function publishedMagazines() { return getDatabase().select().from(magazines).where(eq(magazines.status, "published")).orderBy(desc(magazines.createdAt)); }
export function publishedStories() { return getDatabase().select().from(blogPosts).where(eq(blogPosts.status, "published")).orderBy(desc(blogPosts.publishedAt)); }
export async function publishedStory(slug: string) { const [post] = await getDatabase().select().from(blogPosts).where(and(eq(blogPosts.status, "published"), eq(blogPosts.slug, slug))).limit(1); return post; }
