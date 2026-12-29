"use server";

import { inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { blogPosts, categories, homeFeaturedStories, homeStorySections } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { getHomeEditorialSettings, type HomeEditorialSettings } from "@/lib/home-editorial";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validList(values: unknown, validate: (value: string) => boolean): values is string[] {
  return Array.isArray(values) && values.length <= 200 && new Set(values).size === values.length &&
    values.every(value => typeof value === "string" && validate(value));
}

export async function saveHomeEditorial(layout: HomeEditorialSettings, previous: HomeEditorialSettings) {
  await requireRole(["administrator"]);
  if (!layout || !previous || !validList(layout.sections, value => value === "featured" || value === "latest" || uuid.test(value)) ||
      !validList(layout.featured, value => uuid.test(value)) || !Array.isArray(previous.sections) || !Array.isArray(previous.featured)) {
    return { message: "হোমপেজের বিভাগ ও লেখার তালিকা যাচাই করুন।" };
  }
  const categoryIds = layout.sections.filter(section => section !== "featured" && section !== "latest");
  try {
    const errorMessage = await getDatabase().transaction(async tx => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('hangla:homepage-editorial'))`);
      const current = await getHomeEditorialSettings(tx);
      if (JSON.stringify(previous) !== JSON.stringify(current)) return "হোমপেজের বিন্যাস বদলেছে। পৃষ্ঠাটি আবার খুলুন।";
      if (categoryIds.length) {
        const existing = await tx.select({ id: categories.id }).from(categories).where(inArray(categories.id, categoryIds));
        if (existing.length !== categoryIds.length) return "একটি বিভাগ আর পাওয়া যাচ্ছে না। পৃষ্ঠাটি আবার খুলুন।";
      }
      if (layout.featured.length) {
        const existing = await tx.select({ id: blogPosts.id, status: blogPosts.status }).from(blogPosts)
          .where(inArray(blogPosts.id, layout.featured));
        if (existing.length !== layout.featured.length ||
            existing.some(story => story.status !== "published" && !current.featured.includes(story.id))) {
          return "নির্বাচিত লেখায় শুধু প্রকাশিত লেখা যোগ করা যাবে।";
        }
      }
      await tx.delete(homeStorySections);
      if (layout.sections.length) await tx.insert(homeStorySections).values(layout.sections.map<typeof homeStorySections.$inferInsert>((section, position) =>
        section === "featured" || section === "latest" ? { kind: section, position } : { kind: "category", categoryId: section, position },
      ));
      await tx.delete(homeFeaturedStories);
      if (layout.featured.length) {
        await tx.insert(homeFeaturedStories).values(layout.featured.map((postId, position) => ({ postId, position })));
      }
      return null;
    });
    if (errorMessage) return { message: errorMessage };
    revalidatePath("/");
    revalidatePath("/admin/homepage");
    return { success: true, message: "হোমপেজের বিন্যাস সংরক্ষিত হয়েছে।" };
  } catch {
    return { message: "হোমপেজের বিন্যাস সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" };
  }
}
