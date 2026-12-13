# Magazine Subscriptions and Panels Implementation Plan

**Goal**  Make magazine subscriptions purchasable in the Cashfree sandbox, tell active subscribers when an issue is ready, and give staff and readers panels they can use on mobile and desktop.

**Architecture**  Keep the existing Next.js and PostgreSQL application on Vercel and Neon. Build on the existing issue, payment, subscription, and Brevo flows. Deliver catalogue editing, membership, notifications, and reporting as separately verifiable changes.

**Spec**  This plan extends the reader and payment requirements in [PLAN.md](../../../PLAN.md) and the current deployment behavior in [HANDOFF.md](../../../HANDOFF.md).

## Decisions

- Start with fixed-term packages paid once in Cashfree Hosted Checkout. The administrator sets the title, format, allowed duration, final price, and availability. Each online package includes all published premium issues during its active term. A paid online renewal adds the purchased period to a membership that is still active. [Cashfree Hosted Checkout](https://www.cashfree.com/docs/payments/online/web/redirect)
- A print purchase checks out as a guest, collects an Indian postal address, and creates a print fulfillment record. Its confirmation goes to the purchase email. The administrator can review paid print orders and record dispatch and optional tracking per issue. Only online memberships grant portal access or qualify for digital issue notices.
- Keep individual issue purchases available. Readers retain those purchases after membership expiry. Keep the existing four-page default, per-issue preview settings, account verification, and reader-only PDF delivery.
- Scope the reset to the panels and their workflows. Retain existing reader accounts, PDFs, URLs, bookings, payment history, and the working guest issue checkout. Apply additive migrations before turning on a feature.
- Use Bangla labels, existing brand typography, INR amounts calculated in paise, and Asia/Kolkata date boundaries for dashboard reports. Keep Cashfree in sandbox for acceptance testing. Keep release-notice delivery in Brevo sandbox until an approved test recipient has checked the copy and links.

| Format | Term | Starting price | Initial availability |
| --- | --- | --- | --- |
| Online | 1 month | Admin sets the GST-inclusive price | Draft until priced and published |
| Online | 3 months | Admin sets the GST-inclusive price | Draft until priced and published |
| Online | 6 months | Admin sets the GST-inclusive price | Draft until priced and published |
| Online | 12 months | ₹599 including GST | Available in Cashfree sandbox |
| Print | 12 months | ₹1,699 including GST and postage | Available in Cashfree sandbox |

The listed price is the checkout total. Print has no separate delivery charge. The sandbox receipt carries the confirmed total and package details. A production tax invoice needs verified merchant registration details and applicable rates for the two formats. [CGST Rules on inclusive pricing](https://cbic-gst.gov.in/pdf/24092021-CGST-Rules-2017-Part-A-Rules.pdf#page=34)

## Baseline before the update

- The live subscription page displays six- and twelve-month plans at desktop and mobile widths. Both show checkout as unavailable. The live catalogue still offers the individual-issue checkout. A signed-out visit to the library sends readers to login with a generic account return.
- The issue editor puts title, pricing, file replacement, and cover upload inside one collapsed section below the new upload form. Playwright edited a live test issue’s name and price with the file field empty. The public catalogue showed the change and the saved PDF checksum matched. The parent-magazine page offers creation and publication controls. It has no details editor for an existing magazine.
- The admin overview currently counts published magazines, published blog posts, and blog drafts. Payments are a list of recent orders. Readers and Subscriptions link to placeholder screens. The reader library and payment history are plain lists, and the membership page exposes status and expiry with little context.
- See the [live admin and customer QA report](./2026-12-13-live-admin-customer-qa.md) for the workflow-level results and test limits.

## 1. Make catalogue edits easy to find and safe to save

**Files**  `src/app/admin/issues/page.tsx`, `src/app/admin/issues/issue-form.tsx`, `src/app/admin/issues/actions.ts`, `src/app/admin/magazines/page.tsx`, and `src/app/admin/actions.ts`.

- [ ] Record Playwright cases in `tests/e2e/catalogue-admin.spec.ts` for finding an issue, editing an existing parent magazine, and saving an issue title and price without selecting a PDF. Assert that the updated values survive a reload and that the issue ID, current PDF checksum, and existing entitlements match their prior values.
- [ ] Put the issues table first. Give each row a visible **তথ্য সম্পাদনা** action and show title, parent magazine, issue status, price, saved PDF page count, and preview count. Place **নতুন সংখ্যা** above the table as an action. Add search and status filters. Keep headers and action names accessible on mobile.
- [ ] Split **তথ্য সম্পাদনা**, **PDF বদলান**, and **প্রচ্ছদ বদলান** into separate actions. The details form saves title, issue number, parent, premium access, price, and preview. Enable saving draft details before PDF upload. The replacement form validates and saves the new PDF atomically, keeps the existing issue link and access, and reports whether the preview count needs adjustment. Provide a details editor on the parent-magazine screen with stable public links.
- [ ] Pass the metadata-only, replacement-failure, and publish-validation cases on desktop and mobile. Verify that an older draft with incomplete PDF metadata remains editable, and require a readable PDF before publishing.

## 2. Open membership checkout and rebuild the reader panel

**Files**  `src/app/admin/plans`, `src/app/subscribe/page.tsx`, `src/lib/cashfree.ts`, `src/app/api/checkout/route.ts`, `src/app/api/cashfree/webhook/route.ts`, `src/lib/reader-access.ts`, `src/lib/issue-queries.ts`, `src/app/account`, and `src/db/schema.ts`.

- [ ] Record Playwright cases in `tests/e2e/membership-reader.spec.ts` for editing and disabling a plan, choosing a plan before sign-in, paying once, seeing it under the account, reading the fifth page of a newly published issue, and renewing an active package. Use a fixed test clock for start and expiry boundaries.
- [ ] Give plans a table with plan name, format, duration, GST-inclusive price, availability, and Edit. Show coverage, term, total price, and a clear purchase action on the public plans page. Keep the selected online plan through login, registration, and email verification. Let print customers pay as guests using a name, email, phone number, and postal address. Enable plan checkout with an explicit sandbox configuration, independently of issue checkout.
- [ ] Save the selected format, price, and duration on the server order. Apply the online grant or activate print fulfillment only after verified Cashfree confirmation. Record the paid order reference on each grant and reuse it to prevent duplicates. Use the Brevo receipt flow for both package types, with format-specific access or delivery instructions. Give print fulfillment a paid-order table, shipping details, and per-issue dispatch tracking.
- [ ] Make **আমার সংগ্রহ** the reader’s main reading screen. Distinguish an individually purchased issue from one included in a current membership. Show the latest eligible issue with **পড়ুন**, then show membership name, active dates, renewal action, and payment history in dedicated sections. Preserve the intended reader or library destination through login. Use native table headings for payment history and grouped navigation on mobile.
- [ ] Pass the paid, declined, expired, renewed, and repeated-webhook cases. Verify that individual purchases still open after an expired membership and that the existing issue checkout still reaches Cashfree.

## 3. Email active subscribers when an issue is published or revised

**Files**  `src/app/admin/issues/actions.ts`, `src/app/admin/magazines/magazine-status-form.tsx`, `src/db/schema.ts`, `src/lib/brevo.ts`, and a new `src/lib/issue-notices.ts` for publication events, recipient eligibility, and delivery status.

- [ ] Record `tests/e2e/subscriber-notices.spec.ts` around a first publication, a draft upload, a metadata-only edit, a changed PDF, a repeated publish, and a failed delivery retry. Seed active, expired, revoked, overlapping, and unverified recipients.
- [ ] Queue a notice when a readable issue first becomes public. Cover the path where publishing its parent magazine makes it public. After a published PDF is replaced, make **পাঠকদের জানান** an explicit action for a meaningful revision. Record the publication or PDF content version. Initialize existing publications as the baseline so the rollout creates messages only for new publication events.
- [ ] Select verified readers whose memberships cover that issue and are active at publication. Recheck eligibility before sending. Deduplicate by issue event and reader, and send each buyer a link to the signed-in reader or My Library. Send the issue title and whether this is a new or revised edition. Keep the magazine file in the reader. Store pending and accepted delivery states and give the administrator a retry action. Reuse Brevo idempotency as an additional guard when retrying a batch. [Brevo idempotency](https://developers.brevo.com/docs/heterogenous-versions-batch-emails)
- [ ] Pass eligibility, double-click, concurrent publish, retry, and link-return tests. Confirm that an active subscriber who opens the email can read the new issue without another purchase.

## 4. Add the operating dashboard and searchable admin tables

**Files**  `src/app/admin/page.tsx`, `src/app/admin/payments/page.tsx`, new named `/admin/readers` and `/admin/subscriptions` pages, `src/app/admin/layout.tsx`, `src/db/schema.ts`, and new reporting queries in `src/lib/admin-reporting.ts`.

| Measure | How to count it |
| --- | --- |
| Transactions and collections | Count verified paid orders and sum their actual paid amounts by paid date. Show magazine sales, membership sales, and pop-up deposits as separate totals. Show pending and failed orders in the table. |
| Paid customers | Count distinct purchasers of magazines or memberships in the selected period. Show registered purchasers and unclaimed guests. Collapse a paid guest into the matching account when the purchase is claimed. |
| New users | Count new reader registrations by account creation date. Show verified registrations separately and exclude staff accounts. |
| Active subscriptions | Count distinct readers whose valid memberships are active at the displayed as-of time. Show the number ending in the next 30 days. |
| Refunds | Show confirmed refunds by refund date and calculate net cash collections for the period. Show booking deposits separately from magazine revenue. |

- [ ] Record cases in `tests/e2e/admin-reporting.spec.ts` with known paid, pending, refunded, sandbox, production, unclaimed guest, and staff fixtures. Assert the exact amounts and counts for a date range spanning an India-time midnight and verify that editor and reader roles cannot see the reports.
- [ ] Record checkout environment on new orders. Use proven provider data for historical classification and display unclassified rows as **অজানা**. Exclude sandbox and unclassified amounts from production revenue. Provide Today, Last 7 days, Last 30 days, and custom range, with a payment environment filter.
- [ ] Replace placeholder links with working Readers and Subscriptions tables. Give Payments columns for date, order, reader or guest, type, amount, status, environment, and receipt status. Give Readers columns for registration date, email, verification, paid status, and membership status. Give Subscriptions columns for reader, package, starts, ends, payment reference, and status. Provide pagination, search, and appropriate filters. Organize sidebar navigation by content, sales, and operations.
- [ ] Pass table, filter, drill-down, empty-state, and role tests on desktop and mobile. Compare the displayed totals to the fixture ledger. Check that late refunds and guest purchase claims do not distort the totals.

## 5. Release with end-to-end browser evidence

**Files**  `playwright.config.ts`, `tests/e2e`, `HANDOFF.md`, and a dated QA report alongside this plan.

- [ ] Run the Playwright suite at desktop and mobile widths with temporary fixtures. Use named screen controls, assert saved states after reload, and capture a trace and screenshot for failures. Record which cases use a live provider and which use isolated test data. [Playwright locators](https://playwright.dev/docs/locators), [Playwright Trace Viewer](https://playwright.dev/docs/trace-viewer)
- [ ] On a Vercel preview, take one issue payment and one membership payment through Cashfree sandbox. Check pending, paid, receipt, guest issue claim, membership access, and admin reporting against the same orders. Check the subscriber notice through Brevo with an approved test recipient.
- [ ] Verify the live domain after each deployment. Check catalogue, four-page preview, guest issue checkout, registration, membership, reader history, and admin table access. Record every exercised journey as Pass, Fail, or Blocked. Keep a list of temporary records and remove or restore them after the audit.

## Review focus

- An older issue with an incomplete upload can save metadata. It cannot become public until the reader file is ready.
- A paid buyer who also has a membership can still open the purchased issue after the membership expires.
- Retrying a callback or publication sends no duplicate access grant or release notice.
- Current plan edits leave historical orders and granted membership dates intact.
- Production revenue excludes test money and the dashboard tells staff which older rows need reconciliation.

## Implementation on 13 December 2026

- Applied the two subscription migrations to the main Neon database. It has two available yearly plans at ₹599 online and ₹1,699 print. The three shorter online plans are unpriced drafts.
- Administrators can set the inclusive price, name, format, term, and availability in **সাবস্ক্রিপশন প্ল্যান**. Paid print orders have a postal fulfillment queue, and online memberships appear in the reader account. Current plan edits preserve amounts and terms already recorded on orders.
- The release contains separate issue details, PDF, and cover controls, searchable commerce tables, and first-publication and revision notices for active online members. Cashfree remains in sandbox, and issue email requests default to Brevo sandbox.
- The 29 automated tests passed on an isolated Neon database, including amount verification, repeat webhooks, print without reader access, individual issue purchases, and booking deposits and refunds. Playwright verified the two annual offers and guest print checkout on the main domain. The [QA report](./2026-12-13-live-admin-customer-qa.md#subscription-release-recheck) records which checks used the main domain, hosted sandbox, and simulated providers. A production tax invoice and real subscriber email delivery require separate acceptance.
