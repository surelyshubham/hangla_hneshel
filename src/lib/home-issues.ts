import "server-only";
import { asc, eq } from "drizzle-orm";
import { homeIssueSections, homeIssueSelections } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { publishedIssues, publishedIssuesById } from "@/lib/issue-queries";

export const automaticHomeIssueCount = 4;

export type HomeIssueSettings = {
  newestAutomatic: boolean;
  newest: string[];
  bestsellers: string[];
};

export async function getHomeIssueSettings(db: Pick<ReturnType<typeof getDatabase>, "select"> = getDatabase()): Promise<HomeIssueSettings> {
  const rows = await db.select({
    kind: homeIssueSections.kind,
    automatic: homeIssueSections.automatic,
    issueId: homeIssueSelections.issueId,
  }).from(homeIssueSections).leftJoin(homeIssueSelections, eq(homeIssueSelections.section, homeIssueSections.kind))
    .orderBy(asc(homeIssueSelections.position));
  const settings: HomeIssueSettings = { newestAutomatic: true, newest: [], bestsellers: [] };
  for (const row of rows) {
    if (row.kind === "newest") settings.newestAutomatic = row.automatic;
    if (row.issueId) settings[row.kind].push(row.issueId);
  }
  return settings;
}

export async function homepageIssues() {
  const settings = await getHomeIssueSettings();
  const manualNewest = settings.newestAutomatic ? [] : settings.newest;
  const chosen = [...new Set([...manualNewest, ...settings.bestsellers])];
  const [latest, selected] = await Promise.all([
    settings.newestAutomatic ? publishedIssues(automaticHomeIssueCount) : [],
    publishedIssuesById(chosen),
  ]);
  const selectedById = new Map(selected.map(issue => [issue.id, issue]));
  const inOrder = (ids: string[]) => ids.flatMap(id => {
    const issue = selectedById.get(id);
    return issue ? [issue] : [];
  });
  return {
    newest: settings.newestAutomatic ? latest : inOrder(manualNewest),
    bestsellers: inOrder(settings.bestsellers),
  };
}
