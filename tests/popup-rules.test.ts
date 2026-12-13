import assert from "node:assert/strict";
import { test } from "node:test";
import { bookingDateInIndia, bookingDepositPaisa, bookingRefundPaisa, normalizePopupPhone, parsePopupLocalTime, popupPrice } from "../src/lib/popup-rules";

test("the calendar interprets venue times in India and rejects invalid dates", () => {
  assert.equal(parsePopupLocalTime("2027-01-15T18:30")?.toISOString(), "2027-01-15T13:00:00.000Z");
  assert.equal(parsePopupLocalTime("2027-02-30T18:30"), null);
  assert.equal(parsePopupLocalTime("2027-01-15T24:00"), null);
  assert.equal(parsePopupLocalTime("2027-01-15T18:30Z"), null);
});

test("private bookings use the venue's price unit and scheduled events charge per seat", () => {
  assert.deepEqual(popupPrice("private", "event", 65000, 10000, 4), {
    totalInPaisa: 65000, depositInPaisa: 10000,
  });
  assert.deepEqual(popupPrice("private", "guest", 20000, 10000, 4), {
    totalInPaisa: 80000, depositInPaisa: 10000,
  });
  assert.deepEqual(popupPrice("event", "event", 20000, 10000, 4), {
    totalInPaisa: 80000, depositInPaisa: 40000,
  });
  assert.deepEqual(popupPrice("private", "event", 4000, 10000, 1), {
    totalInPaisa: 4000, depositInPaisa: 4000,
  });
});

test("Bangla and country-prefixed booking phone numbers normalize for Cashfree", () => {
  assert.equal(normalizePopupPhone("+91 ৯৯৯৯৯ ৯৯৯৯৯"), "9999999999");
  assert.equal(normalizePopupPhone("987654321"), null);
  assert.equal(normalizePopupPhone("12345abc67890"), null);
});

test("approval workflow charges one ₹99 deposit per booking and preserves refunds with an approved fee", () => {
  assert.equal(popupPrice("event", "guest", 49900, bookingDepositPaisa, 6, true).depositInPaisa, 9900);
  assert.equal(popupPrice("event", "guest", 49900, bookingDepositPaisa, 1, true).depositInPaisa, 9900);
  assert.equal(popupPrice("private", "guest", 75000, bookingDepositPaisa, 4, true).depositInPaisa, 9900);
  assert.equal(bookingRefundPaisa(10100, 9900, "customer"), 9900);
  assert.equal(bookingRefundPaisa(10100, 9900, "merchant"), 10100);
});

test("same-day booking conflicts use midnight in India", () => {
  assert.equal(bookingDateInIndia(new Date("2026-12-19T18:29:59Z")), "2026-12-19");
  assert.equal(bookingDateInIndia(new Date("2026-12-19T18:30:00Z")), "2026-12-20");
});
