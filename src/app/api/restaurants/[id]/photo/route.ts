import { and, eq } from "drizzle-orm";
import { requireRole } from "@/lib/authorization";
import { auth } from "@/lib/auth";
import { getDatabase } from "@/lib/database";
import { isPopupId } from "@/lib/popup-rules";
import { restaurants } from "@/db/schema";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isPopupId(id)) return new Response(null, { status: 404 });
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response(null, { status: 401 });

  const admin = new URL(request.url).searchParams.get("admin") === "1";
  if (admin) await requireRole(["administrator"]);
  const [restaurant] = await getDatabase().select({ photo: restaurants.photo }).from(restaurants)
    .where(and(eq(restaurants.id, id), admin ? undefined : eq(restaurants.active, true))).limit(1);
  if (!restaurant?.photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(restaurant.photo), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
