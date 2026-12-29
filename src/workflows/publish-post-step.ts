import { and, eq, sql } from "drizzle-orm";
import { RetryableError } from "workflow";
import { db } from "@/db";
import { blogPosts } from "@/db/schema";
import { postPublicationLock } from "@/lib/post-publication-lock";

export async function publishScheduledPost(postId: string, scheduledAt: string) {
  "use step";
  if (!db) throw new Error("Database connection is missing.");
  const due = new Date(scheduledAt);
  return db.transaction(async tx => {
    await tx.execute(postPublicationLock(postId));
    const schedule = and(eq(blogPosts.id, postId), eq(blogPosts.status, "draft"), eq(blogPosts.scheduledPublishAt, due));
    const [published] = await tx.update(blogPosts).set({
      status: "published",
      publishedAt: due,
      scheduledPublishAt: null,
      updatedAt: sql`clock_timestamp()`,
    }).where(and(schedule, sql`${blogPosts.scheduledPublishAt} <= clock_timestamp()`)).returning({ id: blogPosts.id });
    if (published) return true;

    const [stillScheduled] = await tx.select({ id: blogPosts.id }).from(blogPosts).where(schedule).limit(1);
    if (stillScheduled) throw new RetryableError("Publication is not due yet.", { retryAfter: "2s" });
    return false;
  });
}
