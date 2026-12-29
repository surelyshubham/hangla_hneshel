import "server-only";
import { and, desc, eq, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import { blogPosts, categories, users } from "@/db/schema";
import { getDatabase } from "@/lib/database";

export const postStatusLabels = {
  all: "সব লেখা",
  published: "প্রকাশিত",
  planned: "পরিকল্পিত",
  draft: "খসড়া",
  archived: "আর্কাইভ",
};
export type PostFilter = keyof typeof postStatusLabels;
export type PostState = Exclude<PostFilter, "all">;
type Staff = Pick<typeof users.$inferSelect, "id" | "role">;

export function postScope(user: Staff) {
  return user.role === "editor" ? eq(blogPosts.authorId, user.id) : undefined;
}

export function postStateFilter(status: PostFilter) {
  if (status === "all") return undefined;
  if (status === "planned") return and(eq(blogPosts.status, "draft"), isNotNull(blogPosts.plannedPublishOn));
  if (status === "draft") return and(eq(blogPosts.status, "draft"), isNull(blogPosts.plannedPublishOn));
  return eq(blogPosts.status, status);
}

export async function adminPostTotals(scope?: SQL) {
  const [totals] = await getDatabase().select({
    published: sql<number>`count(*) filter (where ${postStateFilter("published")})`.mapWith(Number),
    planned: sql<number>`count(*) filter (where ${postStateFilter("planned")})`.mapWith(Number),
    draft: sql<number>`count(*) filter (where ${postStateFilter("draft")})`.mapWith(Number),
    archived: sql<number>`count(*) filter (where ${postStateFilter("archived")})`.mapWith(Number),
  }).from(blogPosts).where(scope);
  return totals;
}

export function listAdminPosts(where: SQL | undefined, limit: number, offset = 0) {
  return getDatabase().select({
    id: blogPosts.id,
    title: blogPosts.title,
    slug: blogPosts.slug,
    status: blogPosts.status,
    plannedOn: blogPosts.plannedPublishOn,
    publishedAt: blogPosts.publishedAt,
    updatedAt: blogPosts.updatedAt,
    category: categories.name,
    authorName: users.displayName,
  }).from(blogPosts).leftJoin(categories, eq(categories.id, blogPosts.categoryId))
    .innerJoin(users, eq(users.id, blogPosts.authorId)).where(where)
    .orderBy(desc(blogPosts.updatedAt), desc(blogPosts.id)).limit(limit).offset(offset);
}

export type AdminPost = Awaited<ReturnType<typeof listAdminPosts>>[number];
