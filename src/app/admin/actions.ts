"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { publishedIssuesTag } from "@/lib/issue-queries";
import { randomUUID } from "node:crypto";
import { getDatabase } from "@/lib/database";
import { blogPosts, issues, magazines } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { and, eq } from "drizzle-orm";
import { cleanRichText, validSlug } from "@/lib/content-rules";
import { isEditorialDate } from "@/lib/editorial-dates";
import { dispatchIssueReleases, queueIssueRelease } from "@/lib/issue-notices";

export type FormState = { message: string; success?: boolean; id?: string };
function textField(data: FormData, name: string, max: number) {
  const value = data.get(name);
  return typeof value === "string" && value.trim().length <= max ? value.trim() : "";
}
function statusField(data: FormData) {
  return data.get("status") === "published" ? "published" as const : "draft" as const;
}
export async function createMagazine(_state: FormState, data: FormData): Promise<FormState> {
  await requireRole(["administrator"]);
  const title = textField(data, "title", 200);
  const description = textField(data, "description", 5000);
  const status = statusField(data);
  if (!title || !description) return { message: "শিরোনাম ও বিবরণ লিখুন।" };
  try {
    await getDatabase().insert(magazines).values({ title, description, status, slug: `magazine-${randomUUID()}` });
    revalidatePath("/"); revalidatePath("/magazines"); revalidatePath("/admin/magazines");
    return { message: status === "published" ? "ম্যাগাজিন প্রকাশিত হয়েছে।" : "ম্যাগাজিনের খসড়া সংরক্ষিত হয়েছে।", success: true };
  } catch { return { message: "সংরক্ষণ করা যায়নি। ডেটাবেস সংযোগ যাচাই করে আবার চেষ্টা করুন।" }; }
}

export async function changeMagazineStatus(_state: FormState, data: FormData): Promise<FormState> {
  await requireRole(["administrator"]);
  const id = textField(data, "id", 36);
  const status = statusField(data);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return { message: "ম্যাগাজিনটি পাওয়া যায়নি।" };
  try {
    const result = await getDatabase().transaction(async tx => {
      const [updated] = await tx.update(magazines).set({ status }).where(eq(magazines.id, id)).returning({ id: magazines.id });
      if (!updated) return null;
      const queued: string[] = [];
      if (status === "published") {
        const published = await tx.select({ id: issues.id }).from(issues).where(and(eq(issues.magazineId, id), eq(issues.status, "published")));
        for (const issue of published) if (await queueIssueRelease(tx, issue.id, "first")) queued.push(issue.id);
      }
      return queued;
    });
    if (!result) return { message: "ম্যাগাজিনটি পাওয়া যায়নি।" };
    if (result.length) after(async () => { await Promise.allSettled(result.map(dispatchIssueReleases)); });
    revalidateTag(publishedIssuesTag);
    revalidatePath("/"); revalidatePath("/magazines"); revalidatePath("/admin/magazines"); revalidatePath("/admin/issues");
    return { message: status === "published" ? "ম্যাগাজিন প্রকাশিত হয়েছে।" : "ম্যাগাজিন খসড়া করা হয়েছে।", success: true };
  } catch { return { message: "অবস্থা পরিবর্তন করা যায়নি। আবার চেষ্টা করুন।" }; }
}

export async function updateMagazineDetails(_state: FormState, data: FormData): Promise<FormState> {
  await requireRole(["administrator"]);
  const id = textField(data, "id", 36);
  const title = textField(data, "title", 200);
  const description = textField(data, "description", 5000);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !title || !description) return { message: "সঠিক শিরোনাম ও বিবরণ দিন।" };
  try {
    const [saved] = await getDatabase().update(magazines).set({ title, description }).where(eq(magazines.id, id)).returning({ id: magazines.id });
    if (!saved) return { message: "ম্যাগাজিনটি পাওয়া যায়নি।" };
    revalidateTag(publishedIssuesTag);
    revalidatePath("/"); revalidatePath("/magazines"); revalidatePath("/admin/magazines"); revalidatePath("/admin/issues");
    return { message: "ম্যাগাজিনের তথ্য সংরক্ষিত হয়েছে।", success: true };
  } catch { return { message: "তথ্য সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" }; }
}

