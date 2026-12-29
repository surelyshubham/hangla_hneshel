import assert from "node:assert/strict";
import { test } from "node:test";
import { editorialDateRange, editorialTimeInput, parseEditorialTime } from "../src/lib/editorial-dates";

test("a publication time is interpreted in India and round-trips in the editor", () => {
  const due = parseEditorialTime("2028-02-29T00:15");
  assert.equal(due?.toISOString(), "2028-02-28T18:45:00.000Z");
  assert.equal(due && editorialTimeInput(due), "2028-02-29T00:15");
  assert.equal(parseEditorialTime("2027-02-29T00:15"), null);
  assert.equal(parseEditorialTime("2028-02-29T24:15"), null);
});

test("day and month filters use half-open India time boundaries", () => {
  const day = editorialDateRange("2028-02-29", "2027-12");
  assert.equal(day?.month, "");
  assert.equal(day?.start.toISOString(), "2028-02-28T18:30:00.000Z");
  assert.equal(day?.end.toISOString(), "2028-02-29T18:30:00.000Z");
  const month = editorialDateRange("", "2026-12");
  assert.equal(month?.start.toISOString(), "2026-11-30T18:30:00.000Z");
  assert.equal(month?.end.toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(editorialDateRange("2027-02-29", "2028-13"), undefined);
});
