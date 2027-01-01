import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { blogPosts, categories, homeFeaturedStories, homeStorySections } from "@/db/schema";
import { splitStoryImage } from "@/lib/content-rules";
import { getDatabase } from "@/lib/database";
import { storyListPath, storyPath } from "@/lib/story-paths";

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
  const blocks = layout.sections.flatMap(section => {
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
      key: section, title: category.name, href: storyListPath(category.slug), stories: matches, featured: false,
    }] : [];
  });
  const storyIds = [...new Set(blocks.flatMap(block => block.stories.map(story => story.id)))];
  const illustrated = storyIds.length ? await db.select({ id: blogPosts.id, body: blogPosts.body }).from(blogPosts)
    .where(and(inArray(blogPosts.id, storyIds), eq(blogPosts.status, "published"), eq(blogPosts.bodyFormat, "html"))) : [];
  const images = new Map(illustrated.map(story => [story.id, splitStoryImage(story.body).image]));
  return blocks.map(block => ({
    ...block,
    stories: block.stories.map(story => ({
      ...story,
      href: storyPath(story.slug, story.categoryId ? byCategory.get(story.categoryId)?.slug : undefined),
      image: images.get(story.id),
    })),
  }));
}
