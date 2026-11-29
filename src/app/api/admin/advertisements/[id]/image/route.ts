import { eq } from "drizzle-orm";
import { advertisements } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";

export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireRole(["administrator"]);
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new Response(null, { status: 404 });
  const [ad] = await getDatabase().select({ imageData: advertisements.imageData }).from(advertisements).where(eq(advertisements.id, id)).limit(1);
  if (!ad) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(ad.imageData), { headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
}
