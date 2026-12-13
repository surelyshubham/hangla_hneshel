import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { chromium, expect } from '@playwright/test';
import postgres from 'postgres';

const base = 'https://hangla-cashfree-sandbox.vercel.app';
const env = parseEnv(readFileSync('.env.cashfree-sandbox.local', 'utf8'));
const url = new URL(env.DATABASE_URL_UNPOOLED);
assert.equal(url.pathname, '/hangla_cashfree_sandbox');
const sql = postgres(url.toString(), { max: 2, connect_timeout: 15 });
const tag = randomBytes(4).toString('hex');
const bnAmount = new Intl.NumberFormat('bn-IN', { currency: 'INR', style: 'currency' });
const readers = ['admin', 'private', 'decline', 'cancel'].map(role => ({ role, id: randomUUID(),
  email: `popup-journey-${role}-${tag}@example.invalid`, password: randomBytes(24).toString('base64url') }));
let venueId;
let browser;
let stage = 'setup';

function log(event, details = {}) { console.log(JSON.stringify({ event, ...details })); }

async function open(page, path) {
  const response = await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 30000 });
  assert.equal(response.status(), 200, path);
  assert.equal(new URL(page.url()).pathname, path.split('?')[0]);
  return response;
}

async function login(page, identity) {
  const start = Date.now();
  await open(page, identity.role === 'admin' ? '/login' : '/login?next=account');
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await page.getByRole('textbox', { name: 'ইমেল', exact: true }).fill(identity.email);
  await page.getByLabel('পাসওয়ার্ড', { exact: true }).fill(identity.password);
  const [result] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === '/api/auth/sign-in/email', { timeout: 15000 }),
    page.getByRole('button', { name: 'লগইন', exact: true }).click(),
  ]);
  assert.equal(result.status(), 200, `Sandbox login returned an error for ${identity.role}`);
  await page.waitForURL(u => u.origin === base && u.pathname === (identity.role === 'admin' ? '/admin' : '/account'),
    { waitUntil: 'domcontentloaded', timeout: 30000 });
  log('login', { role: identity.role, ms: Date.now() - start });
}

async function seed() {
  const { hashPassword } = await import('better-auth/crypto');
  return sql.begin(async tx => {
    for (const identity of readers) {
      const name = `Journey QA ${identity.role} ${tag}`;
      await tx`insert into auth_user(id,name,email,email_verified) values (${identity.id},${name},${identity.email},true)`;
      await tx`insert into auth_account(id,account_id,provider_id,user_id,password) values (${randomUUID()},${identity.id},'credential',${identity.id},${await hashPassword(identity.password)})`;
      if (identity.role === 'admin') await tx`insert into users(auth_user_id,email,display_name,role) values (${identity.id},${identity.email},${name},'administrator')`;
    }
    const [venue] = await tx`insert into restaurants(name,city,address,min_guests,max_guests,price_unit,price_in_paisa,active)
      values (${`Journey QA venue ${tag}`},'কলকাতা','পরীক্ষার জায়গা',4,20,'guest',75000,true) returning id`;
    venueId = venue.id;
    const rows = await tx`insert into popup_slots(restaurant_id,kind,title,starts_at,ends_at,capacity,ticket_price_in_paisa,active) values
      (${venueId},'private',${`Journey private ${tag}`},date_trunc('day',now())+interval '7 days 7 hours',date_trunc('day',now())+interval '7 days 8 hours',1,0,true),
      (${venueId},'event',${`Journey event ${tag}`},date_trunc('day',now())+interval '7 days 10 hours',date_trunc('day',now())+interval '7 days 11 hours',12,49900,true),
      (${venueId},'event',${`Journey cancellation ${tag}`},date_trunc('day',now())+interval '8 days 7 hours',date_trunc('day',now())+interval '8 days 8 hours',12,49900,true)
      returning id,title`;
    return rows;
  });
}

