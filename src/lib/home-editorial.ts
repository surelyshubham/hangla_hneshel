import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { blogPosts, categories, homeFeaturedStories, homeStorySections } from "@/db/schema";
import { getDatabase } from "@/lib/database";

export type HomeEditorialSettings = { sections: string[]; featured: string[] };

export async function getHomeEditorialSettings(db: Pick<ReturnType<typeof getDatabase>, "select"> = getDatabase()): Promise<HomeEditorialSettings> {
  const [sections, featured] = await Promise.all([
    db.select({ kind: homeStorySections.kind, categoryId: homeStorySections.categoryId }).from(homeStorySections)
      .orderBy(asc(homeStorySections.position)),
    db.select({ postId: homeFeaturedStories.postId }).from(homeFeaturedStories).orderBy(asc(homeFeaturedStories.position)),
  ]);
  return {
    sections: sections.map(section => section.categoryId ?? section.kind),
    featured: featured.map(story => story.postId),
  };
}

export async function homepageStoryBlocks() {
  const db = getDatabase();
  const [layout, categoryList, stories] = await Promise.all([
    getHomeEditorialSettings(db),
    db.select().from(categories),
    db.select({ id: blogPosts.id, title: blogPosts.title, excerpt: blogPosts.excerpt, slug: blogPosts.slug, categoryId: blogPosts.categoryId })
      .from(blogPosts).where(eq(blogPosts.status, "published")).orderBy(desc(blogPosts.publishedAt), desc(blogPosts.id)),
  ]);
  const byCategory = new Map(categoryList.map(category => [category.id, category]));
  const byStory = new Map(stories.map(story => [story.id, story]));
  return layout.sections.flatMap(section => {
    if (section === "latest") {
      return [{ key: section, title: "গল্পের পাতায়", href: "/stories", stories: stories.slice(0, 3), featured: false }];
    }
    if (section === "featured") {
      const featured = layout.featured.flatMap(id => {
        const story = byStory.get(id);
        return story ? [story] : [];
      });
      return featured.length ? [{ key: section, title: "নির্বাচিত লেখা", href: "/stories", stories: featured, featured: true }] : [];
    }
    const category = byCategory.get(section);
    if (!category) return [];
    const matches = stories.filter(story => story.categoryId === section ||
      (story.categoryId && byCategory.get(story.categoryId)?.parentId === section)).slice(0, 3);
    return matches.length ? [{
      key: section, title: category.name, href: `/stories?category=${category.slug}`, stories: matches, featured: false,
    }] : [];
  });
}
