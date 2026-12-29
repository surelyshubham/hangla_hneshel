import type { categories } from "@/db/schema";

export type Category = typeof categories.$inferSelect;

export function groupCategories(items: Category[]) {
  const childrenByParent = new Map<string, Category[]>();
  for (const item of items) {
    if (!item.parentId) continue;
    const children = childrenByParent.get(item.parentId) ?? [];
    children.push(item);
    childrenByParent.set(item.parentId, children);
  }
  return items.filter(item => !item.parentId).map(category => ({
    category,
    children: childrenByParent.get(category.id) ?? [],
  }));
}