async function prepareBooking(page, slotId, quantity, privateEvent = false) {
  await open(page, `/account/pop-ups/${slotId}`);
  const form = page.locator('form.popup-form');
  await form.locator('[name=partySize]').fill(String(quantity));
  await form.getByLabel('মোবাইল নম্বর').fill('9999999999');
  if (privateEvent) await form.locator('[name=purpose]').fill('পরীক্ষামূলক নৈশভোজ');
  await form.locator('[name=acceptTerms]').check();
  await expect(form.getByText(`এখন অগ্রিম ${bnAmount.format(99)}`, { exact: true })).toBeVisible();
  return form.getByRole('button', { name: 'অগ্রিম দিন ও অনুরোধ পাঠান' });
}

async function submitBooking(page, slotId, quantity, privateEvent = false) {
  await (await prepareBooking(page, slotId, quantity, privateEvent)).click();
  await page.waitForURL(u => u.pathname.startsWith('/checkout/popup/'));
  return new URL(page.url()).pathname.split('/').at(-1);
}

async function pay(page, id) {
  await open(page, `/checkout/popup/${id}`);
  const paymentButton = page.getByRole('button', { name: 'পেমেন্টে যান', exact: true });
  await expect(paymentButton).toBeEnabled({ timeout: 15000 });
  const checkout = new Promise((resolve, reject) => {
    void page.route(base + '/api/checkout', async route => {
      try {
        const response = await route.fetch();
        assert.equal(response.status(), 200);
        const data = await response.json();
        assert.equal(data.mode, 'sandbox');
        await route.fulfill({ response });
        resolve();
      } catch (error) { await route.abort(); reject(error); }
    }, { times: 1 });
  });
  await Promise.all([checkout, paymentButton.click()]);
  await page.waitForURL(u => u.hostname === 'sandbox.cashfree.com' && u.pathname.startsWith('/checkout'), { timeout: 24000 });
  const card = page.getByRole('button').filter({ hasText: /^\s*card\s*$/i });
  try { await card.click({ timeout: 18000 }); }
  catch {
    const frames = await Promise.all(page.frames().map(async frame => ({
      origin: new URL(frame.url()).origin,
      controls: (await frame.getByRole('button').allTextContents()).map(label => label.trim()).slice(0, 15),
      headings: (await frame.getByRole('heading').allTextContents()).map(label => label.trim()).slice(0, 7),
      alert: (await frame.getByRole('alert').allTextContents()).map(label => label.trim()).slice(0, 4),
    })));
    throw new Error(`Hosted test payment did not offer the card option: ${JSON.stringify(frames)}`);
  }
  await page.locator('#cardNumber').fill('4706131211212123');
  await page.locator('#validThrough').fill('0328');
  await page.locator('#cvv').fill('123');
  await page.locator('#cardHolderName').fill('Test');
  await page.getByRole('button', { name: /^proceed to pay$/i }).click();
  const noSave = page.getByRole('button', { name: /^pay without saving the card$/i });
  await noSave.waitFor({ state: 'visible', timeout: 6000 }).then(() => noSave.click(), () => {});
  await page.waitForURL(u => u.hostname === 'payments-test.cashfree.com', { timeout: 24000 });
  await page.locator('#basic-otp').pressSequentially('111000');
  await page.getByText('SUCCESS', { exact: true }).click();
  await page.getByRole('button', { name: /submit/i }).and(page.locator(':enabled')).click();
  await page.waitForURL(u => u.origin === base && u.pathname === '/account/bookings', { timeout: 60000 });
  await expect.poll(async () => {
    const [row] = await sql`select b.status,o.amount_paisa,o.status as payment from popup_bookings b
      join payment_orders o on o.id=b.payment_order_id where b.id=${id}`;
    return row;
  }, { timeout: 50000 }).toEqual({ status: 'pending_approval', amount_paisa: 9900, payment: 'paid' });
  await open(page, '/account/bookings');
  await expect(page.locator(`article[id="${id}"]`).getByText('অনুমোদনের অপেক্ষায়', { exact: true })).toBeVisible();
  log('verified sandbox payment, pending approval', { rupees: 99 });
}

