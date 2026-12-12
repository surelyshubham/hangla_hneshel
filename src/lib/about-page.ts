import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { sitePages } from "@/db/schema";
import { defaultAboutContent } from "@/lib/about-content";
import { getDatabase } from "@/lib/database";

export const aboutSlug = "about";

export const getAboutPage = cache(async () => {
  const [page] = await getDatabase().select({
    title: sitePages.title,
    summary: sitePages.summary,
    body: sitePages.body,
  }).from(sitePages).where(eq(sitePages.slug, aboutSlug)).limit(1);

  return page ?? defaultAboutContent;
});
