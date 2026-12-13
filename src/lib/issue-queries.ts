import "server-only";
import { and,desc,eq,gt,sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { issues,magazines,issueCovers,issuePdfs } from "@/db/schema";
import { getDatabase } from "@/lib/database";
const issueFields = {
  id: issues.id, title: issues.title, magazineTitle: magazines.title, issueNumber: issues.issueNumber,
  priceInPaisa: issues.priceInPaisa, pageCount: issues.pageCount, isPremium: issues.isPremium,
  previewPageCount: issues.previewPageCount,
  hasCover: sql<boolean>`exists (select 1 from ${issueCovers} where ${issueCovers.issueId} = ${issues.id})`,
};

function publishedIssueQuery() {
  return getDatabase().select(issueFields).from(issues)
    .innerJoin(magazines, eq(issues.magazineId, magazines.id))
    .innerJoin(issuePdfs, eq(issues.id, issuePdfs.issueId));
}

const visibleIssue = and(eq(issues.status, "published"), eq(magazines.status, "published"), gt(issues.pageCount, 0));

export const publishedIssuesTag = "published-magazine-issues";

export const publishedIssues = unstable_cache(async (limit?: number) => {
  const query = publishedIssueQuery().where(visibleIssue).orderBy(desc(issues.publishedAt), desc(issues.createdAt));
  return limit ? await query.limit(limit) : await query;
}, [publishedIssuesTag], { revalidate: 30, tags: [publishedIssuesTag] });

export async function publishedIssue(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return undefined;
  const [item] = await publishedIssueQuery().where(and(visibleIssue, eq(issues.id, id))).limit(1);
  return item;
}
