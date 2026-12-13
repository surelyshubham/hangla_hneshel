# Live Admin and Customer QA Report

**13 December 2026, India time**

Playwright exercised 25 workflows on the live Hangla site. **17 passed, 6 failed, and 2 were blocked.** I used a desktop administrator, a mobile signed-in reader, and a signed-out visitor. I entered temporary content through the admin screens and checked the results on the public site or customer panel. I used temporary access fixtures to test reading rights. The audit took no payment and sent no customer email. [Live site](https://www.hanglamagazine.com)

## What needs attention

| Workflow | Result | What happened |
| --- | --- | --- |
| Subscription purchase | Fail | A test monthly package and its edited price appeared on the subscription page. The page still says purchase is unavailable and offers no checkout action. The current six- and twelve-month packages are also visible without checkout. |
| Editing details of an existing parent magazine | Fail | The Magazines page can create and publish a magazine. Its existing rows expose a publication control and lack a details editor. |
| Admin overview and metrics | Fail | The dashboard shows content counts. It has no transaction totals, paid-customer count, new-user count, active-membership count, or reporting period controls. |
| Admin Readers | Fail | The route is a placeholder with no reader rows, search, or account details. |
| Admin Subscriptions | Fail | The route is a placeholder with no membership rows, status, expiry, or payment references. |
| Admin Payments table and filters | Fail | Existing orders appear as a list. Staff have no table columns, search, pagination, or period and environment filters for those records. |
| New-issue and revision email | Blocked | The current publication flow exposes no subscriber notice action or dispatch. The implementation plan defines which publications, revisions, and active readers qualify. |
| Booking deposit and admin approval | Blocked | The event was visible to the test reader. This new QA reader was outside the configured booking sandbox tester list, so the audit did not submit a deposit or change a reservation. |

## What passed

| Workflow | Live evidence |
| --- | --- |
| Admin and reader login | The temporary administrator and the mobile reader both signed in through the normal form. |
| Admin payment records | The admin page loaded existing order records. Receipt resend was outside this check. |
| Subscription plan management | I added a one-month plan at ₹123, edited it to ₹127, and verified the new price on the public page. Disabling the plan removed the offer. |
| Magazine creation and publication | I created a parent magazine from admin and published an issue under it. The public catalogue displayed the issue. |
| Issue PDF upload and preview | I uploaded a five-page PDF. Page four rendered for a signed-out visitor, and page five stayed locked. |
| Issue details without a PDF upload | I edited the issue name and price with the file field empty. The catalogue updated, and a checksum comparison confirmed the PDF bytes stayed identical. |
| Issue cover and replacement PDF | I replaced the test PDF with a six-page file and saved a cover independently. The live catalogue displayed the cover. |
| Reader library and paid page | A temporary individual entitlement made the same issue appear in the mobile library and let the reader open page five. This tested reading access using a fixture. |
| Active and expired membership | A temporary active membership opened page five of an existing premium issue. Expiring it removed the issue from the mobile library and locked that page again. This tested subscription access using a fixture. |
| Blog category | A category created from admin appeared as a filter on the public Stories page. |
| Rich text, English slug, and blog publication | The form rejected a Bangla slug. With a valid English slug, the published story appeared in its category and preserved the bold test text. |
| About page | An admin summary edit reached the live About page. I then verified the previous text after restoration. |
| Homepage slider | A test image and title appeared on the homepage. I removed the slide from admin. |
| Advertisements | I uploaded and activated a banner. It appeared on the public catalogue and in the signed-in mobile library. I then switched it off. |
| Menu and submenu | I created two entries, nested one under the other using the menu builder, and opened the saved submenu on desktop and mobile. |
| Restaurant listing and price | A restaurant created in admin appeared in the signed-in customer list with its per-event price. |
| Private time and scheduled pop-up | A private slot appeared in the restaurant’s customer calendar, and a scheduled event appeared in the mobile reader’s Events list. |

## Usability and next phase

- Issue metadata already saves independently. Discoverability is the issue on that screen. The existing list sits below the new PDF form, and the same collapsed editor presents details, PDF replacement, and cover upload. Its label makes a new PDF look like part of every change.
- The reader can open eligible issues. The plain library list gives little context about what was bought, what came with a subscription, or where to continue after login. The plan puts those actions in the library and gives payment history a proper table.
- Fix editing and then complete membership checkout, subscriber emails, and admin reporting. Preserve the existing accounts, issues, bookings, and payments. [Implementation plan](./2026-12-13-magazine-subscriptions-and-panels.md)

## Cleanup

The temporary content, accounts, login sessions, and access fixtures were removed. Shared content was restored. This audit exercised the current deployment and produced the implementation plan and QA report.

## Subscription release recheck

| Workflow | Result | Evidence |
| --- | --- | --- |
| Administrator configures a shorter online plan | Pass | An isolated Playwright administrator created a three-month plan, edited its price, and saw the new price on the public page. The print term selector offered 12 months. |
| Annual online checkout and access | Pass | The isolated mobile checkout preserved the plan through login, used the ₹599 quote, and showed the active membership in the reader account. A repeated payment callback created one access grant. |
| Annual print checkout and dispatch | Pass | The isolated mobile checkout took a postal address and used the ₹1,699 total. The order had no connected reader or digital entitlement. The print admin recorded dispatch and the simulated Brevo endpoint accepted the notice. |
| Admin reporting | Pass | The sandbox dashboard opened. The Readers, Subscriptions, and Payments tables found the test purchase records by email. Exact metric reconciliation across all date boundaries remains pending. |
| Issue details and subscriber notices | Pass | The administrator saved issue details without a PDF, uploaded a PDF separately, published, then replaced and announced the revised PDF. The active reader received one simulated notice per version and could load page five. Page five returned 403 for the print guest. |
| Live offers, postal checkout, and preview | Pass | The public deployment showed the two annual offers at 1440 px and 390 px. Login and registration kept the selected online package. Guest print checkout opened on Cashfree's actual sandbox domain with ₹1,699 in the order summary. The browser submitted no payment. The public PDF still served page four and blocked page five. |
| Real subscriber email delivery | Pending | The release notice uses Brevo sandbox. The browser replay used a simulated provider and confirms the request and deduplication. |
