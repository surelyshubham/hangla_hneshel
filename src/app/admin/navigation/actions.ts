"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { categories, menuItems } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { validSlug } from "@/lib/content-rules";
export type State = { message: string; success?: boolean };
const uuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const field = (d: FormData, k: string) => String(d.get(k) ?? "").trim();
const refresh = () => { revalidatePath("/"); revalidatePath("/stories"); revalidatePath("/admin/categories"); revalidatePath("/admin/menus"); };
export async function saveCategory(_s: State, data: FormData): Promise<State> {
  await requireRole(["administrator"]);
  const id = field(data,"id"), name = field(data,"name"), slug = field(data,"slug");
  if (!name || name.length > 120 || !validSlug(slug) || (id && !uuid(id))) return { message:"বিভাগের নাম ও সঠিক ইংরেজি URL লিখুন।" };
  try { const db=getDatabase(); if(id) await db.update(categories).set({name,slug}).where(eq(categories.id,id)); else await db.insert(categories).values({name,slug}); refresh(); return {message:"বিভাগ সংরক্ষিত হয়েছে।",success:true}; }
  catch { return {message:"সংরক্ষণ করা যায়নি। URL অন্য বিভাগে ব্যবহৃত হতে পারে।"}; }
}
export async function deleteCategory(_s: State, data: FormData): Promise<State> {
  await requireRole(["administrator"]); const id=field(data,"id"); if(!uuid(id)) return {message:"বিভাগ পাওয়া যায়নি।"};
  try { await getDatabase().delete(categories).where(eq(categories.id,id)); refresh(); return {message:"বিভাগ মুছে ফেলা হয়েছে।",success:true}; } catch {return {message:"বিভাগ মুছে ফেলা যায়নি।"};}
}
export async function saveMenu(_s: State, data: FormData): Promise<State> {
  await requireRole(["administrator"]);
  const id=field(data,"id"), label=field(data,"label"), href=field(data,"href"), parentId=field(data,"parentId") || null, rawPosition=field(data,"position"), position=Number(rawPosition);
  const safeHref = (href.startsWith("/") && !href.startsWith("//") && !href.includes("\\")) || /^https?:\/\//i.test(href);
  if(!label || label.length>120 || href.length>2048 || !safeHref || !Number.isInteger(position) || position<0 || position>9999 || (id && !uuid(id)) || (parentId && !uuid(parentId)) || id===parentId) return {message:"মেনুর নাম, সঠিক লিংক ও ক্রম লিখুন।"};
  try {
    const db=getDatabase();
    if(parentId) { const [parent]=await db.select().from(menuItems).where(eq(menuItems.id,parentId)); if(!parent || parent.parentId) return {message:"সাবমেনুর জন্য একটি মূল মেনু বেছে নিন।"}; }
    if(id && parentId) { const children=await db.select({id:menuItems.id}).from(menuItems).where(eq(menuItems.parentId,id)).limit(1); if(children.length) return {message:"সাবমেনু থাকা মূল মেনুকে সরানো যায় না।"}; }
    if(id) await db.update(menuItems).set({label,href,parentId,position}).where(eq(menuItems.id,id)); else await db.insert(menuItems).values({label,href,parentId,position});
    refresh(); return {message:"মেনু সংরক্ষিত হয়েছে।",success:true};
  } catch {return {message:"মেনু সংরক্ষণ করা যায়নি।"};}
}
export async function deleteMenu(_s: State,data: FormData): Promise<State> {
  await requireRole(["administrator"]); const id=field(data,"id"); if(!uuid(id)) return {message:"মেনু পাওয়া যায়নি।"};
  try { const db=getDatabase(); const children=await db.select({id:menuItems.id}).from(menuItems).where(eq(menuItems.parentId,id)).limit(1); if(children.length) return {message:"আগে এই মেনুর সাবমেনুগুলো সরিয়ে দিন।"}; await db.delete(menuItems).where(eq(menuItems.id,id)); refresh(); return {message:"মেনু মুছে ফেলা হয়েছে।",success:true}; } catch {return {message:"মেনু মুছে ফেলা যায়নি।"};}
}
