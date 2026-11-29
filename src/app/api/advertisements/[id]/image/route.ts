import { and, eq } from "drizzle-orm";
import { advertisements } from "@/db/schema";
import { getDatabase } from "@/lib/database";

export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new Response(null, { status: 404 });
  try {
    const [ad] = await getDatabase().select({ imageData: advertisements.imageData }).from(advertisements).where(and(eq(advertisements.id, id), eq(advertisements.active, true))).limit(1);
    if (!ad) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(ad.imageData), { headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=300" } });
  } catch { return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
