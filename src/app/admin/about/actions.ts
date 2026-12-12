"use server";

import { revalidatePath } from "next/cache";
import { sitePages } from "@/db/schema";
import { aboutLimits } from "@/lib/about-content";
import { aboutSlug } from "@/lib/about-page";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";

export async function saveAboutPage(_state: { message: string; success?: boolean }, form: FormData) {
  await requireRole(["administrator"]);

  const title = form.get("title");
  const summary = form.get("summary");
  const body = form.get("body");
  if (typeof title !== "string" || typeof summary !== "string" || typeof body !== "string") {
    return { message: "শিরোনাম, সংক্ষিপ্ত পরিচয় ও মূল লেখা দিন।" };
  }

  const content = { title: title.trim(), summary: summary.trim(), body: body.replace(/\r\n?/g, "\n").trim() };
  if (!content.title || !content.summary || !content.body || content.title.length > aboutLimits.title ||
    content.summary.length > aboutLimits.summary || content.body.length > aboutLimits.body) {
    return { message: "সব ঘর পূরণ করুন এবং লেখার দৈর্ঘ্য নির্ধারিত সীমার মধ্যে রাখুন।" };
  }

  try {
    await getDatabase().insert(sitePages).values({ slug: aboutSlug, ...content }).onConflictDoUpdate({
      target: sitePages.slug,
      set: { ...content, updatedAt: new Date() },
    });
  } catch {
    return { message: "পরিবর্তন সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" };
  }

  revalidatePath("/about");
  revalidatePath("/admin/about");
  return { message: "পরিবর্তন সংরক্ষিত ও প্রকাশিত হয়েছে।", success: true };
}
