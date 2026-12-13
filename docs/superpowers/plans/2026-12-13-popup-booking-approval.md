# Hangla customer journey fixes and booking approval

**Status** 13 December 2026 · implementation plan based on both customer recordings and the agreed booking policy.

The booking approval release is in the separate Vercel and Neon sandbox. See [the handoff](../../../HANDOFF.md#customer-journey-and-booking-approval-sandbox) for the verification results, test commands and remaining provider setup.

Fix the catalogue, reader, navigation, subscription, and booking issues shown in *Hangla Hneshel Test.mp4* (Video 1) and *Hangla Hneshel Test 2.mp4* (Video 2). Build and verify the booking, Cashfree, and Brevo changes in the separate Vercel and Neon sandbox. Track approval, payment, and refund outcomes separately so the customer can tell what happened to both their booking and their money.

## Agreed booking and payment rules

| Situation | Customer outcome |
| --- | --- |
| Submit a private booking or book seats for a scheduled Hangla event | Pay ₹99 per booking, plus any separately disclosed and permitted Cashfree fee. The deposit is the same for one seat or several. |
| Cashfree verifies payment | The request moves to **অনুমোদনের অপেক্ষায়**. The admin gets a Brevo alert and can review the request. |
| Admin approves | The customer sees **বুকিং নিশ্চিত** and gets an approval email. Apply ₹99 toward the final bill and show the remaining balance. |
| Customer cancels before the scheduled start | Return the full ₹99 to the original payment method. Any separately disclosed, permitted non-refundable fee stays excluded. Release the time or seats. |
| Admin declines | Refund the entire amount charged, including any separate fee. Release the time or seats and tell the customer why the request was declined. |
| Customer chooses another slot on the same India-time date | Show the existing booking and offer **বর্তমান বুকিং রাখুন** or **বুকিং বদলের অনুরোধ করুন**. The original stays active until a replacement is approved. |

Show a fee of ₹0 in sandbox unless a permitted customer fee is available and can be quoted before checkout. The Cashfree merchant fee and a fee separately charged to the customer are distinct. Confirm allowed payment methods and the ability to refund the entire charge on decline before configuring a customer fee. [RBI card payment directions](https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=13760&Mode=0&fn=9) · [Cashfree settlement and refund terms](https://www.cashfree.com/tnc/)

Use Cashfree Payment Gateway sandbox to test orders and refunds. Conditional escrow release requires confirmation that Cashfree One Escrow is enabled and that its release and refund rules fit Hangla's account. Use **refundable booking deposit** in checkout copy while that is being verified. [Cashfree One Escrow](https://www.cashfree.com/escrow-account/)

## Build order

### 1. Correct the catalogue and homepage content

Video 1 around **08:38–09:50** shows an unrelated API guide under a published issue and a blank cover in the catalogue.

- [ ] Identify the affected issues in the admin panel. Review their current publication status and replace the test upload with the approved Hangla PDF, title, and cover. Return the affected issue to draft if its approved files are still pending. Keep the remaining catalogue available.
- [ ] Verify that the homepage's latest-issue card and the catalogue card show the correct title and cover and open the matching PDF. Verify that a draft version stays out of public listings.

### 2. Send readers to a real issue and enforce the four-page preview

Video 1 around **07:44–08:02** shows the account's **পড়া শুরু করুন** button opening the demo. The real issue shown later advertises two free preview pages.

- [x] Replace the account's demo CTA with a link to a published issue or a list of real previews. Give readers with an empty library a clear path to browse current issues. Use the demo only where it is explicitly presented as a demo.
- [ ] Set the intended premium launch issues to four free pages through the existing per-issue setting. Verify that a guest and a signed-in reader without access can read pages one through four and that page five is locked both in the reader and on the server. Verify that an entitled reader can open page five and that the chosen cover and PDF continue to match.

### 3. Fix long waits and misleading loading indicators

Video 1 shows waits after sign-in, on the restaurant listing at **03:35–04:45**, opening the PDF at **08:44–09:20**, and returning to the catalogue at **09:56–10:26**. Video 2 at **00:33–00:45** shows a spinner when the user is already on the subscription page. The recordings show where the waits happen. Request timing is needed to find the cause.

- [ ] Measure sign-in through account landing, restaurant list to venue detail, catalogue to first rendered PDF page, and reader back to catalogue. Record timings on a fresh session and repeat navigation so server wait, network wait, and page rendering can be investigated separately.
- [x] Avoid starting the navigation indicator when the destination is already selected. Keep useful page context during real loads, and offer recovery when navigation or a PDF page fails.
- [ ] Replay the same clicks in Playwright. Verify that an active link produces no loading state, each real navigation finishes or gives actionable feedback, and the reader shows the first page. Record before and after timings on the same test conditions.

### 4. Give the unavailable subscription screen a useful next step

Video 2 at **00:15–00:51** shows visible prices and a Subscribe action while purchases are unavailable.

- [x] State clearly when subscriptions can be viewed but checkout is unavailable. Give readers a direct **ফ্রি প্রিভিউ পড়ুন** action. Reflect the same state in the header, account subscription link, and reader paywall so the user does not click through expecting an available purchase.
- [ ] Verify both cases in Playwright. With checkout disabled, the preview action works and the subscription page explains the next step. With Cashfree sandbox enabled, the subscription plan still opens its test checkout.

### 5. Persist booking approval and money separately

Touch `src/db/schema.ts`, `drizzle/`, `src/lib/popup-data.ts`, and `src/lib/popup-rules.ts`.

- [x] Add **pending approval** and **declined** to the booking workflow. Store the deposit, permitted quoted fee, amount charged, and refund amount and status as integer paise. Keep the admin decision, timestamp, and reason on the booking record or its history.
- [ ] Preserve existing reservations and distinguish existing deposit orders from the new approval workflow. Refund only money actually collected on older bookings. Keep unpaid holds bounded by their expiry. A paid request waiting for review reserves its capacity until approval, decline, or cancellation.
- [x] Verify that an existing confirmed reservation still renders correctly, a pending request counts toward availability, and cancelled or declined bookings release capacity. Exercise two requests competing for the last seat.

### 6. Take the ₹99 deposit and wait for admin approval

Touch `src/app/account/pop-ups/`, `src/app/api/checkout/route.ts`, `src/lib/popup-payments.ts`, and `src/app/api/cashfree/webhook/route.ts`.

- [x] Use one server-calculated ₹99 deposit for the booking. Show the deposit, any permitted fee, the amount due now, and the ₹99 credit separately. Require the customer to see the cancellation terms before payment.
- [x] Verify the Cashfree order, amount, currency, and payment status. On success, move to pending approval and record the admin notification in the same transaction. Handle repeated callbacks and retries without charging again or queuing another new-request notification.
- [x] Add a pending-request list and administrator-only actions for approval and decline. Show booking status and money status separately in the staff and customer views. Confirm the booking only when the admin approves the paid request.
- [ ] Test ₹99 checkout for a one-seat event, a multi-seat event, and a private booking. Confirm the payment return and webhook both leave the customer waiting for approval. Test repeated callbacks, invalid amounts, and payments that arrive after a hold expires. Refund the complete charge if an expired hold can no longer be honored.

### 7. Fix same-day replacement and show the user's own booking on the calendar

Video 2 at **02:42–03:08** shows a five-seat request for ₹2,495 returning silently to the previous six-seat booking for ₹2,994. In Video 1 around **04:45–05:15** and **10:38–10:48**, the private venue displays a full slot even though the user's confirmed reservation appears in My Bookings.

- [ ] Identify the user's existing slot in the private calendar and on the scheduled event page. Show **আমার বুকিং দেখুন** for their own reservation. If a month has no available slots, explain that and link to the next available date when there is one.
- [ ] For a new selection on the same `Asia/Kolkata` date, including a change to the same event's seat count, show the current booking details before checkout. Ask the user to keep it or request a replacement. Check capacity again when approving a move.
- [ ] For an approved replacement within the same merchant and payment arrangement, carry forward the ₹99 as an update to the original booking. Show this choice before submission. If the payment arrangement requires a separate refund or charge, wait for explicit customer consent. A declined replacement leaves the original booking and its deposit active.
- [x] Reproduce the five-seat retry from the video. Verify that it opens the existing booking choices and creates a replacement only after the customer chooses it. Check the private calendar and both outcomes of a replacement review.

### 8. Implement refunds and explain the charges in both histories

Video 1 shows confirmed demo bookings with visible totals, followed by an empty payment history around **05:45–06:00**. Those demo bookings collected ₹0.

- [x] Allow a signed-in customer to cancel their own request or reservation before the event starts. Release capacity and submit a refund for ₹99. When the admin declines a new paid request, refund the full charge. Use a stable Cashfree refund reference and show **refund processing** until the provider confirms success.
- [x] Show booking total, amount collected, fee, deposit credit, outstanding balance, and refund status as applicable. Show **কোনো পেমেন্ট নেওয়া হয়নি** for an existing demo or other zero-payment booking. For paid bookings, link the booking to its payment history entry.
- [ ] Verify customer and editor accounts cannot approve, decline, or cancel another customer's booking. Test approval, decline, and cancellation just before and at the start time. Use a simulated permitted-fee quote to check the difference between a ₹99 customer refund and the full merchant-decline refund. Replay the refund request and callback to verify there is only one refund.

### 9. Send Brevo notifications from the sandbox

Extend `src/lib/brevo.ts` and connect it to booking and refund events. Keep the existing account verification email working.

- [ ] On a new paid request, notify the configured sandbox admin recipient with the booking reference, venue, date and time in IST, party size, payment status, and a link to the protected review screen.
- [ ] Email the customer on approval, decline, and refund completion. Persist delivery jobs and retry failed sends independently of booking and payment updates. Deduplicate each message by booking or refund event.
- [ ] Validate the email requests with Brevo sandbox mode. Verify actual delivery separately using a controlled test inbox if one is configured. Record provider acceptance and inbox delivery as different checks. [Brevo sandbox documentation](https://developers.brevo.com/docs/using-sandbox-mode)

### 10. Replay both recordings end to end

- [ ] Apply the migration to the dedicated `hangla_cashfree_sandbox` Neon database and give its application role access to the new tables. Configure sandbox Cashfree credentials, the sandbox callback origin, and Brevo test settings in the separate `hangla-cashfree-sandbox` Vercel project. Keep credentials out of Git.
- [ ] Use Playwright as a reader and an administrator. Test a verified ₹99 private reservation through approval, a scheduled event with multiple seats through decline, a pre-event cancellation, and a same-day replacement. Verify the status and amounts in the customer portal, staff queue, Cashfree records, and Brevo notification records.
- [x] Replay the recorded routes through login, account and library, catalogue, preview, subscription, restaurant calendar and booking history. Use a desktop and a mobile viewport for the catalogue and PDF. Verify loading and empty states, and that the account links to published previews.
- [x] Run type checking, lint, build, and the existing magazine checkout and account-verification tests. Record the migrated environment, test results, and how to reproduce the demonstration in `HANDOFF.md`.

## Remaining production policy decisions

- Confirm the admin review deadline and the route for paid requests that receive no decision or are cancelled by Hangla after approval. A customer refund is available before the scheduled start under the agreed policy.
- Confirm how to handle free events or bookings priced below ₹99 before making them eligible for this deposit. For sandbox fixtures, use a total of at least ₹99.
- Verify the merchant's actual fee rules and the chosen Cashfree product before publishing any fee or escrow promise. Review the actual sandbox results before production payment activation.
