import "server-only";
import { and, desc, eq, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import { blogPosts, categories, users } from "@/db/schema";
import { getDatabase } from "@/lib/database";

export const postStatusLabels = {
  all: "সব লেখা",
  published: "প্রকাশিত",
  scheduled: "সময় নির্ধারিত",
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
  if (status === "scheduled") return isNotNull(blogPosts.scheduledPublishAt);
  if (status === "planned") return and(eq(blogPosts.status, "draft"), isNull(blogPosts.scheduledPublishAt), isNotNull(blogPosts.plannedPublishOn));
  if (status === "draft") return and(eq(blogPosts.status, "draft"), isNull(blogPosts.scheduledPublishAt), isNull(blogPosts.plannedPublishOn));
  return eq(blogPosts.status, status);
}

export function postDateFilter(range: { start: Date; end: Date } | undefined) {
  if (!range) return undefined;
  const date = sql`coalesce(
    case when ${blogPosts.status} = 'published' then ${blogPosts.publishedAt} end,
    ${blogPosts.scheduledPublishAt},
    case when ${blogPosts.status} = 'draft' then ${blogPosts.plannedPublishOn}::timestamp at time zone 'Asia/Kolkata' end,
    ${blogPosts.updatedAt}
  )`;
  return sql`${date} >= ${range.start.toISOString()}::timestamptz and ${date} < ${range.end.toISOString()}::timestamptz`;
}

export async function adminPostTotals(scope?: SQL) {
  const [totals] = await getDatabase().select({
    published: sql<number>`count(*) filter (where ${postStateFilter("published")})`.mapWith(Number),
    scheduled: sql<number>`count(*) filter (where ${postStateFilter("scheduled")})`.mapWith(Number),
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
    scheduledAt: blogPosts.scheduledPublishAt,
    publishedAt: blogPosts.publishedAt,
    updatedAt: blogPosts.updatedAt,
    category: categories.name,
    categorySlug: categories.slug,
    authorName: users.displayName,
  }).from(blogPosts).leftJoin(categories, eq(categories.id, blogPosts.categoryId))
    .innerJoin(users, eq(users.id, blogPosts.authorId)).where(where)
    .orderBy(desc(blogPosts.updatedAt), desc(blogPosts.id)).limit(limit).offset(offset);
}

export type AdminPost = Awaited<ReturnType<typeof listAdminPosts>>[number];
