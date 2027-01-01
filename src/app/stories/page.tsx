import StoryListing, { type StoryListFilters } from "./story-listing";

export const dynamic = "force-dynamic";

export default async function StoriesPage({ searchParams }: {
  searchParams: Promise<StoryListFilters & { category?: string }>;
}) {
  const { category, date, month } = await searchParams;
  return <StoryListing category={category} date={date} month={month} legacy />;
}
