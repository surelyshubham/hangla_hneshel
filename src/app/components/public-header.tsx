import { asc } from "drizzle-orm";
import { categories, menuItems } from "@/db/schema";
import { groupCategories } from "@/lib/categories";
import { getDatabase } from "@/lib/database";
import { productCheckoutConfigured } from "@/lib/cashfree";
import SiteHeader from "./site-header";
export default async function PublicHeader() {
  const db = getDatabase();
  const [items, categoryList] = await Promise.all([
    db.select().from(menuItems).orderBy(asc(menuItems.position), asc(menuItems.label)),
    db.select().from(categories).orderBy(asc(categories.name)),
  ]);
  return <SiteHeader items={items} categoryGroups={groupCategories(categoryList)} checkoutEnabled={productCheckoutConfigured("plan")} />;
}
