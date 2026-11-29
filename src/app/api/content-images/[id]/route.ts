import { eq } from "drizzle-orm";
import { getDatabase } from "@/lib/database";
import { contentImages } from "@/db/schema";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new Response(null, { status: 404 });
  const [image] = await getDatabase().select().from(contentImages).where(eq(contentImages.id, id)).limit(1);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image.imageData), { headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable" } });
}
