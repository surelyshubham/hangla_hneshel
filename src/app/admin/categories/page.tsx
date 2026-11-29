import { asc } from "drizzle-orm";
import { categories } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { CategoryForm } from "../navigation/forms";
export const dynamic="force-dynamic";
export default async function CategoriesPage(){await requireRole(["administrator"]); const items=await getDatabase().select().from(categories).orderBy(asc(categories.name)); return <><div className="panel-head"><h2>বিভাগ ব্যবস্থাপনা</h2></div><section className="panel"><h2>নতুন বিভাগ</h2><CategoryForm/></section><section className="panel"><h2>সকল বিভাগ</h2>{items.length ? items.map(item=><CategoryForm key={item.id} item={item}/>) : <p>এখনো বিভাগ যোগ করা হয়নি।</p>}</section></>;}
