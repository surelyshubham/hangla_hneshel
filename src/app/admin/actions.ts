"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { getDatabase } from "@/lib/database";
import { blogPosts, magazines } from "@/db/schema";
import { requireRole } from "@/lib/authorization";

export type FormState = { message: string; success?: boolean };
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

export async function createBlogPost(_state: FormState, data: FormData): Promise<FormState> {
  const author = await requireRole(["administrator", "editor"]);
  const title = textField(data, "title", 220);
  const excerpt = textField(data, "excerpt", 500);
  const body = textField(data, "body", 30000);
  const status = statusField(data);
  if (status === "published" && author.role !== "administrator") return { message: "শুধুমাত্র প্রশাসক লেখা প্রকাশ করতে পারবেন।" };
  if (!title || !excerpt || !body) return { message: "শিরোনাম, সারাংশ ও লেখাটি পূরণ করুন।" };
  try {
    await getDatabase().insert(blogPosts).values({ authorId: author.id, title, excerpt, body, status, slug: `story-${randomUUID()}`, publishedAt: status === "published" ? new Date() : null });
    revalidatePath("/"); revalidatePath("/stories"); revalidatePath("/admin/blog");
    return { message: status === "published" ? "লেখাটি প্রকাশিত হয়েছে।" : "লেখার খসড়া সংরক্ষিত হয়েছে।", success: true };
  } catch { return { message: "সংরক্ষণ করা যায়নি। ডেটাবেস সংযোগ যাচাই করে আবার চেষ্টা করুন।" }; }
}
