import { asc } from "drizzle-orm";
import { categories, menuItems } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import MenuBuilder from "./menu-builder";
export const dynamic="force-dynamic";
export default async function MenusPage(){await requireRole(["administrator"]);const db=getDatabase();const [items,cats]=await Promise.all([db.select().from(menuItems).orderBy(asc(menuItems.position)),db.select().from(categories).orderBy(asc(categories.name))]);return <MenuBuilder key={JSON.stringify(items)} initial={items} categories={cats}/>;}
