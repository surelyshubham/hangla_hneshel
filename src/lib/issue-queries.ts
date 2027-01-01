import "server-only";
import { and,desc,eq,gt,inArray,sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { issues,magazines,issueCovers,issuePdfs } from "@/db/schema";
import { getDatabase } from "@/lib/database";
const issueFields = {
  id: issues.id, title: issues.title, magazineTitle: magazines.title, issueNumber: issues.issueNumber,
  priceInPaisa: issues.priceInPaisa, pageCount: issues.pageCount, isPremium: issues.isPremium,
  previewPageCount: issues.previewPageCount,
  publishedAt: issues.publishedAt,
  hasCover: sql<boolean>`exists (select 1 from ${issueCovers} where ${issueCovers.issueId} = ${issues.id})`,
};

type IssueDatabase = Pick<ReturnType<typeof getDatabase>, "select">;

function publishedIssueQuery(db: IssueDatabase = getDatabase()) {
  return db.select(issueFields).from(issues)
    .innerJoin(magazines, eq(issues.magazineId, magazines.id))
    .innerJoin(issuePdfs, eq(issues.id, issuePdfs.issueId));
}

const visibleIssue = and(eq(issues.status, "published"), eq(magazines.status, "published"), gt(issues.pageCount, 0));

type IssueRow = Awaited<ReturnType<typeof publishedIssueQuery>>[number];

function serializeIssue(issue: IssueRow) {
  return { ...issue, publishedAt: issue.publishedAt?.toISOString() ?? null };
}

export const publishedIssuesTag = "published-magazine-issues";

export const publishedIssues = unstable_cache(async (limit?: number) => {
  const query = publishedIssueQuery().where(visibleIssue).orderBy(desc(issues.publishedAt), desc(issues.createdAt));
  const rows = limit ? await query.limit(limit) : await query;
  return rows.map(serializeIssue);
}, [publishedIssuesTag], { revalidate: 30, tags: [publishedIssuesTag] });

export type PublishedIssue = Awaited<ReturnType<typeof publishedIssues>>[number];

export async function publishedIssuesById(ids: string[], db?: IssueDatabase) {
  if (!ids.length) return [];
  const rows = await publishedIssueQuery(db).where(and(visibleIssue, inArray(issues.id, ids)));
  return rows.map(serializeIssue);
}

export async function publishedIssue(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return undefined;
  const [item] = await publishedIssueQuery().where(and(visibleIssue, eq(issues.id, id))).limit(1);
  return item ? serializeIssue(item) : undefined;
}
