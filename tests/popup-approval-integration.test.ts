import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq } from "drizzle-orm";

const integration = { skip: process.env.PAYMENT_INTEGRATION_TEST !== "1" };
test("sandbox popup approvals, fee-aware refunds and Brevo dispatch are idempotent", integration, () => verifyPopupLifecycle("sandbox"));
test("live popup approvals route refunds and email by the paid order environment", integration, () => verifyPopupLifecycle("production"));

async function verifyPopupLifecycle(environment: "sandbox" | "production") {
  process.env.CASHFREE_ENV = "sandbox";
  process.env.CASHFREE_APP_ID = "mock-merchant";
  process.env.CASHFREE_SECRET_KEY = "mock-secret";
  process.env.CASHFREE_CATALOGUE_ENV = "production";
  process.env.CASHFREE_CATALOGUE_APP_ID = "mock-live-merchant";
  process.env.CASHFREE_CATALOGUE_SECRET_KEY = "mock-live-secret";
  process.env.CASHFREE_POPUP_ENV = environment;
  process.env.ENABLE_POPUP_DEPOSITS = "true";
  process.env.ENABLE_POPUP_APPROVAL = environment === "sandbox" ? "true" : "false";
  process.env.BREVO_API_KEY = "mock-email";
  process.env.BREVO_SENDER_EMAIL = "sender@example.invalid";
  process.env.BOOKING_ALERT_ADMIN_EMAIL = "admin@example.invalid";
  process.env.BETTER_AUTH_URL = "http://127.0.0.1:3006";
  const { db } = await import("../src/db");
  const { authUser } = await import("../src/db/auth-schema");
  const { users, restaurants, popupSlots, popupBookings, paymentOrders, popupNotices, popupRefunds } = await import("../src/db/schema");
  const { preparePopupPayment, settlePopupOrder } = await import("../src/lib/popup-payments");
  const { availablePopupCapacity, popupApprovalEnabled, popupDepositProviderConfigured } = await import("../src/lib/popup-data");
  const { reviewPopupBooking, cancelReaderPopup } = await import("../src/lib/popup-review");
  const { processPopupNotifications } = await import("../src/lib/popup-refunds");
  assert(db);
  assert.equal(popupApprovalEnabled(), true);
  assert.equal(popupDepositProviderConfigured(), true);
  if (environment === "production") {
    delete process.env.BOOKING_ALERT_ADMIN_EMAIL;
    assert.equal(popupDepositProviderConfigured(), false);
    process.env.BOOKING_ALERT_ADMIN_EMAIL = "admin@example.invalid";
  }

  const buyer = randomUUID();
  const reviewer = randomUUID();
  const venue = randomUUID();
  const slot = randomUUID();
  const fixtures = ["decline", "cancel"].map(mode => ({ mode, booking: randomUUID(), order: randomUUID() }));
  const late = { booking: randomUUID(), order: randomUUID() };
  const newBookingId = randomUUID();
  let newOrderId: string | undefined;
  const providerRefunds = new Map<string, number>();
  const acceptedSubjects: string[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (request, init) => {
    const target = new URL(String(request));
    const body = JSON.parse(String(init?.body ?? "{}"));
    if (target.hostname === "api.brevo.com") {
      assert.equal(body.headers?.["X-Sib-Sandbox"], environment === "sandbox" ? "drop" : undefined);
      acceptedSubjects.push(body.subject);
      return Response.json({ messageId: `test-${acceptedSubjects.length}` }, { status: 201 });
    }
    assert.equal(target.hostname, environment === "sandbox" ? "sandbox.cashfree.com" : "api.cashfree.com");
    assert.equal(new Headers(init?.headers).get("x-client-id"), environment === "sandbox" ? "mock-merchant" : "mock-live-merchant");
    assert.equal(init?.method, "POST");
    const [, order] = target.pathname.match(/\/orders\/(hh_[\da-f-]+)\/refunds$/) ?? [];
    assert(order);
    assert.equal(body.refund_speed, "STANDARD");
    if (environment === "production") assert.equal(body.refund_note, "Hangla pop-up booking deposit refund");
    if (providerRefunds.has(body.refund_id)) assert.equal(providerRefunds.get(body.refund_id), body.refund_amount);
    providerRefunds.set(body.refund_id, body.refund_amount);
    return Response.json({ order_id: order, refund_id: body.refund_id, refund_amount: body.refund_amount,
      refund_currency: "INR", refund_status: "SUCCESS" });
  };

  try {
    await db.insert(authUser).values({ id: buyer, name: "QA reader", email: `${buyer}@example.invalid`, emailVerified: true });
    await db.insert(users).values({ id: reviewer, displayName: "QA admin", email: `${reviewer}@example.invalid`, role: "administrator" });
    await db.insert(restaurants).values({ id: venue, name: "QA venue", city: "Kolkata", address: "QA", maxGuests: 20, priceInPaisa: 30000, active: true });
    const [scheduled] = await db.insert(popupSlots).values({ id: slot, restaurantId: venue, kind: "event", title: "QA event", capacity: 2,
      ticketPriceInPaisa: 30000, startsAt: new Date(Date.now() + 86400000), endsAt: new Date(Date.now() + 90000000), active: true }).returning();

    if (environment === "production") {
      const reader = { id: buyer, email: `${buyer}@example.invalid` };
      await db.insert(popupBookings).values({ id: newBookingId, slotId: slot, userId: buyer, totalInPaisa: 60000,
        status: "awaiting_deposit", holdUntil: new Date(Date.now() + 600000), phone: "9999999999",
        partySize: 2, depositInPaisa: 9900, approvalRequired: true });
      assert.equal(await preparePopupPayment(newBookingId, reader, "sandbox"), null);
      assert.equal(await preparePopupPayment(newBookingId, reader, undefined), null);
      const deposit = await preparePopupPayment(newBookingId, reader, "production");
      newOrderId = deposit?.orderId;
      assert.equal(deposit?.amountPaisa, 9900);
      assert.equal(deposit?.environment, "production");
      assert.equal((await preparePopupPayment(newBookingId, reader, "production"))?.orderId, newOrderId);
      assert.equal(await reviewPopupBooking(newBookingId, reviewer, true, ""), false);
      await cancelReaderPopup(newBookingId, buyer);
    }

    for (const fixture of fixtures) {
      await db.insert(paymentOrders).values({ id: fixture.order, userId: buyer, kind: "popup", title: "QA deposit", amountPaisa: 10100, environment });
      await db.insert(popupBookings).values({ id: fixture.booking, slotId: slot, userId: buyer, paymentOrderId: fixture.order,
        totalInPaisa: 60000, status: "awaiting_deposit", holdUntil: new Date(Date.now() + 600000), phone: "9999999999",
        partySize: 2, depositInPaisa: 9900, gatewayFeeInPaisa: 200, approvalRequired: true });
      assert.deepEqual(await Promise.all([settlePopupOrder(fixture.order, "paid"), settlePopupOrder(fixture.order, "paid")]), [fixture.booking, fixture.booking]);
      const [pending] = await db.select().from(popupBookings).where(eq(popupBookings.id, fixture.booking));
      assert.equal(pending.status, "pending_approval");
      assert.equal(await db.transaction(tx => availablePopupCapacity(tx, scheduled, new Date())), 0);

      if (fixture.mode === "decline") {
        assert.equal(await reviewPopupBooking(fixture.booking, reviewer, false, "QA decline"), true);
        assert.equal(await reviewPopupBooking(fixture.booking, reviewer, false, "Again"), false);
      } else {
        assert.equal(await reviewPopupBooking(fixture.booking, reviewer, true, ""), true);
        assert.equal(await cancelReaderPopup(fixture.booking, randomUUID()), false);
        assert.equal(await cancelReaderPopup(fixture.booking, buyer), true);
        assert.equal(await cancelReaderPopup(fixture.booking, buyer), false);
      }
      assert.equal(await db.transaction(tx => availablePopupCapacity(tx, scheduled, new Date())), 2);

      await Promise.all([processPopupNotifications(fixture.booking), processPopupNotifications(fixture.booking)]);
      const refunds = await db.select().from(popupRefunds).where(eq(popupRefunds.bookingId, fixture.booking));
      assert.equal(refunds.length, 1);
      assert.equal(refunds[0].amountPaisa, fixture.mode === "decline" ? 10100 : 9900);
      assert.equal(refunds[0].status, "succeeded");
      const notices = await db.select().from(popupNotices).where(eq(popupNotices.bookingId, fixture.booking));
      assert.equal(notices.filter(n => n.kind === "request").length, 1);
      assert.equal(notices.length, 3);
      assert(notices.every(n => n.acceptedAt));
    }
    assert.deepEqual([...providerRefunds.values()], [101, 99]);
    assert.equal(acceptedSubjects.length, 6);

    const startsAt = new Date();
    await db.update(popupSlots).set({ startsAt }).where(eq(popupSlots.id, slot));
    await db.insert(paymentOrders).values({ id: late.order, userId: buyer, kind: "popup", title: "QA late deposit", amountPaisa: 10100, environment });
    await db.insert(popupBookings).values({ id: late.booking, slotId: slot, userId: buyer, paymentOrderId: late.order,
      totalInPaisa: 60000, status: "awaiting_deposit", holdUntil: startsAt, phone: "9999999999",
      partySize: 2, depositInPaisa: 9900, gatewayFeeInPaisa: 200, approvalRequired: true });
    assert.equal(await cancelReaderPopup(late.booking, buyer), false);
    assert.equal(await settlePopupOrder(late.order, "paid"), late.booking);
    await processPopupNotifications(late.booking);
    const [expired] = await db.select().from(popupBookings).where(eq(popupBookings.id, late.booking));
    assert.equal(expired.status, "expired");
    const refunds = await db.select().from(popupRefunds).where(eq(popupRefunds.bookingId, late.booking));
    assert.equal(refunds.length, 1);
    assert.equal(refunds[0].reason, "late_payment");
    assert.equal(refunds[0].amountPaisa, 10100);
    assert.equal(refunds[0].status, "succeeded");
  } finally {
    globalThis.fetch = realFetch;
    await db.delete(popupBookings).where(eq(popupBookings.id, newBookingId));
    if (newOrderId) await db.delete(paymentOrders).where(eq(paymentOrders.id, newOrderId));
    for (const fixture of [...fixtures, late]) {
      await db.delete(popupNotices).where(eq(popupNotices.bookingId, fixture.booking));
      await db.delete(popupRefunds).where(eq(popupRefunds.bookingId, fixture.booking));
      await db.delete(popupBookings).where(eq(popupBookings.id, fixture.booking));
      await db.delete(paymentOrders).where(eq(paymentOrders.id, fixture.order));
    }
    await db.delete(popupSlots).where(eq(popupSlots.id, slot));
    await db.delete(restaurants).where(eq(restaurants.id, venue));
    await db.delete(users).where(eq(users.id, reviewer));
    await db.delete(authUser).where(eq(authUser.id, buyer));
  }
}
