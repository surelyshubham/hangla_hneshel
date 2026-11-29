"use server";
import sharp from "sharp";
import { contentImages } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";

export async function uploadContentImage(data: FormData): Promise<{ url?: string; error?: string }> {
  await requireRole(["administrator", "editor"]);
  const file = data.get("image");
  if (!(file instanceof File) || !file.size || file.size > 700 * 1024) return { error: "ছবি সর্বোচ্চ ৭০০ KB হতে হবে।" };
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 16_000_000, failOn: "error" });
    const info = await image.metadata();
    if (!info.format || !["jpeg", "png", "webp"].includes(info.format)) return { error: "শুধু JPEG, PNG বা WebP ছবি দিন।" };
    const imageData = await image.rotate().resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    const [saved] = await getDatabase().insert(contentImages).values({ imageData }).returning({ id: contentImages.id });
    return { url: `/api/content-images/${saved.id}` };
  } catch { return { error: "ছবিটি সংরক্ষণ করা যায়নি।" }; }
}
