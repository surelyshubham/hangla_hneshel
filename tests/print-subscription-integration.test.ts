import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { test } from "node:test";

test("paid guest print orders keep postage in the total and grant no digital membership", {
  skip: process.env.PAYMENT_INTEGRATION_TEST !== "1",
}, async () => {
  const origin = "http://127.0.0.1:3006";
  Object.assign(process.env, {
    BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: "test-only-print-subscription-secret",
    CASHFREE_APP_ID: "test-id", CASHFREE_SECRET_KEY: "test-secret", CASHFREE_ENV: "sandbox",
    ENABLE_CASHFREE_CHECKOUT: "true", ENABLE_CASHFREE_SUBSCRIPTIONS: "true",
    BREVO_API_KEY: "test-only", BREVO_SENDER_EMAIL: "sender@example.invalid", ISSUE_RECEIPT_EMAIL_SANDBOX: "true",
  });
  const { db } = await import("../src/db");
  assert.ok(db);
  const { authUser } = await import("../src/db/auth-schema");
  const { paymentOrders, printDeliveries, subscriptionPlans, subscriptions } = await import("../src/db/schema");
  const { eq } = await import("drizzle-orm");
  const { POST: checkout } = await import("../src/app/api/checkout/route");
  const { POST: webhook } = await import("../src/app/api/cashfree/webhook/route");
  const { getGuestIssueReceipt, claimGuestIssueOrders } = await import("../src/lib/guest-issue-orders");
  const planId = randomUUID(), attemptId = randomUUID(), userId = randomUUID();
  const email = `print-${attemptId}@example.invalid`;
  let orderId = "", returnUrl = "", emails = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const target = String(input);
    if (target === "https://api.brevo.com/v3/smtp/email") {
      const message = JSON.parse(String(init?.body));
      assert.equal(message.to[0].email, email);
      assert.match(message.textContent, /জিএসটি ও ডাক খরচসহ/);
      assert.doesNotMatch(message.textContent, /\/login|\/register|\/account/);
      emails++;
      return Response.json({ messageId: "print-receipt" });
    }
    if (init?.method === "POST") {
      const order = JSON.parse(String(init.body));
      assert.equal(order.order_amount, 1699);
      orderId = order.order_id.slice(3);
      returnUrl = order.order_meta.return_url;
      return Response.json({ order_status: "ACTIVE", payment_session_id: "print-checkout-session" });
    }
    return Response.json({ order_id: `hh_${orderId}`, order_status: "PAID", order_amount: 1699, order_currency: "INR" });
  };
  const request = (overrides: Record<string, unknown> = {}) => new Request(`${origin}/api/checkout`, {
    method: "POST", headers: { origin, "content-type": "application/json", "x-vercel-forwarded-for": `2001:db8:${attemptId.slice(0, 4)}::2` },
    body: JSON.stringify({ kind: "print_plan", id: planId, phone: "9876543210", email, attemptId, quotedPrice: 169900,
      recipient: "Print test", address: "Test address", city: "Kolkata", state: "West Bengal", pin: "700001", ...overrides }),
  });
  try {
    await db.insert(authUser).values({ id: userId, name: "Print test", email, emailVerified: true });
    await db.insert(subscriptionPlans).values({ id: planId, title: "Print test", format: "print", durationMonths: 12, priceInPaisa: 169900, active: true });
    assert.equal((await checkout(request({ pin: "0" }))).status, 400);
    assert.equal((await checkout(request({ quotedPrice: 100 }))).status, 409);
    assert.equal((await checkout(request())).status, 200);
    const receiptUrl = new URL(returnUrl);
    const key = receiptUrl.searchParams.get("key")!;
    assert.equal((await getGuestIssueReceipt(orderId, key))?.status, "pending");
    const [address] = await db.select().from(printDeliveries).where(eq(printDeliveries.orderId, orderId));
    assert.equal(address.pin, "700001");
    await db.update(subscriptionPlans).set({ priceInPaisa: 180000 }).where(eq(subscriptionPlans.id, planId));
    const body = JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: `hh_${orderId}` } } });
    const timestamp = "1700000000";
    const signature = createHmac("sha256", "test-secret").update(timestamp + body).digest("base64");
    const callback = () => new Request(`${origin}/api/cashfree/webhook`, { method: "POST", body,
      headers: { "x-webhook-timestamp": timestamp, "x-webhook-signature": signature } });
    assert.equal((await webhook(callback())).status, 200);
    assert.equal((await webhook(callback())).status, 200);
    assert.equal(emails, 1);
    const [paid] = await db.select().from(paymentOrders).where(eq(paymentOrders.id, orderId));
    assert.equal(paid.status, "paid");
    assert.equal(paid.amountPaisa, 169900);
    assert.deepEqual([paid.userId, paid.guestEmail], [null, email]);
    await claimGuestIssueOrders({ id: userId, email, emailVerified: true });
    assert.equal((await db.select().from(subscriptions).where(eq(subscriptions.userId, userId))).length, 0);
  } finally {
    globalThis.fetch = realFetch;
    await db.delete(paymentOrders).where(eq(paymentOrders.planId, planId));
    await db.delete(subscriptionPlans).where(eq(subscriptionPlans.id, planId));
    await db.delete(authUser).where(eq(authUser.id, userId));
  }
});
