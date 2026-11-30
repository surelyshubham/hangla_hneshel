import "server-only";
import sharp from "sharp";

export async function prepareAdminImage(file: FormDataEntryValue | null): Promise<Buffer> {
  if (!(file instanceof File) || !file.size || file.size > 700 * 1024) throw new Error("JPEG, PNG বা WebP ছবি দিন (সর্বোচ্চ ৭০০ KB)।");
  const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 16_000_000, animated: false, failOn: "error" });
  const meta = await image.metadata();
  if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) throw new Error("শুধু JPEG, PNG বা WebP ছবি ব্যবহার করুন।");
  return image.rotate().resize({width:1600,height:1600,fit:"inside",withoutEnlargement:true}).webp({quality:82}).toBuffer();
}
