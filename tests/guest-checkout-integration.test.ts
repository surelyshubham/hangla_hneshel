import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { test } from "node:test";

test("guest issue checkout opens Cashfree and grants a paid issue only to its verified email", {
  skip: process.env.PAYMENT_INTEGRATION_TEST !== "1",
}, async () => {
  const origin = "http://127.0.0.1:3006";
  Object.assign(process.env, {
    BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: "test-only-secret-for-checkout-integration",
    ENABLE_CASHFREE_CHECKOUT: "true", ENABLE_GUEST_ISSUE_CHECKOUT: "true",
    CASHFREE_APP_ID: "test-id", CASHFREE_SECRET_KEY: "test-secret", CASHFREE_ENV: "sandbox",
    BREVO_API_KEY: "test-only", BREVO_SENDER_EMAIL: "sender@example.invalid", ISSUE_RECEIPT_EMAIL_SANDBOX: "true",
    POPUP_SANDBOX_TEST_EMAILS: "someone-else@example.invalid",
  });
  const { db } = await import("../src/db");
  assert.ok(db);
  const { authUser } = await import("../src/db/auth-schema");
  const { issues, issueEntitlements, issuePdfs, magazines, paymentOrders } = await import("../src/db/schema");
  const { eq } = await import("drizzle-orm");
  const { POST: checkout } = await import("../src/app/api/checkout/route");
  const { POST: webhook } = await import("../src/app/api/cashfree/webhook/route");
  const { getGuestIssueReceipt, claimGuestIssueOrders } = await import("../src/lib/guest-issue-orders");
  const magazineId = randomUUID(), issueId = randomUUID(), attemptId = randomUUID();
  const user = { id: randomUUID(), email: `${attemptId}@example.invalid`, name: "Guest test", emailVerified: true };
  const otherEmail = { ...user, email: "someone-else@example.invalid" };
  const headers = { origin, "content-type": "application/json", "x-vercel-forwarded-for": `2001:db8:${issueId.slice(0, 4)}:${issueId.slice(4, 8)}::1` };
  const request = () => new Request(`${origin}/api/checkout`, { method: "POST", headers,
    body: JSON.stringify({ kind: "issue", id: issueId, phone: "9876543210", email: user.email.toUpperCase(), attemptId, amount: 9 }),
  });
  const originalFetch = globalThis.fetch;
  let externalId = "", returnUrl = "", receiptEmails = 0;
  globalThis.fetch = async (url, init) => {
    if (String(url) === "https://api.brevo.com/v3/smtp/email") {
      const email = JSON.parse(String(init?.body));
      assert.equal(email.to[0].email, user.email);
      assert.equal(email.headers.idempotencyKey, externalId.slice(3));
      assert.match(email.textContent, /পরীক্ষামূলক ইনভয়েস/);
      assert.match(email.textContent, /\/register\?next=%2Faccount%2Flibrary/);
      assert.equal(email.attachment, undefined);
      receiptEmails++;
      return Response.json({ messageId: "test-receipt" });
    }
    if (init?.method === "POST") {
      const order = JSON.parse(String(init.body));
      assert.equal(order.order_amount, 1);
      assert.equal(order.customer_details.customer_email, user.email);
      if (externalId) assert.equal(order.order_id, externalId);
      externalId = order.order_id;
      returnUrl = order.order_meta.return_url;
      return Response.json({ order_status: "ACTIVE", payment_session_id: "sandbox-session" });
    }
    return Response.json({ order_id: externalId, order_status: "PAID", order_amount: 1, order_currency: "INR" });
  };
  try {
    await db.insert(authUser).values(user);
    await db.insert(magazines).values({ id: magazineId, title: "Guest test", slug: magazineId, status: "published" });
    await db.insert(issues).values({ id: issueId, magazineId, title: "Guest issue", slug: issueId, issueNumber: 1, pageCount: 8,
      previewPageCount: 4, priceInPaisa: 100, status: "published" });
    await db.insert(issuePdfs).values({ issueId, data: Buffer.from("test fixture") });
    const result = await checkout(request());
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { paymentSessionId: "sandbox-session", mode: "sandbox" });
    assert.equal((await checkout(request())).status, 200);
    const id = externalId.slice(3);
    const receipt = new URL(returnUrl);
    assert.equal(receipt.pathname, `/checkout/receipt/${id}`);
    const key = receipt.searchParams.get("key")!;
    assert.equal(await getGuestIssueReceipt(id, "wrong"), null);
    assert.equal((await getGuestIssueReceipt(id, key))?.status, "pending");
    await claimGuestIssueOrders(user);
    assert.equal((await db.select().from(issueEntitlements).where(eq(issueEntitlements.issueId, issueId))).length, 0);
    const body = JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: externalId } } });
    const timestamp = "1700000000";
    const signature = createHmac("sha256", "test-secret").update(timestamp + body).digest("base64");
    const callback = () => new Request(`${origin}/api/cashfree/webhook`, { method: "POST", body,
      headers: { "x-webhook-timestamp": timestamp, "x-webhook-signature": signature } });
    assert.equal((await webhook(callback())).status, 200);
    assert.equal((await webhook(callback())).status, 200);
    assert.equal(receiptEmails, 1);
    assert.equal((await getGuestIssueReceipt(id, key))?.status, "paid");
    await claimGuestIssueOrders(otherEmail);
    await claimGuestIssueOrders({ ...user, emailVerified: false });
    assert.equal((await db.select().from(issueEntitlements).where(eq(issueEntitlements.issueId, issueId))).length, 0);
    await Promise.all([claimGuestIssueOrders(user), claimGuestIssueOrders(user)]);
    const entitlements = await db.select().from(issueEntitlements).where(eq(issueEntitlements.issueId, issueId));
    assert.deepEqual(entitlements.map(item => item.userId), [user.id]);
    const orders = await db.select().from(paymentOrders).where(eq(paymentOrders.issueId, issueId));
    assert.equal(orders.length, 1);
    assert.equal(orders[0].userId, user.id);
    assert.equal(orders[0].guestEmail, null);
  } finally {
    globalThis.fetch = originalFetch;
    await db.delete(issueEntitlements).where(eq(issueEntitlements.issueId, issueId));
    await db.delete(paymentOrders).where(eq(paymentOrders.issueId, issueId));
    await db.delete(issues).where(eq(issues.id, issueId));
    await db.delete(magazines).where(eq(magazines.id, magazineId));
    await db.delete(authUser).where(eq(authUser.id, user.id));
  }
});
