import { notFound } from "next/navigation";
import { canUseCategoryPath } from "@/lib/story-paths";
import StoryListing, { type StoryListFilters } from "@/app/stories/story-listing";

export const dynamic = "force-dynamic";

export default async function CategoryPage({ params, searchParams }: {
  params: Promise<{ category: string }>;
  searchParams: Promise<StoryListFilters>;
}) {
  const { category } = await params;
  if (!canUseCategoryPath(category)) notFound();
  const { date, month } = await searchParams;
  return <StoryListing category={category} date={date} month={month} />;
}
