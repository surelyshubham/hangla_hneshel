"use server";

import sharp from "sharp";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { advertisements } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";

export type AdFormState = { message: string; success?: boolean };
const MAX_IMAGE_BYTES = 700 * 1024;
const validId = (id: FormDataEntryValue | null): id is string => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

function fields(data: FormData) {
  const title = typeof data.get("title") === "string" ? String(data.get("title")).trim() : "";
  const rawUrl = typeof data.get("destinationUrl") === "string" ? String(data.get("destinationUrl")).trim() : "";
  if (!title || title.length > 160 || rawUrl.length > 2048) return null;
  if (rawUrl) {
    try { const url = new URL(rawUrl); if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null; }
    catch { return null; }
  }
  return { title, destinationUrl: rawUrl };
}
function refresh() { revalidatePath("/admin/ads"); }

export async function createAdvertisement(_state: AdFormState, data: FormData): Promise<AdFormState> {
  await requireRole(["administrator"]);
  const input = fields(data);
  const file = data.get("image");
  if (!input) return { message: "নাম এবং সঠিক http বা https লিংক লিখুন।" };
  if (!(file instanceof File) || !file.size || file.size > MAX_IMAGE_BYTES) return { message: "৭০০ কিলোবাইটের মধ্যে একটি ছবি নির্বাচন করুন।" };
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const image = sharp(bytes, { limitInputPixels: 16_000_000, animated: false, failOn: "error" });
    const meta = await image.metadata();
    if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) return { message: "শুধু JPEG, PNG অথবা WebP ছবি ব্যবহার করুন।" };
    const imageData = await image.rotate().resize({ width: 1600, height: 900, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    await getDatabase().insert(advertisements).values({ ...input, imageData });
    refresh();
    return { message: "বিজ্ঞাপন সংরক্ষিত হয়েছে। দেখাতে চাইলে তালিকা থেকে সক্রিয় করুন।", success: true };
  } catch { return { message: "ছবিটি সংরক্ষণ করা যায়নি। ছবির ফাইল ও সংযোগ যাচাই করুন।" }; }
}

export async function updateAdvertisement(_state: AdFormState, data: FormData): Promise<AdFormState> {
  await requireRole(["administrator"]);
  const id = data.get("id"); const input = fields(data);
  if (!validId(id) || !input) return { message: "নাম এবং সঠিক http বা https লিংক লিখুন।" };
  try {
    const result = await getDatabase().update(advertisements).set(input).where(eq(advertisements.id, id)).returning({ id: advertisements.id });
    if (!result.length) return { message: "বিজ্ঞাপনটি পাওয়া যায়নি।" };
    refresh(); return { message: "বিজ্ঞাপনের তথ্য সংরক্ষিত হয়েছে।", success: true };
  } catch { return { message: "তথ্য সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" }; }
}

export async function setAdvertisementState(_state: AdFormState, data: FormData): Promise<AdFormState> {
  await requireRole(["administrator"]);
  const id = data.get("id"); const enable = data.get("enable") === "true";
  if (!validId(id)) return { message: "বিজ্ঞাপনটি পাওয়া যায়নি।" };
  try {
    const db = getDatabase();
    await db.transaction(async tx => {
      if (enable) await tx.update(advertisements).set({ active: false }).where(eq(advertisements.active, true));
      const updated = await tx.update(advertisements).set({ active: enable }).where(eq(advertisements.id, id)).returning({ id: advertisements.id });
      if (!updated.length) throw new Error("Advertisement not found");
    });
    refresh(); return { message: enable ? "বিজ্ঞাপনটি সক্রিয় হয়েছে।" : "বিজ্ঞাপনটি বন্ধ করা হয়েছে।", success: true };
  } catch { return { message: "অবস্থা পরিবর্তন করা যায়নি। আবার চেষ্টা করুন।" }; }
}

export async function deleteAdvertisement(_state: AdFormState, data: FormData): Promise<AdFormState> {
  await requireRole(["administrator"]);
  const id = data.get("id");
  if (!validId(id)) return { message: "বিজ্ঞাপনটি পাওয়া যায়নি।" };
  try {
    const deleted = await getDatabase().delete(advertisements).where(eq(advertisements.id, id)).returning({ id: advertisements.id });
    if (!deleted.length) return { message: "বিজ্ঞাপনটি পাওয়া যায়নি।" };
    refresh(); return { message: "বিজ্ঞাপনটি মুছে ফেলা হয়েছে।", success: true };
  } catch { return { message: "বিজ্ঞাপনটি মুছে ফেলা যায়নি।" }; }
}
