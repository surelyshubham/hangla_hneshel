import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { and, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { authRateLimit } from "@/db/auth-schema";
import { issueEntitlements, paymentOrders, printDeliveries } from "@/db/schema";
import { cashfreeRequest, cataloguePaymentEnvironment } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import type { DeliveryAddress } from "@/lib/subscription-rules";

export function guestCheckoutEmail(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email) ? email : null;
}

function signature(purpose: string, ...parts: string[]) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("Payment secret is missing");
  return createHmac("sha256", secret).update(JSON.stringify([purpose, ...parts]));
}

function receiptKey(id: string) {
  return signature("issue-receipt", id).digest("base64url");
}

export async function allowGuestCheckoutAttempt(headers: Headers) {
  const address = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const ip = address && isIP(address) ? address : "unknown";
  const key = `guest-issue:${signature("guest-checkout-rate", ip).digest("hex")}`;
  const now = Date.now();
  const reset = lt(authRateLimit.lastRequest, now - 10 * 60 * 1000);
  const [bucket] = await getDatabase().insert(authRateLimit).values({ id: randomUUID(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: authRateLimit.key,
      set: {
        count: sql`case when ${reset} then 1 else ${authRateLimit.count} + 1 end`,
        lastRequest: sql`case when ${reset} then ${now} else ${authRateLimit.lastRequest} end`,
      },
      setWhere: or(reset, lt(authRateLimit.count, 12)),
    }).returning({ count: authRateLimit.count });
  return Boolean(bucket);
}

type GuestContact = {
  email: string; phone: string; attemptId: string; origin: string;
};
type Product = { id: string; title: string; priceInPaisa: number };

export function startGuestIssueOrder(issue: Product, contact: GuestContact) {
  return startGuestOrder(issue, contact);
}

export function startPrintOrder(plan: Product, contact: GuestContact, delivery: DeliveryAddress) {
  return startGuestOrder(plan, contact, delivery);
}

async function startGuestOrder(product: Product, input: GuestContact, delivery?: DeliveryAddress) {
  const environment = cataloguePaymentEnvironment();
  const fields = [input.attemptId, product.id, input.email, input.phone];
  if (delivery) fields.push(JSON.stringify(delivery));
  if (environment === "production") fields.push(environment);
  const key = signature(delivery ? "guest-print-plan-order" : "guest-issue-order", ...fields).digest("hex");
  const id = `${key.slice(0, 8)}-${key.slice(8, 12)}-4${key.slice(13, 16)}-8${key.slice(17, 20)}-${key.slice(20, 32)}`;
  const db = getDatabase();
  await db.transaction(async tx => {
    const [created] = await tx.insert(paymentOrders).values({
      id, kind: delivery ? "print_plan" : "issue", issueId: delivery ? null : product.id, planId: delivery ? product.id : null,
      durationMonths: delivery ? 12 : null, title: product.title, amountPaisa: product.priceInPaisa, guestEmail: input.email,
      environment,
    }).onConflictDoNothing().returning({ id: paymentOrders.id });
    if (created && delivery) await tx.insert(printDeliveries).values({ orderId: id, phone: input.phone, ...delivery });
  });
  const [order] = await db.select({ status: paymentOrders.status, amount: paymentOrders.amountPaisa, created: paymentOrders.createdAt })
    .from(paymentOrders).where(eq(paymentOrders.id, id)).limit(1);
  const redirectTo = `/checkout/receipt/${id}?key=${receiptKey(id)}`;
  if (!order || order.status !== "pending" || order.amount !== product.priceInPaisa) return { redirectTo };

  const expiry = new Date(order.created.getTime() + 30 * 60 * 1000);
  if (expiry.getTime() <= Date.now()) return { redirectTo };
  const remote = await cashfreeRequest("/orders", {
    method: "POST",
    headers: { "x-idempotency-key": id },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      order_id: `hh_${id}`, order_currency: "INR", order_amount: order.amount / 100,
      order_expiry_time: expiry.toISOString(),
      customer_details: { customer_id: `guest_${id}`, customer_email: input.email, customer_phone: input.phone,
        ...(delivery ? { customer_name: delivery.recipient } : {}) },
      order_meta: { return_url: `${input.origin}${redirectTo}`, notify_url: `${input.origin}/api/cashfree/webhook` },
    }),
  }, environment);
  if (remote.order_status !== "ACTIVE") return { redirectTo };
  if (typeof remote.payment_session_id !== "string") throw new Error("Missing Cashfree session");
  return { paymentSessionId: remote.payment_session_id, mode: environment };
}

export async function getGuestIssueReceipt(id: string, key: string) {
  if (!process.env.BETTER_AUTH_SECRET || !/^[A-Za-z0-9_-]{43}$/.test(key) ||
    !timingSafeEqual(Buffer.from(key), Buffer.from(receiptKey(id)))) return null;
  const [order] = await getDatabase().select({
    title: paymentOrders.title, amount: paymentOrders.amountPaisa, status: paymentOrders.status,
    issueId: paymentOrders.issueId, planId: paymentOrders.planId, kind: paymentOrders.kind,
  }).from(paymentOrders).where(and(eq(paymentOrders.id, id), inArray(paymentOrders.kind, ["issue", "print_plan"]))).limit(1);
  return order ?? null;
}

export async function claimGuestIssueOrders(user: { id: string; email: string; emailVerified: boolean }) {
  if (!user.emailVerified) return;
  await getDatabase().transaction(async tx => {
    const orders = await tx.update(paymentOrders).set({ guestEmail: null, userId: user.id })
      .where(and(eq(paymentOrders.guestEmail, user.email.trim().toLowerCase()), isNull(paymentOrders.userId),
        eq(paymentOrders.kind, "issue"), eq(paymentOrders.status, "paid"), isNotNull(paymentOrders.issueId)))
      .returning({ issueId: paymentOrders.issueId });
    const ids = new Set(orders.flatMap(order => order.issueId ? [order.issueId] : []));
    if (ids.size) await tx.insert(issueEntitlements).values(Array.from(ids, issueId => ({ issueId, userId: user.id })))
      .onConflictDoUpdate({ target: [issueEntitlements.userId, issueEntitlements.issueId], set: { revokedAt: null, grantedAt: new Date() } });
  });
}
