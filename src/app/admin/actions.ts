"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { getDatabase } from "@/lib/database";
import { blogPosts, magazines, users } from "@/db/schema";

export type FormState = { message: string; success?: boolean };
function textField(data: FormData, name: string, max: number) {
  const value = data.get(name);
  return typeof value === "string" && value.trim().length <= max ? value.trim() : "";
}
function statusField(data: FormData) {
  return data.get("status") === "published" ? "published" as const : "draft" as const;
}
function ensureLocalPreview() {
  if (process.env.NODE_ENV !== "development") throw new Error("Admin requires authentication before production use");
}

export async function createMagazine(_state: FormState, data: FormData): Promise<FormState> {
  ensureLocalPreview();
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
  ensureLocalPreview();
  const title = textField(data, "title", 220);
  const excerpt = textField(data, "excerpt", 500);
  const body = textField(data, "body", 30000);
  const status = statusField(data);
  if (!title || !excerpt || !body) return { message: "শিরোনাম, সারাংশ ও লেখাটি পূরণ করুন।" };
  try {
    const db = getDatabase();
    await db.transaction(async tx => {
      const [author] = await tx.insert(users).values({ email: "editor@hangla.invalid", displayName: "হ্যাংলা সম্পাদক", role: "editor" }).onConflictDoUpdate({ target: users.email, set: { email: "editor@hangla.invalid" } }).returning({ id: users.id });
      await tx.insert(blogPosts).values({ authorId: author.id, title, excerpt, body, status, slug: `story-${randomUUID()}`, publishedAt: status === "published" ? new Date() : null });
    });
    revalidatePath("/"); revalidatePath("/stories"); revalidatePath("/admin/blog");
    return { message: status === "published" ? "লেখাটি প্রকাশিত হয়েছে।" : "লেখার খসড়া সংরক্ষিত হয়েছে।", success: true };
  } catch { return { message: "সংরক্ষণ করা যায়নি। ডেটাবেস সংযোগ যাচাই করে আবার চেষ্টা করুন।" }; }
}