async function decide(page, id, action, replacement = false) {
  await open(page, '/admin/pop-ups');
  const card = page.locator(`[id="booking-${id}"]`);
  await expect(card.getByText(replacement ? 'বুকিং বদলের অনুরোধ' : /অনুমোদনের অপেক্ষায়/).first()).toBeVisible();
  const form = replacement ? card.locator('section form') : card.locator('form.content-form').first();
  if (action === 'decline') await form.locator('[name=reason]').fill('স্যান্ডবক্স বুকিং পরীক্ষা');
  await form.getByRole('button', { name: action === 'approve' ? 'অনুমোদন করুন' : 'প্রত্যাখ্যান করুন', exact: true }).click();
  const expected = action === 'decline' ? 'declined' : replacement ? 'approved' : 'confirmed';
  try {
    await expect.poll(async () => {
      const [row] = replacement
        ? await sql`select status from popup_replacements where booking_id=${id} order by created_at desc limit 1`
        : await sql`select status from popup_bookings where id=${id}`;
      return row?.status;
    }, { timeout: 20000 }).toBe(expected);
  } catch (error) {
    const feedback = (await form.getByRole('status').allTextContents()).join(' ');
    throw new Error(`Admin decision did not reach ${expected}. ${feedback} ${error.message}`);
  }
}

async function verifyRefund(admin, id, reason) {
  const records = () => sql`select amount_paisa,reason,status from popup_refunds where booking_id=${id}`;
  const expected = expect.objectContaining({ amount_paisa: 9900, reason, status: expect.stringMatching(/^(processing|succeeded)$/) });
  await expect.poll(async () => Array.from(await records()), { timeout: 30000 }).toEqual([expected]);
  if ((await records())[0].status === 'processing') {
    await open(admin, '/admin/pop-ups');
    const card = admin.locator(`[id="booking-${id}"]`);
    await card.locator('summary').click();
    await card.getByRole('button', { name: 'ফেরত ও ইমেল যাচাই' }).click();
    await expect(card.getByRole('status')).toContainText('ফেরত ও ইমেলের সর্বশেষ অবস্থা', { timeout: 15000 });
  }
  const [refund] = await records();
  assert.match(refund.status, /^(processing|succeeded)$/);
  log('Cashfree sandbox refund', { rupees: 99, reason, status: refund.status });
  return refund.status;
}

