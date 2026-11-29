import { eq } from "drizzle-orm";
import { advertisements } from "@/db/schema";
import { getDatabase } from "@/lib/database";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const [ad] = await getDatabase().select({ id: advertisements.id, title: advertisements.title, destinationUrl: advertisements.destinationUrl }).from(advertisements).where(eq(advertisements.active, true)).limit(1);
    return Response.json({ ad: ad ?? null }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ ad: null }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