export async function createBlogPost(_state: FormState, data: FormData): Promise<FormState> {
  const author = await requireRole(["administrator", "editor"]);
  const title = textField(data, "title", 220);
  const excerpt = textField(data, "excerpt", 500);
  const body = cleanRichText(textField(data, "body", 100000));
  const providedSlug = textField(data, "slug", 200);
  const id = textField(data, "id", 36);
  const categoryId = textField(data, "categoryId", 36) || null;
  const plannedPublishOn = String(data.get("plannedPublishOn") ?? "").trim() || null;
  const status = statusField(data);
  if (status === "published" && author.role !== "administrator") return { message: "শুধুমাত্র প্রশাসক লেখা প্রকাশ করতে পারবেন।" };
  if (!title || !excerpt || !body.replace(/<[^>]*>/g, '').trim()) return { message: "শিরোনাম, সারাংশ ও লেখাটি পূরণ করুন।" };
  if ((status === "published" || providedSlug) && !validSlug(providedSlug)) return { message: "প্রকাশ করতে ইংরেজি ছোট হাতের অক্ষর, সংখ্যা ও হাইফেন দিয়ে সঠিক URL লিখুন।" };
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) return { message: "লেখাটি পাওয়া যায়নি।" };
  if (categoryId && !/^[0-9a-f-]{36}$/i.test(categoryId)) return { message: "সঠিক বিভাগ নির্বাচন করুন।" };
  if (plannedPublishOn && !isEditorialDate(plannedPublishOn)) return { message: "সঠিক পরিকল্পিত প্রকাশের তারিখ দিন।" };
  try {
    const db = getDatabase();
    let savedId = id;
    if (id) {
      const [existing] = await db.select().from(blogPosts).where(eq(blogPosts.id, id)).limit(1);
      if (!existing || (author.role !== "administrator" && (existing.authorId !== author.id || existing.status !== "draft"))) return { message: "এই লেখাটি সম্পাদনার অনুমতি নেই।" };
      const [updated] = await db.update(blogPosts).set({
        title, excerpt, body, bodyFormat: "html", categoryId, status, slug: providedSlug || existing.slug,
        plannedPublishOn: data.has("plannedPublishOn") ? plannedPublishOn : existing.plannedPublishOn,
        publishedAt: status === "published" ? existing.publishedAt ?? new Date() : null, updatedAt: new Date(),
      }).where(and(
        eq(blogPosts.id, id),
        author.role === "editor" ? and(eq(blogPosts.authorId, author.id), eq(blogPosts.status, "draft")) : undefined,
      )).returning({ id: blogPosts.id });
      if (!updated) return { message: "এই লেখাটি সম্পাদনার অনুমতি নেই।" };
    } else {
      const [created] = await db.insert(blogPosts).values({ authorId: author.id, title, excerpt, body, bodyFormat: "html",
        categoryId, status, plannedPublishOn, slug: providedSlug || `draft-${randomUUID()}`,
        publishedAt: status === "published" ? new Date() : null,
      }).returning({ id: blogPosts.id });
      savedId = created.id;
    }
    revalidatePath("/"); revalidatePath("/stories"); revalidatePath("/admin/blog");
    revalidatePath("/admin"); revalidatePath("/admin/content"); revalidatePath("/admin/homepage");
    return { message: status === "published" ? "লেখাটি প্রকাশিত হয়েছে।" : "লেখার খসড়া সংরক্ষিত হয়েছে।", success: true, id: savedId };
  } catch { return { message: "সংরক্ষণ করা যায়নি। URL আগে ব্যবহার হয়েছে কি না ও বিভাগ যাচাই করুন।" }; }
}