async function verifyReading() {
  const issue = 'baa6554f-b9c5-40d8-8e2f-3ad01d974a96';
  for (const viewport of [{ width: 1366, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    await open(page, '/');
    await expect(page.locator(`a[href="/reader/${issue}"]`).first()).toBeVisible();
    const catalogueStart = Date.now();
    await open(page, '/magazines');
    const card = page.locator('article.issue-card').filter({ has: page.locator(`a[href="/reader/${issue}"]`) });
    await expect(card.locator('.issue-card-cover, .issue-card-placeholder')).toBeVisible();
    const catalogueMs = Date.now() - catalogueStart;
    const readStart = Date.now();
    await card.getByRole('link', { name: /^প্রিভিউ পড়ুন/ }).click();
    await expect(page).toHaveURL(base + `/reader/${issue}`, { timeout: 15000 });
    await expect(page.locator('img[src*="/pages/1"]')).toBeVisible({ timeout: 15000 });
    const pageMs = Date.now() - readStart;
    for (const number of [2, 3, 4, 5]) {
      await page.getByLabel('পৃষ্ঠা নম্বর', { exact: true }).fill(String(number));
      await page.getByRole('button', { name: 'যান', exact: true }).click();
      if (number < 5) await expect(page.locator(`img[src*="/pages/${number}"]`)).toBeVisible({ timeout: 15000 });
    }
    await expect(page.getByRole('heading', { name: 'বাকি পাতাগুলো পড়ুন' })).toBeVisible();
    assert.equal((await page.request.get(`${base}/api/issues/${issue}/pages/5`)).status(), 403);
    await page.getByRole('link', { name: '← ম্যাগাজিনে ফিরুন' }).click();
    await expect(page).toHaveURL(base + '/magazines');
    await open(page, '/subscribe');
    await expect(page.locator('a[href^="/checkout/plan/"]').first()).toBeVisible();
    if (viewport.width > 500) {
      await page.getByRole('link', { name: 'সাবস্ক্রাইব', exact: true }).click();
      await expect(page.locator('.navigation-loading')).toHaveCount(0);
    }
    await page.close();
    log('catalogue, reader, page-five lock and subscription', { width: viewport.width, catalogueMs, pageMs });
  }
}

async function main() {
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    const refundsOnly = process.argv.includes('--refunds-only');
    const capacityOnly = process.argv.includes('--capacity-only');
    stage = 'recorded reading and subscription routes';
    if (!capacityOnly && !refundsOnly && !process.argv.includes('--booking-only')) await verifyReading();
    if (process.argv.includes('--reader-only')) return;
    stage = 'seed dedicated sandbox fixtures';
    const [privateSlot, event, cancellation] = await seed();
    if (capacityOnly) {
      stage = 'concurrent requests for the last available event seat';
      await sql`update popup_slots set capacity=1 where id=${event.id}`;
      const pages = await Promise.all([browser.newPage(), browser.newPage()]);
      await login(pages[0], readers[1]);
      await login(pages[1], readers[2]);
      const buttons = await Promise.all(pages.map(page => prepareBooking(page, event.id, 1)));
      await Promise.all(buttons.map(button => button.click()));
      await expect.poll(() => pages.filter(page => new URL(page.url()).pathname.startsWith('/checkout/popup/')).length,
        { timeout: 20000 }).toBe(1);
      const other = pages.find(page => new URL(page.url()).pathname.startsWith('/account/pop-ups/'));
      await expect(other.getByRole('status')).toContainText('এই সময়ে পর্যাপ্ত আসন নেই।');
      const [booked] = await sql`select count(*)::int as count from popup_bookings where slot_id=${event.id}`;
      assert.equal(booked.count, 1);
      log('last seat allocated to one of two simultaneous requests');
      return;
    }
    const admin = await browser.newPage();
    await login(admin, readers[0]);
    if (!refundsOnly) await verifyPrivateAndReplacement(admin, privateSlot, event);
    stage = 'event booking declined and refunded';
    const declineReader = await browser.newPage();
    await login(declineReader, readers[2]);
    const declined = await submitBooking(declineReader, event.id, 2);
    await pay(declineReader, declined);
    await decide(admin, declined, 'decline');
    const declinedRefund = await verifyRefund(admin, declined, 'admin_declined');
    stage = 'pre-event customer cancellation and refund';
    const cancelReader = await browser.newPage();
    await login(cancelReader, readers[3]);
    const cancelled = await submitBooking(cancelReader, cancellation.id, 1);
    await pay(cancelReader, cancelled);
    await cancelReader.locator(`[id="${cancelled}"]`).getByRole('button', { name: 'বুকিং বাতিল করুন' }).click();
    await cancelReader.getByRole('dialog', { name: 'বুকিং বাতিল করবেন?' }).getByRole('button', { name: 'বাতিল নিশ্চিত করুন' }).click();
    const cancelledRefund = await verifyRefund(admin, cancelled, 'customer_cancelled');
    await open(cancelReader, '/account/history');
    await expect(cancelReader.getByText(/ফেরত (সম্পন্ন|প্রক্রিয়াধীন)/)).toBeVisible();
    const notices = await sql`select n.kind,count(*)::int as queued,count(n.accepted_at)::int as accepted
      from popup_notices n join popup_bookings b on b.id=n.booking_id where b.slot_id in (${event.id},${privateSlot.id},${cancellation.id}) group by n.kind order by n.kind`;
    log('Brevo notices', { notices });
    assert(notices.some(n => n.kind === 'request' && n.queued === (refundsOnly ? 2 : 3)));
    const completedRefunds = [declinedRefund, cancelledRefund].filter(status => status === 'succeeded').length;
    assert((notices.find(n => n.kind === 'refunded')?.queued ?? 0) >= completedRefunds);
    if (process.argv.includes('--require-brevo')) assert(notices.every(n => n.queued === n.accepted), 'Brevo requests were not all accepted');
  } catch (error) {
    console.error(JSON.stringify({ stage, error: error.message.split('\n').slice(0, 8).join(' ').replace(/https?:\/\/\S*session_\S+/g, '[sandbox session]') }));
    process.exitCode = 1;
  } finally {
    await browser?.close();
    if (venueId) await sql.begin(async tx => {
      await tx`update restaurants set active=false where id=${venueId}`;
      await tx`update popup_slots set active=false where restaurant_id=${venueId}`;
      for (const identity of readers) {
        await tx`delete from auth_session where user_id=${identity.id}`;
        await tx`update auth_account set password=null where user_id=${identity.id}`;
      }
    });
    await sql.end({ timeout: 5 });
  }
}

async function verifyPrivateAndReplacement(admin, privateSlot, event) {
  const reader = await browser.newPage({ viewport: { width: 390, height: 844 } });
  stage = 'private booking and approval';
  await login(reader, readers[1]);
  await expect(reader.getByRole('link', { name: 'ফ্রি প্রিভিউ পড়ুন →', exact: true })).toHaveAttribute('href', '/magazines');
  await open(reader, '/account/library');
  await expect(reader.getByRole('link', { name: /ম্যাগাজিন দেখুন/ })).toHaveAttribute('href', '/magazines');
  await open(reader, '/account/restaurants');
  const venueStart = Date.now();
  await reader.getByRole('link', { name: `Journey QA venue ${tag}`, exact: true }).click();
  await expect(reader.getByRole('region', { name: 'বুকিং ক্যালেন্ডার' })).toBeVisible();
  log('restaurant list to calendar', { ms: Date.now() - venueStart });
  const id = await submitBooking(reader, privateSlot.id, 4, true);
  await pay(reader, id);
  await decide(admin, id, 'approve');
  await open(reader, `/account/restaurants/${venueId}`);
  await expect(reader.getByRole('link', { name: 'আমার বুকিং দেখুন', exact: true }).first()).toBeVisible();
  await open(reader, '/account/bookings');
  await expect(reader.locator(`[id="${id}"]`).getByText('বুকিং নিশ্চিত', { exact: true })).toBeVisible();
  stage = 'same-day keep or replace and six-to-five seat journey';
  for (const [size, move] of [[6, 'approve'], [5, 'decline'], [5, 'approve']]) {
    await open(reader, `/account/pop-ups/${event.id}`);
    await expect(reader.getByText('এই তারিখে আপনার বুকিং আছে', { exact: true })).toBeVisible();
    await expect(reader.getByRole('link', { name: 'আমার বুকিং দেখুন', exact: true })).toBeVisible();
    await reader.getByRole('link', { name: 'বুকিং বদলের অনুরোধ করুন', exact: true }).click();
    await reader.locator('[name=partySize]').fill(String(size));
    await reader.getByLabel('মোবাইল নম্বর').fill('9999999999');
    await reader.getByRole('button', { name: 'বুকিং বদলের অনুরোধ পাঠান' }).click();
    await reader.waitForURL(u => u.pathname === '/account/bookings');
    await expect(reader.getByText('বুকিং বদলের অনুরোধ অনুমোদনের অপেক্ষায়।')).toBeVisible();
    await decide(admin, id, move, true);
  }
  const [updated] = await sql`select party_size,deposit_in_paisa,total_in_paisa from popup_bookings where id=${id}`;
  assert.equal(updated.party_size, 5);
  assert.equal(updated.deposit_in_paisa, 9900);
  assert.equal(Number(updated.total_in_paisa), 249500);
  const [orders] = await sql`select count(*)::int as count from payment_orders where user_id=${readers[1].id}`;
  assert.equal(orders.count, 1);
  log('replacement approved, declined and retried; one deposit', { finalSeats: 5 });
}

void main().catch(error => { console.error(error.name); process.exitCode = 1; });
