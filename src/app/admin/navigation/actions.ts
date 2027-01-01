"use server";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { categories, menuItems } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { validSlug } from "@/lib/content-rules";
import { canUseCategoryPath } from "@/lib/story-paths";
import type { MenuItem } from "@/lib/menu-order";
export type State = { message: string; success?: boolean };
const uuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const field = (d: FormData, k: string) => String(d.get(k) ?? "").trim();
const safeMenuHref = (href: string) => href.length <= 2048 &&
  ((href.startsWith("/") && !href.startsWith("//") && !href.includes("\\")) || /^https?:\/\//i.test(href));
const refresh = () => { revalidatePath("/"); revalidatePath("/stories"); revalidatePath("/admin/categories"); revalidatePath("/admin/menus"); };
const categoryWriteLock = sql`select pg_advisory_xact_lock(hashtext('hangla:category-hierarchy'))`;

export async function saveCategory(_s: State, data: FormData): Promise<State> {
  await requireRole(["administrator"]);
  const id = field(data,"id"), name = field(data,"name"), slug = field(data,"slug");
  const parentId = field(data, "parentId") || null;
  if (!name || name.length > 120 || !validSlug(slug) || (id && !uuid(id))) {
    return { message: "বিভাগের নাম ও সঠিক ইংরেজি URL লিখুন।" };
  }
  if (!canUseCategoryPath(slug)) return { message: "এই URL ওয়েবসাইটের অন্য পৃষ্ঠার জন্য রাখা আছে।" };
  if (parentId && (!uuid(parentId) || parentId === id)) return { message: "একটি মূল বিভাগ বেছে নিন।" };
  try {
    const message = await getDatabase().transaction(async tx => {
      await tx.execute(categoryWriteLock);
      if (parentId) {
        const [parent] = await tx.select({ parentId: categories.parentId }).from(categories).where(eq(categories.id, parentId));
        if (!parent || parent.parentId) return "উপবিভাগের জন্য একটি মূল বিভাগ বেছে নিন।";
        if (id) {
          const [child] = await tx.select({ id: categories.id }).from(categories).where(eq(categories.parentId, id)).limit(1);
          if (child) return "এই বিভাগে উপবিভাগ আছে। আগে সেগুলো সরান।";
        }
      }
      if (id) {
        const [saved] = await tx.update(categories).set({ name, slug, parentId }).where(eq(categories.id, id)).returning({ id: categories.id });
        if (!saved) return "বিভাগ পাওয়া যায়নি।";
      } else {
        await tx.insert(categories).values({ name, slug, parentId });
      }
      return null;
    });
    if (message) return { message };
    refresh();
    revalidatePath("/admin/blog");
    return { message: "বিভাগ সংরক্ষিত হয়েছে।", success: true };
  } catch {
    return { message: "সংরক্ষণ করা যায়নি। URL অন্য বিভাগে ব্যবহৃত হতে পারে।" };
  }
}

export async function deleteCategory(_s: State, data: FormData): Promise<State> {
  await requireRole(["administrator"]);
  const id = field(data, "id");
  if (!uuid(id)) return { message: "বিভাগ পাওয়া যায়নি।" };
  try {
    const message = await getDatabase().transaction(async tx => {
      await tx.execute(categoryWriteLock);
      const [child] = await tx.select({ id: categories.id }).from(categories).where(eq(categories.parentId, id)).limit(1);
      if (child) return "মূল বিভাগ মুছতে আগে উপবিভাগগুলো সরান।";
      await tx.delete(categories).where(eq(categories.id, id));
      return null;
    });
    if (message) return { message };
    refresh();
    revalidatePath("/admin/blog");
    return { message: "বিভাগ মুছে ফেলা হয়েছে।", success: true };
  } catch {
    return { message: "বিভাগ মুছে ফেলা যায়নি।" };
  }
}
export async function saveMenu(_s: State, data: FormData): Promise<State> {
  await requireRole(["administrator"]);
  const id=field(data,"id"), label=field(data,"label"), href=field(data,"href"), parentId=field(data,"parentId") || null, rawPosition=field(data,"position"), position=Number(rawPosition);
  if(!label || label.length>120 || !safeMenuHref(href) || !Number.isInteger(position) || position<0 || position>9999 || (id && !uuid(id)) || (parentId && !uuid(parentId)) || id===parentId) return {message:"মেনুর নাম, সঠিক লিংক ও ক্রম লিখুন।"};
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

export async function saveMenuOrder(data: MenuItem[], original: MenuItem[]): Promise<State> {
  await requireRole(["administrator"]);
  if (!Array.isArray(data) || !Array.isArray(original) || data.length > 200 || data.length < original.length) return { message:"মেনুর তালিকা সঠিক নয়। পৃষ্ঠাটি আবার খুলুন।" };
  const ids=new Set<string>(); let currentParent:string|null=null;
  for (const item of data) {
    if (!item || typeof item.id !== "string" || !uuid(item.id) || ids.has(item.id) ||
        typeof item.label !== "string" || !item.label.trim() || item.label.length > 120 ||
        typeof item.href !== "string" || !safeMenuHref(item.href)) return { message:"মেনুর তালিকা সঠিক নয়।" };
    ids.add(item.id);
    if (item.parentId === null) currentParent=item.id;
    else if (!uuid(item.parentId) || item.parentId!==currentParent) return { message:"সাবমেনুটি অবশ্যই তার মূল মেনুর নিচে থাকতে হবে।" };
  }
  if (original.some(item => !item || !ids.has(item.id))) return { message:"মেনুর তালিকা সঠিক নয়। পৃষ্ঠাটি আবার খুলুন।" };
  try {
    const db=getDatabase();
    await db.transaction(async tx=>{
      await tx.execute(sql`lock table "menu_items" in share row exclusive mode`);
      const current=await tx.select().from(menuItems);
      const fingerprint=(rows:typeof current)=>JSON.stringify([...rows].sort((a,b)=>a.id.localeCompare(b.id)).map(({id,parentId,position,label,href})=>({id,parentId,position,label,href})));
      if (fingerprint(current)!==fingerprint(original)) throw new Error("menu changed");
      const existing = new Map(current.map(item => [item.id, item]));
      for (const [position, item] of data.entries()) {
        const saved = existing.get(item.id);
        if (!saved) {
          await tx.insert(menuItems).values({ id: item.id, label: item.label.trim(), href: item.href.trim(), parentId: item.parentId, position });
        } else if (saved.parentId !== item.parentId || saved.position !== position) {
          await tx.update(menuItems).set({ parentId: item.parentId, position }).where(eq(menuItems.id, item.id));
        }
      }
    });
    refresh(); return {message:"মেনুর নতুন বিন্যাস সংরক্ষিত হয়েছে।",success:true};
  } catch { return {message:"সংরক্ষণ করা যায়নি। তালিকাটি অন্য কোথাও পরিবর্তিত হয়ে থাকলে পৃষ্ঠাটি আবার খুলুন।"}; }
}
