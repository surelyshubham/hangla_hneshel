import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3000").origin;
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL || "msedge" });
try {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(`${origin}/subscribe`);
  const printCheckout = await page.locator('a[href^="/checkout/print_plan/"]').first().getAttribute("href", { timeout: 8000 });
  const routes = [
    ["/register", "form.registration-form"],
    ["/login", "form.content-form"],
    [printCheckout, "form.content-form"],
  ];
  for (const [path, selector] of routes) {
    const response = await page.goto(new URL(path, origin).href);
    assert.equal(response?.status(), 200, path);
    const form = page.locator(selector);
    assert.equal(await form.getAttribute("method"), "post", `${path} must never fall back to GET`);
    assert.ok(await form.locator('button[type="submit"]').isDisabled(), `${path} must wait for the submit handler`);
    console.log(`${path} stays protected before JavaScript loads`);
  }
} finally {
  await browser.close();
}
