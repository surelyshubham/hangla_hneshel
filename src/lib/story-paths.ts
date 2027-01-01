// These first segments belong to other application routes.
const reservedCategories = new Set([
  "about", "account", "admin", "after-login", "api", "checkout", "contact", "login",
  "magazines", "privacy-policy", "reader", "refund-and-cancellation", "register",
  "shipping-and-delivery", "stories", "subscribe", "terms-and-conditions", "uncategorized",
]);

export const uncategorizedStoryPrefix = "uncategorized";

export function validSlug(value: string) {
  return value.length <= 200 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function canUseCategoryPath(slug: string) {
  return validSlug(slug) && !reservedCategories.has(slug);
}

export function storyPath(slug: string, category?: string | null) {
  const prefix = category && canUseCategoryPath(category) ? category : uncategorizedStoryPrefix;
  return `/${prefix}/${slug}`;
}

export function storyListPath(category?: string | null, filters?: { date: string; month: string }) {
  const direct = category && canUseCategoryPath(category);
  const params = new URLSearchParams();
  if (category && !direct) params.set("category", category);
  if (filters?.date) params.set("date", filters.date);
  else if (filters?.month) params.set("month", filters.month);

  const path = direct ? `/${category}` : "/stories";
  return params.size ? `${path}?${params}` : path;
}
