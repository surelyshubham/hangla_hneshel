import { asc } from "drizzle-orm";
import { menuItems } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { productCheckoutConfigured } from "@/lib/cashfree";
import SiteHeader from "./site-header";
export default async function PublicHeader() {
  const items = await getDatabase().select().from(menuItems).orderBy(asc(menuItems.position), asc(menuItems.label));
  return <SiteHeader items={items} checkoutEnabled={productCheckoutConfigured("plan")} />;
}
