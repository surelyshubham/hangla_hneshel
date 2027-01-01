import { asc, desc, eq, inArray, or } from "drizzle-orm";
import { blogPosts, categories, issues, magazines } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { getHomeEditorialSettings } from "@/lib/home-editorial";
import { automaticHomeIssueCount, getHomeIssueSettings } from "@/lib/home-issues";
import { publishedIssues } from "@/lib/issue-queries";
import HomeEditorialEditor from "./editor";
import HomeIssueEditor from "./issue-editor";

export const dynamic = "force-dynamic";

export default async function HomepageAdmin() {
  await requireRole(["administrator"]);
  const db = getDatabase();
  const [settings, categoryList, issueSettings, catalogue] = await Promise.all([
    getHomeEditorialSettings(db),
    db.select().from(categories).orderBy(asc(categories.name)),
    getHomeIssueSettings(db),
    publishedIssues(),
  ]);
  const available = new Set(catalogue.map(issue => issue.id));
  const unavailableIds = [...new Set([...issueSettings.newest, ...issueSettings.bestsellers])].filter(id => !available.has(id));
  const [posts, unavailable] = await Promise.all([
    db.select({ id: blogPosts.id, title: blogPosts.title, status: blogPosts.status }).from(blogPosts)
      .where(or(eq(blogPosts.status, "published"), settings.featured.length ? inArray(blogPosts.id, settings.featured) : undefined))
      .orderBy(desc(blogPosts.publishedAt), asc(blogPosts.title)),
    unavailableIds.length
      ? db.select({ id: issues.id, title: issues.title, issueNumber: issues.issueNumber, magazineTitle: magazines.title })
        .from(issues).innerJoin(magazines, eq(issues.magazineId, magazines.id)).where(inArray(issues.id, unavailableIds))
      : [],
  ]);
  const number = new Intl.NumberFormat("bn-BD");
  const issueOptions = [...catalogue, ...unavailable].map(issue => ({
    id: issue.id,
    label: `${issue.magazineTitle} · সংখ্যা ${number.format(issue.issueNumber)} · ${issue.title}`,
    available: available.has(issue.id),
  }));

  return <>
    <HomeIssueEditor settings={issueSettings} options={issueOptions}
      automaticIds={catalogue.slice(0, automaticHomeIssueCount).map(issue => issue.id)} />
    <HomeEditorialEditor settings={settings} categories={categoryList} posts={posts} />
  </>;
}
