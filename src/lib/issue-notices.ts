import "server-only";
import { and, eq, gt, isNull, lt, lte, or, sql } from "drizzle-orm";
import { authUser } from "@/db/auth-schema";
import { issuePdfs, issueReleaseNotices, issueReleases, issues, magazines, subscriptions } from "@/db/schema";
import { sendIssueReceiptEmail } from "@/lib/brevo";
import { getDatabase } from "@/lib/database";
import { activeMembership } from "@/lib/membership";

type Transaction = Parameters<Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]>[0];

export async function queueIssueRelease(tx: Transaction, issueId: string, kind: "first" | "revision") {
  const [issue] = await tx.select({ digest: sql<string>`encode(sha256(${issuePdfs.data}), 'hex')` }).from(issues)
    .innerJoin(magazines, eq(issues.magazineId, magazines.id)).innerJoin(issuePdfs, eq(issues.id, issuePdfs.issueId))
    .where(and(eq(issues.id, issueId), eq(issues.status, "published"), eq(magazines.status, "published"), gt(issues.pageCount, 0)))
    .for("update", { of: issues }).limit(1);
  if (!issue) return false;
  if (kind === "first") {
    const [previous] = await tx.select({ id: issueReleases.id }).from(issueReleases).where(eq(issueReleases.issueId, issueId)).limit(1);
    if (previous) return false;
  }
  const [release] = await tx.insert(issueReleases).values({ issueId, pdfDigest: issue.digest, kind }).onConflictDoNothing().returning({ id: issueReleases.id });
  if (!release) return false;
  const now = new Date();
  await tx.execute(sql`insert into ${issueReleaseNotices} (release_id, user_id)
    select distinct ${release.id}::uuid, ${subscriptions.userId} from ${subscriptions}
    join ${authUser} on ${authUser.id} = ${subscriptions.userId}
    where ${and(eq(authUser.emailVerified, true), lte(subscriptions.startsAt, now), gt(subscriptions.endsAt, now),
      or(isNull(subscriptions.revokedAt), gt(subscriptions.revokedAt, now)))} on conflict do nothing`);
  return true;
}

export async function dispatchIssueReleases(issueId: string) {
  if (!process.env.BREVO_API_KEY || !process.env.BREVO_SENDER_EMAIL || !process.env.BETTER_AUTH_URL) return;
  const db = getDatabase();
  const link = new URL("/login?next=%2Faccount%2Flibrary", process.env.BETTER_AUTH_URL).href;
  const sandbox = process.env.ISSUE_RELEASE_EMAIL_SANDBOX !== "false";
  const items = await db.select({ id: issueReleaseNotices.id, userId: issueReleaseNotices.userId, title: issues.title,
    kind: issueReleases.kind, email: authUser.email, verified: authUser.emailVerified,
    issueStatus: issues.status, magazineStatus: magazines.status,
  }).from(issueReleaseNotices).innerJoin(issueReleases, eq(issueReleaseNotices.releaseId, issueReleases.id))
    .innerJoin(issues, eq(issueReleases.issueId, issues.id)).innerJoin(magazines, eq(issues.magazineId, magazines.id))
    .innerJoin(authUser, eq(issueReleaseNotices.userId, authUser.id))
    .where(and(eq(issueReleases.issueId, issueId), isNull(issueReleaseNotices.acceptedAt), isNull(issueReleaseNotices.skippedAt),
      or(isNull(issueReleaseNotices.lastAttemptAt), lt(issueReleaseNotices.lastAttemptAt, new Date(Date.now() - 30_000)))))
    .limit(60);
  for (let index = 0; index < items.length; index += 12) {
    await Promise.allSettled(items.slice(index, index + 12).map(async item => {
      const now = new Date();
      const [claimed] = await db.update(issueReleaseNotices).set({ lastAttemptAt: now }).where(and(
        eq(issueReleaseNotices.id, item.id), isNull(issueReleaseNotices.acceptedAt), isNull(issueReleaseNotices.skippedAt),
        or(isNull(issueReleaseNotices.lastAttemptAt), lt(issueReleaseNotices.lastAttemptAt, new Date(now.getTime() - 30_000))),
      )).returning({ id: issueReleaseNotices.id });
      if (!claimed) return;
      if (!item.verified || item.issueStatus !== "published" || item.magazineStatus !== "published" || !await activeMembership(item.userId)) {
        await db.update(issueReleaseNotices).set({ skippedAt: now }).where(eq(issueReleaseNotices.id, item.id));
        return;
      }
      const subject = item.kind === "revision" ? "আপনার ম্যাগাজিনের একটি সংখ্যা হালনাগাদ হয়েছে" : "আপনার সাবস্ক্রিপশনে নতুন সংখ্যা এসেছে";
      await sendIssueReceiptEmail(item.id, item.email, subject,
        `${subject}\n${item.title}\nআপনার অনলাইন সদস্যপদ সক্রিয় আছে। লগইন করে আমার সংগ্রহে সংখ্যাটি পড়ুন।\n${link}`, sandbox);
      await db.update(issueReleaseNotices).set({ acceptedAt: new Date() }).where(eq(issueReleaseNotices.id, item.id));
    }));
  }
}
