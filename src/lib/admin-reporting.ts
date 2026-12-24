import "server-only";
import { and, eq, gt, gte, isNull, lt, lte, or, sql } from "drizzle-orm";
import { authUser } from "@/db/auth-schema";
import { paymentOrders, popupRefunds, subscriptions, users } from "@/db/schema";
import { cataloguePaymentEnvironment } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";

const day = 86400 * 1000;
const indiaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year:"numeric", month:"2-digit", day:"2-digit" });

function reportDate(value: string | undefined) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const utc = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(utc.getTime()) || utc.toISOString().slice(0, 10) !== value || utc.getUTCFullYear() < 2000) return null;
  return new Date(`${value}T00:00:00+05:30`);
}

export function adminReportRange(params: { period?: string; from?: string; to?: string; environment?: string }, now = new Date()) {
  const period = params.period === "today" || params.period === "30" || params.period === "custom" ? params.period : "7";
  const today = reportDate(indiaDate.format(now))!;
  const customFrom = reportDate(params.from), customTo = reportDate(params.to);
  const custom = period === "custom" && customFrom && customTo && customTo >= customFrom;
  const from = custom ? customFrom : new Date(today.getTime() - (period === "today" ? 0 : period === "30" ? 29 : 6) * day);
  const to = custom ? customTo : today;
  const environment: "sandbox" | "production" | "unknown" = params.environment === "sandbox" || params.environment === "production" || params.environment === "unknown"
    ? params.environment : cataloguePaymentEnvironment() ?? "production";
  return { period: custom ? "custom" : period === "custom" ? "7" : period, from, to: new Date(to.getTime() + day),
    fromLabel: indiaDate.format(from), toLabel: indiaDate.format(to), environment };
}

export async function adminCommerceCounts(range: ReturnType<typeof adminReportRange>, now = new Date()) {
  const db = getDatabase();
  const environment = range.environment === "unknown" ? isNull(paymentOrders.environment) : eq(paymentOrders.environment, range.environment);
  const paidInterval = and(eq(paymentOrders.status,"paid"), gte(paymentOrders.paidAt, range.from), lt(paymentOrders.paidAt, range.to), environment);
  const [orders, registrations, members, refunds] = await Promise.all([
    db.select({
      paid: sql<number>`count(*)`.mapWith(Number),
      issues: sql<number>`coalesce(sum(${paymentOrders.amountPaisa}) filter (where ${paymentOrders.kind} = 'issue'), 0)`.mapWith(Number),
      plans: sql<number>`coalesce(sum(${paymentOrders.amountPaisa}) filter (where ${paymentOrders.kind} in ('plan', 'print_plan')), 0)`.mapWith(Number),
      deposits: sql<number>`coalesce(sum(${paymentOrders.amountPaisa}) filter (where ${paymentOrders.kind} = 'popup'), 0)`.mapWith(Number),
      paidBuyers: sql<number>`count(distinct coalesce(lower(${authUser.email}), lower(${paymentOrders.guestEmail}), ${paymentOrders.userId})) filter (where ${paymentOrders.kind} in ('issue', 'plan', 'print_plan'))`.mapWith(Number),
    }).from(paymentOrders).leftJoin(authUser, eq(paymentOrders.userId, authUser.id)).where(paidInterval),
    db.select({ all: sql<number>`count(*)`.mapWith(Number), verified: sql<number>`count(*) filter (where ${authUser.emailVerified})`.mapWith(Number) })
      .from(authUser).where(and(gte(authUser.createdAt, range.from), lt(authUser.createdAt, range.to),
        sql`not exists (select 1 from ${users} where ${users.authUserId} = ${authUser.id} and ${users.role} in ('administrator', 'editor'))`)),
    db.select({ active: sql<number>`count(distinct ${subscriptions.userId})`.mapWith(Number),
      expiring: sql<number>`count(distinct ${subscriptions.userId}) filter (where ${subscriptions.endsAt} <= ${new Date(now.getTime() + day * 30).toISOString()}::timestamptz and not exists (
        select 1 from subscriptions renewal where renewal.user_id = ${subscriptions.userId} and renewal.starts_at <= ${subscriptions.endsAt}
        and renewal.ends_at > ${subscriptions.endsAt} and (renewal.revoked_at is null or renewal.revoked_at > ${now.toISOString()}::timestamptz)))`.mapWith(Number),
    }).from(subscriptions).leftJoin(paymentOrders, eq(subscriptions.sourceOrderId, paymentOrders.id)).where(and(environment,
      lte(subscriptions.startsAt, now), gt(subscriptions.endsAt, now), or(isNull(subscriptions.revokedAt), gt(subscriptions.revokedAt, now)))),
    db.select({ value: sql<number>`coalesce(sum(${popupRefunds.amountPaisa}), 0)`.mapWith(Number) })
      .from(popupRefunds).innerJoin(paymentOrders, eq(popupRefunds.paymentOrderId, paymentOrders.id))
      .where(and(environment, eq(popupRefunds.status, "succeeded"), gte(popupRefunds.updatedAt, range.from), lt(popupRefunds.updatedAt, range.to))),
  ]);
  return { ...orders[0], registrations: registrations[0], memberships: members[0], refunds: refunds[0].value };
}
