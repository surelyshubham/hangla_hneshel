import "server-only";
import { and, desc, eq, gt, isNull, lte, or } from "drizzle-orm";
import { paymentOrders, subscriptions } from "@/db/schema";
import { getDatabase } from "@/lib/database";

export async function activeMembership(userId: string, now = new Date()) {
  const [membership] = await getDatabase().select({ id: subscriptions.id, startsAt: subscriptions.startsAt,
    endsAt: subscriptions.endsAt, title: paymentOrders.title }).from(subscriptions)
    .leftJoin(paymentOrders, eq(subscriptions.sourceOrderId, paymentOrders.id))
    .where(and(eq(subscriptions.userId, userId), lte(subscriptions.startsAt, now), gt(subscriptions.endsAt, now),
      or(isNull(subscriptions.revokedAt), gt(subscriptions.revokedAt, now))))
    .orderBy(desc(subscriptions.endsAt)).limit(1);
  return membership ?? null;
}
