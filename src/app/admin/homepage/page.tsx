import { asc, desc, eq, inArray, or } from "drizzle-orm";
import { blogPosts, categories } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { getHomeEditorialSettings } from "@/lib/home-editorial";
import HomeEditorialEditor from "./editor";

export const dynamic = "force-dynamic";

export default async function HomepageAdmin() {
  await requireRole(["administrator"]);
  const db = getDatabase();
  const [settings, categoryList] = await Promise.all([
    getHomeEditorialSettings(db),
    db.select().from(categories).orderBy(asc(categories.name)),
  ]);
  const posts = await db.select({ id: blogPosts.id, title: blogPosts.title, status: blogPosts.status }).from(blogPosts)
    .where(or(eq(blogPosts.status, "published"), settings.featured.length ? inArray(blogPosts.id, settings.featured) : undefined))
    .orderBy(desc(blogPosts.publishedAt), asc(blogPosts.title));

  return <HomeEditorialEditor settings={settings} categories={categoryList} posts={posts} />;
}
