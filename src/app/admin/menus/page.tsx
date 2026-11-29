import { asc } from "drizzle-orm";
import { categories, menuItems } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { MenuForm } from "../navigation/forms";
export const dynamic="force-dynamic";
export default async function MenusPage(){await requireRole(["administrator"]);const db=getDatabase();const [items,cats]=await Promise.all([db.select().from(menuItems).orderBy(asc(menuItems.position)),db.select().from(categories).orderBy(asc(categories.name))]);const parents=items.filter(i=>!i.parentId);return <><div className="panel-head"><div><h2>মেনু ব্যবস্থাপনা</h2><span>মূল মেনু এবং তার এক স্তরের সাবমেনু তৈরি করুন।</span></div></div><section className="panel"><h2>নতুন মেনু</h2><MenuForm parents={parents} categories={cats}/></section><section className="panel"><h2>বর্তমান মেনু</h2>{items.map(item=><MenuForm key={item.id} item={item} parents={parents} categories={cats}/>)}</section></>;}
