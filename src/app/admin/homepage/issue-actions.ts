"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { homeIssueSections, homeIssueSelections } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { getHomeIssueSettings, type HomeIssueSettings } from "@/lib/home-issues";
import { publishedIssuesById } from "@/lib/issue-queries";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const sections = ["newest", "bestsellers"] as const;

function validSettings(settings: HomeIssueSettings) {
  return settings && typeof settings.newestAutomatic === "boolean" && sections.every(section => {
    const ids = settings[section];
    return Array.isArray(ids) && new Set(ids).size === ids.length &&
      ids.every(id => typeof id === "string" && uuid.test(id));
  });
}

export async function saveHomeIssues(settings: HomeIssueSettings, previous: HomeIssueSettings) {
  await requireRole(["administrator"]);
  if (!validSettings(settings) || !validSettings(previous)) return { message: "সংখ্যার তালিকা যাচাই করুন।" };
  try {
    const error = await getDatabase().transaction(async tx => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('hangla:homepage-issues'))`);
      const current = await getHomeIssueSettings(tx);
      if (previous.newestAutomatic !== current.newestAutomatic ||
        sections.some(section => JSON.stringify(previous[section]) !== JSON.stringify(current[section]))) {
        return "হোমপেজের ম্যাগাজিনের তালিকা বদলেছে। পৃষ্ঠাটি আবার খুলুন।";
      }

      const additions = [...new Set(sections.flatMap(section =>
        settings[section].filter(id => !current[section].includes(id))))];
      const eligible = await publishedIssuesById(additions, tx);
      if (eligible.length !== additions.length) return "শুধু প্রকাশিত PDF সংখ্যা যোগ করা যাবে।";

      await tx.update(homeIssueSections).set({ automatic: settings.newestAutomatic })
        .where(eq(homeIssueSections.kind, "newest"));
      await tx.delete(homeIssueSelections);
      const positions = sections.flatMap(section => settings[section].map((issueId, position) => ({ section, issueId, position })));
      if (positions.length) await tx.insert(homeIssueSelections).values(positions);
      return null;
    });
    if (error) return { message: error };
    revalidatePath("/");
    return { success: true, message: "হোমপেজের ম্যাগাজিনের তালিকা সংরক্ষিত হয়েছে।" };
  } catch {
    return { message: "ম্যাগাজিনের তালিকা সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" };
  }
}
