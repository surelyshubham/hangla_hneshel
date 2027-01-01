# হ্যাংলা হেঁশেল — project handoff

## Current deployment

Last updated 29 December 2026.

- [www.hanglamagazine.com](https://www.hanglamagazine.com) runs on the Vercel project `hangla_hneshel`. Magazine issues, subscriptions, and the ₹99 pop-up deposit use Cashfree production.
- Payment testing: [hangla-cashfree-sandbox.vercel.app](https://hangla-cashfree-sandbox.vercel.app) on the separate Vercel project `hangla-cashfree-sandbox`. It uses Cashfree test keys and an isolated database on the Neon test branch.
- GitHub: [surelyshubham/hangla_hneshel](https://github.com/surelyshubham/hangla_hneshel), branch `main`. Keep development on Vercel and Neon for now. The later VPS target is Hostinger.

## Project and decisions

- A Bengali-only digital magazine storefront with blog content and space for advertising. The supplied হ্যাংলা হেঁশেল logo is in `public/hangla-logo.jpg` and the interface uses Tiro Bangla.
- Next.js App Router, TypeScript, Drizzle ORM and PostgreSQL. No separate Express server. Docker is not required for the app.
- Neon PostgreSQL 17 is the current **test database**. The project `hangla-magazine-test` is in the Singapore region. Later, the app and database are intended to move to the existing Hostinger VPS.
- The app uses Cashfree for payments, Brevo for registration email verification, and database-backed access to paid issues. Registered readers can also browse venues and book pop-ups.

## What is implemented

- Public homepage, magazine listing, blog listing and individual blog pages. They read published magazines and blog posts from PostgreSQL. Home and public listings contain empty states until content is published.
- The public footer opens the Bangla About page at `/about`. An administrator can change its title, introduction and body at `/admin/about` under **আমাদের কথা**. Use a blank line between paragraphs. **সংরক্ষণ ও প্রকাশ করুন** publishes all three fields immediately. The page shows the supplied Bangla copy until the first save. Apply `0011_about_page.sql` before deploying to a database.
- Admin (`/admin/magazines` and `/admin/blog`) can create drafts or publish records. The blog screen supports editing, formatting, links, image uploads, a category, and an English URL slug required on publication. Existing plain-text posts remain readable. Editors may edit their own drafts; only administrators can publish. Published content appears on the public site.
- Administrators manage categories at `/admin/categories` and the main navigation at `/admin/menus`. Migration `0017_category_hierarchy.sql` adds one level of subcategories and seeds 21 Bangla categories and 37 subcategories. See [Article and category URLs](#article-and-category-urls) for permalink rules and redirects.
- Drag the menu handle to reorder. Drag right or use the submenu button to nest an item under the preceding main item. Drag left or use the main-menu button to promote it. Save to publish the new menu arrangement. Visible movement buttons also support keyboard and touch users. The original main navigation is seeded by migration 0003. Changing a published story slug requires arranging a redirect to preserve the previous URL.
- Both desktop navigation and the mobile hamburger use the links and submenus saved at `/admin/menus`. Add individual category links from the menu editor and publish with **মেনু সংরক্ষণ করুন**. All categories and subcategories are browsable at `/stories`. Contact and policy links are available in the footer.
- The admin overview at `/admin` shows recent posts and links to each publication status. The full posts list at `/admin/content` filters by title, status, category, day, and month. The date filter uses the date shown on each row in Indian time. An exact day takes precedence over a month. Readers can also combine a day or month with a category on `/stories`.
- To schedule a blog post, set its English URL slug, choose **সময় নির্ধারণ করুন** in the editor, and enter a future date and time in India Standard Time. The dashboard shows **সময় নির্ধারিত** until Vercel Workflows publishes it in the background. Edit the time to reschedule, or save as a draft to cancel. Existing **পরিকল্পিত** draft dates remain available for planning. Apply `0019_scheduled_blog_posts.sql` before deploying the scheduler. The production project uses the Vercel Workflow backend and its system environment variables.
- At `/admin/homepage`, administrators can add, remove, and drag story sections into order, including category and subcategory sections. Choose individual published stories for **নির্বাচিত লেখা** and save the layout. Category sections draw from their subcategories. Featured, latest and category cards show the article's first image when available. Apply the editorial dashboard migration before deploying these pages.
- The first image in the blog editor becomes the cover on the homepage, category listings and article page. Insert further images where they should appear in the article. To remove a post permanently, open it from `/admin/content`, select **লেখা মুছুন** and confirm. Select **খসড়া** and save if you want to hide the post and keep it for later.
- Blog images are validated, resized, converted to WebP and stored in PostgreSQL, with a 700 KB upload limit. The first usable image in an article appears above its title. The remaining images stay in the article body. Public post labels use the assigned category. Rich text is sanitized on save and rendering. These database-backed assets migrate with PostgreSQL; plan dedicated object storage and lifecycle management if media volume grows.
- Better Auth email/password sign-in and database-backed role checks are deployed. Administrators can publish magazines and posts. Editors can create blog drafts. Each admin page and write action checks authorization. Login has a database-backed rate limit. Unauthenticated visits to `/admin` redirect to `/login`. The first administrator signed in successfully and the dashboard was verified on the live site.
- Administrators can upload, edit, activate and delete advertisements at `/admin/ads`. One selected banner appears in the shared ad spaces across the site; when none is active, the placeholder appears. Images (JPEG, PNG or WebP, up to 700 KB) are validated, converted to WebP and stored in PostgreSQL. Ad scheduling, per-placement selection and analytics are not implemented. Consider dedicated object storage if advertising volume grows.
- Administrators upload PDF issues under `/admin/issues`, selecting an existing magazine, title, issue number, free or premium status, preview limit and draft or published state. Uploads are chunked to fit Vercel request limits; the current limits are 20 MB and 200 pages. Issues can be published or returned to draft, and preview settings can be edited. Only issues belonging to published magazines appear at `/magazines`.
- Uploaded PDFs are stored privately as PostgreSQL bytes. `/reader/<issue-id>` displays individual server-rendered page images, with direct page entry, zoom, page-turn animation and optional sound. The page endpoint checks publication, preview, purchase and subscription access server-side. The original PDF stays on the server. Readers can still capture rendered pages with device or browser tools. The image-only reader still needs an accessible text alternative.
- `next.config.ts` explicitly includes `pdf.worker.mjs` in the upload and page-rendering deployment traces, along with standard fonts, CMaps and WebAssembly assets for page rendering. PDF.js and `@napi-rs/canvas` are pinned to compatible versions; differing canvas versions can produce blank output or rendering errors. PDF validation and rendering failures log their error type and message without logging file contents. Run `node --conditions=react-server --import tsx --test tests/pdf-rendering.test.ts` to verify the output contains visible text pixels.
- `/reader` remains the original four-page demonstration. The customer panel at `/account` has an overview, purchased library, subscription status, payment history, profile, and support link. Readers can reach it from **আমার অ্যাকাউন্ট** in the public menu.
- Loading feedback is shown for navigation, server actions, uploads and PDF page rendering. Navigation uses the shared `pending-link` wrapper; pending buttons use `PendingLabel`. Instant local controls respond without an artificial delay.
- The initial migration creates `users`, `magazines`, `issues` and `blog_posts`. Later migrations add Better Auth tables, advertisements, categories, navigation and content images. New blog posts use the authenticated editor's application user ID. Existing test posts may still reference the placeholder editor.

## Local setup

1. Install Node.js 20 or newer and run `npm install`.
2. Create `.env.local` using `.env.example`. Set `DATABASE_URL` to the Neon pooled connection and `DATABASE_URL_UNPOOLED` to its direct connection. Set a unique high-entropy `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` for the environment. Keep local credentials in Git-ignored environment files and Vercel secrets.
3. Run `npm run db:migrate` for a new empty test database. For a schema change, edit `src/db/schema.ts`, run `npm run db:generate`, review and commit the migration and `drizzle/meta`, then run `npm run db:migrate` against the intended test database.
4. Run `npm run dev`; open `http://127.0.0.1:3000`. Create a first admin on a trusted terminal using `npm run admin:create -- email@example.com`; the script prompts for a hidden password and creates an administrator in the configured database. Log in at `/login` and open `/admin`.
5. Run `npm run typecheck`, `npm run lint` and `npm run build` before a deployment. The Neon development environment is test-only; use a separate production database before taking real payments.

## GitHub and Vercel

The public site deploys from GitHub `main` to Vercel. Check `git status`, run lint, type-check and build for application changes, then verify the Vercel deployment is Ready and serving the intended commit. The original `hanglahneshel.vercel.app` alias belongs to the same project as the custom domain. The canonical `BETTER_AUTH_URL` is `https://www.hanglamagazine.com`.

Vercel server-side environments use the pooled `DATABASE_URL`. Use `DATABASE_URL_UNPOOLED` from a trusted environment for migrations. Apply migrations to the intended database before deploying a change that needs them.

## Hostinger migration later

The existing VPS also hosts Xtra Time services. It runs Ubuntu 24.04, Nginx on ports 80/443, PM2 apps and PostgreSQL 17 in the existing Docker container. The container is used by the Xtra Time sites and publishes port 32768; do not change its configuration, network exposure, existing databases or roles without first understanding dependencies.

1. Establish off-VPS database backups and verify restoration. Hostinger's whole-VPS snapshot can roll all sites back together and does not replace a separately restorable database backup.
2. Create a separate Hangla database and restricted database role; test isolation and ensure PostgreSQL access for Hangla stays private to the VPS. Check connection and PostgreSQL version compatibility.
3. Rehearse a Neon export and restore into the separate target database, verify schema and data, then plan a cutover with a write pause if real data exists. Move any files stored outside PostgreSQL separately.
4. Deploy Next.js as its own process on an unused loopback port behind a domain-specific Nginx configuration. Do not disturb existing sites. Confirm DNS, renew the expired `hanglamagazine.com` certificate and verify existing certificates before changing routing.
5. Keep rollback and monitoring plans. Only switch traffic after a successful restore and smoke check.

## Outstanding launch work

- Complete the merchant contact details and Cashfree production approval. Rehearse order recovery and support handling before taking real payments.
- Password reset, MFA, and accessible text alternatives for the PDF reader are outstanding. Set up backup restore tests and monitoring before launch.

## Article and category URLs

- In `/admin/blog`, select a category or subcategory and enter the article's English slug. The editor previews `/<assigned-category-slug>/<article-slug>`. An article assigned to **মিষ্টি** uses `/bengali-sweets/nolen-gurer-sandesh-at-home`. An article assigned to **গল্পের পাতায়** uses `/food-editorial/kolkata-tea-stall-addas`.
- The category or subcategory archive sits at `/<category-slug>`. For example, `/bengali-food` includes posts from its subcategories, and `/bengali-sweets` lists posts in **মিষ্টি**. The complete article index is at `/stories`.
- Old article links at `/stories/<article-slug>` return a permanent HTTP 308 redirect to the article's current public URL. For example, `/stories/nolen-gurer-sandesh-at-home` redirects to `/bengali-sweets/nolen-gurer-sandesh-at-home`. An uncategorized article uses `/uncategorized/<article-slug>`.
- Old category-filter links reopen the same archive at its new address. For example, `/stories?category=bengali-sweets&month=2027-01` opens `/bengali-sweets?month=2027-01`. Day and month filters continue to work on category pages.

## Issue publication and homepage

1. Open **হোমপেজ সাজান** in the admin sidebar (`/admin/homepage`).
2. Under **নতুন সংখ্যা** (Newest Issues), select **প্রকাশের তারিখ অনুযায়ী নতুন চারটি** to show the four most recently published issues automatically. Select **নিজের পছন্দের সংখ্যা ও ক্রম** to choose the issues and set their order yourself.
3. Under **বেস্টসেলার ম্যাগাজিন** (Bestsellers), choose a published issue and click **সংখ্যা যোগ করুন**. Add as many issues as you want to feature. The section appears on the homepage when its saved list contains a published issue.
4. In either manual list, use **সংখ্যা যোগ করুন** to add issues, drag the handle or use the up and down arrows to reorder them, and click **সরান** to remove an issue from that section. To place issue 150 first, move it to the top of the relevant list.
5. Click **ম্যাগাজিনের বিন্যাস সংরক্ষণ করুন**, then open the homepage to check both lists. Removing an issue from a homepage section keeps it available in the catalogue while it is published.

Apply `0020_homepage_issue_sections.sql` before deploying these controls to a new database.

Newest cards show their site publication dates in Indian time. Both homepage sections link to `/magazines`, which lists all published issues with their dates, covers, preview links, and purchase prices. Both the parent magazine and the issue must be published to be visible. Administrators can change a magazine’s publication status at `/admin/magazines`; `/admin/issues` warns when a parent magazine is still a draft. The reader continues to enforce preview limits on the server.

Administrators can edit an issue's parent magazine, title, issue number, access type and preview limit under `/admin/issues`. Its PDF can be replaced separately using the chunked uploader, which validates the file before atomically replacing the stored PDF. The issue ID, reader URL and publication status remain unchanged. When the replacement has fewer pages, the preview limit is capped to the new page count. No PDF version history is retained.

The login, sample reader, PDF reader and not-found pages use the shared site logo. Public, account and admin layouts also display the logo; keep it visible when adding new page layouts.
## Homepage slides and issue covers

Administrators can manage homepage slides under `/admin/hero`, including image, title, description, internal link, order and active state. The original homepage hero remains the fallback when no slide is active. In `/admin/issues`, expand an issue to upload or remove its cover image. Without a cover, the public card displays the issue title. Cover images are limited to 700 KB and converted to WebP. Run the Drizzle migrations before deploying this version.

## Customer journey — current implementation

Customer accounts use Better Auth and email verification through Brevo. The public Vercel project has `ENABLE_CUSTOMER_REGISTRATION=true`, `BREVO_API_KEY`, and `BREVO_SENDER_EMAIL` set in Production. A live check on 12 December 2026 created one labeled test reader. Brevo delivered the email to the Hangla business inbox, the verification link returned to the canonical domain, and the reader could sign in only after verification. The account overview, profile, and sign-out were checked.

Existing staff roles are linked to immutable auth user IDs by migration 0008. The pre-existing unmatched editor role has no login. Individual issue and plan prices are set in admin. Migrations 0006–0009 add entitlements, plans, identity links and payment orders. Example plan prices are INR 600/6 months and INR 1000/12 months.

Cashfree checkout remains disabled unless ENABLE_CASHFREE_CHECKOUT=true, CASHFREE_APP_ID, CASHFREE_SECRET_KEY, CASHFREE_ENV and BETTER_AUTH_URL are configured. Checkout uses server-side prices and a verified login. Signed success webhooks are independently checked against Cashfree order status, amount and currency and fulfilled transactionally with per-order and per-user locking; a repeat notification does not grant access twice. The account history shows pending/paid orders. Subscriptions are fixed-duration purchases, not automatic renewals. Failed/expired order reconciliation, refunds and chargeback workflows are not implemented; payment success email is not implemented.

Each Cashfree order uses `/account/history` as its customer return and `/api/cashfree/webhook` as its notification URL. Access is granted after server-side payment verification through that webhook. Before enabling production payments, verify the production credentials and notification delivery, and rehearse recovery for delayed or missing notifications and duplicate pending orders.

## Cashfree sandbox

- Vercel project `hangla-cashfree-sandbox` is separate from `hangla_hneshel`. The sandbox project's **Production** environment serves its own `.vercel.app` domain. `BETTER_AUTH_URL` is the sandbox origin. `CASHFREE_ENV=sandbox` and `ENABLE_CASHFREE_CHECKOUT=true` are set there. The App ID and Secret Key are Vercel secrets from Cashfree's **Test Environment**.
- Sandbox orders and readers use `hangla_cashfree_sandbox`, a separate database with a dedicated role on the Neon test branch. Its synthetic issues and ₹1 subscription are for testing. The pre-verified test reader's credentials are in a Git-ignored local sandbox environment file. Public registration is disabled in the sandbox. The new booking alert setup is documented below.
- For a test-only settings redeploy, run `vercel redeploy https://hangla-cashfree-sandbox.vercel.app --environment production --scope surelyshubhams-projects`. For a code update, deploy a clean Git snapshot to the sandbox project and retain its `X-Robots-Tag: noindex, nofollow` header. The sandbox has no Git auto-deploy because its fixtures and Cashfree credentials are isolated from the public project.
- To refresh its CDN and data caches, run `vercel cache purge --type all --project hangla-cashfree-sandbox --scope surelyshubhams-projects`. Review the effect preview and confirm the sandbox project and its current digest if prompted. The refresh was completed on 12 December 2026.
- Use Cashfree's [sandbox test data](https://www.cashfree.com/docs/api-reference/payments/data-to-test-integration) at hosted checkout. Verify that page five starts locked, Cashfree returns to payment history, a signed notification changes the order to paid, and the purchased issue or subscription becomes available in the customer panel.

### Customer panel verification on 12 December 2026

- A verified sandbox reader signed in and opened the overview, library, subscription status, payment history and profile.
- A ₹1 test card payment through Cashfree hosted checkout returned to the site's payment history. The webhook marked the individual order paid, the issue appeared in the library, and page five changed from locked to readable. The second premium issue stayed locked.
- A second ₹1 hosted test payment activated the monthly subscription through the same webhook. The subscription page showed an active membership, and the reader could open page five of the second premium issue.
- The sandbox integration suite also passed for server-side pricing and signature validation, and confirmed that repeated success notifications do not grant duplicate access in its simulated-provider cases.

## Cashfree website review

- The canonical production URL and `BETTER_AUTH_URL` are `https://www.hanglamagazine.com`. The apex redirects to it.
- The public footer and checkout link to `/contact`, `/terms-and-conditions`, `/privacy-policy`, `/refund-and-cancellation`, and `/shipping-and-delivery`. The contact page uses the confirmed support inbox `hanglahneshelbusiness@gmail.com`.
- Before requesting review, publish the registered merchant name, business address, support phone, and grievance contact on `/contact` using the `MERCHANT_*` variables in `.env.example`. Redeploy after configuring production values. The details must match the Cashfree application.
- Paid magazines are read in the account's web reader. The refund policy excludes change-of-mind refunds after access is granted and preserves legally required remedies. Support must handle duplicate charges and access failures. Cashfree reviews the merchant and site separately from the technical integration.

## Pop-up restaurants and events

- An administrator adds restaurants under `/admin/restaurants`. Set the city, address, minimum and maximum guest counts, and the private-event rate per booking or per guest. Restaurant contact details are visible to administrators. Publish the venue to list it for signed-in readers.
- At `/admin/pop-ups`, add a calendar slot for one private booking or add a named Hangla event with seat capacity and price per seat. Schedule fields use India time. Published slots at one venue cannot overlap. Use the booking list to review the customer, party size, requirements, price, and status.
- Customers browse `/account/restaurants` for private slots and `/account/pop-ups` for upcoming events. A verified reader selects a time or seat count, enters contact information, and sees the total before confirming. Each slot is locked transactionally during booking so simultaneous requests cannot exceed its capacity. Customers track their reservations at `/account/bookings`.
- The original booking flow supports a fixed deposit per private booking or a deposit per event seat and confirms when the deposit is verified. With online deposits disabled, the original flow confirms on submission. The separate sandbox now uses the admin approval flow described below.
- The deposit hold lasts up to 20 minutes. A hold without a Cashfree order frees its capacity when it times out. If an order exists and a callback is delayed, use **অগ্রিম পেমেন্ট যাচাই** in the admin booking list. The system releases capacity only when the provider order expires, terminates, or remains absent after the hold and its safety window. Paid-deposit cancellations and refunds require manual handling.
- Apply migration `0010_icy_black_bolt.sql` through Drizzle before deploying this feature to each database. In the sandbox, grant its dedicated application role access to the three new tables. Add real restaurants, slots, and events in the public admin panel after release.
- Verified on 12 December 2026. Admin created venues and calendar entries, and readers opened the mobile calendar without seeing private restaurant contact details. Concurrent requests confirmed only one private booking and stayed within the seat limit for a scheduled event. A ₹1 private deposit and a ₹2 deposit for two seats both went through the hosted Cashfree sandbox; retried checkout reused the same payment session, and the webhooks marked the bookings confirmed. The public database has the new tables with an empty venue directory ready for real listings.

## Customer journey and booking approval sandbox

The [separate Vercel sandbox](https://hangla-cashfree-sandbox.vercel.app) was used for the original QA replay. Migrations `0011_about_page.sql` and `0012_popup_approval.sql` were applied to `hangla_cashfree_sandbox`. The new booking tables require access for the dedicated sandbox application role. For a repeat replay there, keep `CASHFREE_ENV=sandbox`, `ENABLE_CASHFREE_CHECKOUT=true` and `ENABLE_POPUP_APPROVAL=true`. Use the sandbox URL for `BETTER_AUTH_URL` and for Cashfree callbacks.

### Main Hangla deployment

The main `hangla_hneshel` Vercel project serves [the custom domain](https://www.hanglamagazine.com) from GitHub `main`. The migration was applied to its own Neon database and retained the four existing bookings. The new approval queue is at `/admin/pop-ups`.

The main project uses `CASHFREE_CATALOGUE_ENV=production` with the write-only Vercel secrets `CASHFREE_CATALOGUE_APP_ID` and `CASHFREE_CATALOGUE_SECRET_KEY` for magazine issues and both subscription formats. `ENABLE_CASHFREE_CHECKOUT`, `ENABLE_GUEST_ISSUE_CHECKOUT`, and `ENABLE_CASHFREE_SUBSCRIPTIONS` enable their respective checkout flows. The main project also uses `CASHFREE_POPUP_ENV=production` for new deposits through the same live Cashfree Payment Gateway account. `CASHFREE_ENV=sandbox` and the test secrets service existing sandbox orders. The webhook matches each signed provider event to the environment recorded on the order.

### Live booking payment verification on 24 December 2026

- Cashfree confirmed the refund-only webhook on `https://www.hanglamagazine.com/api/cashfree/webhook` with API version `2025-01-01`. Orders continue to pass that URL to Cashfree for payment-success callbacks.
- Playwright opened live hosted checkout for a ₹99 test deposit. Cashfree recorded zero payment attempts, and the booking stayed in **অগ্রিম পেমেন্ট অপেক্ষমাণ**. Sandbox tests covered approval, both refund paths, same-day changes, and last-seat contention. Brevo accepted a sandbox alert from the main deployment. All 31 automated tests passed.
- The published internal test slot is **হ্যাংলা পপ-আপ — অভ্যন্তরীণ বুকিং পরীক্ষা**, on 26 December 2026 from 6:30 to 7:30 p.m. IST at Hangla Demo Kitchen. It has one seat at ₹499 with a live ₹99 deposit. To replay, book from a verified reader account and approve from the admin booking queue after payment verification. [Customer booking](https://www.hanglamagazine.com/account/pop-ups/49f09420-7854-4d2b-886f-f4853327fb8b) · [Admin booking queue](https://www.hanglamagazine.com/admin/pop-ups)

Apply `0013_guest_issue_checkout.sql` before deploying direct checkout. **এখনই কিনুন** opens the priced issue checkout with email and mobile fields for guests. **পেমেন্টে যান** opens hosted Cashfree checkout. Once the signed webhook confirms payment, the receipt explains how to open the library. Signing in with the same verified email and visiting the library or payment history imports the paid issue and unlocks the full PDF. The first four pages stay public.

In `/admin/issues`, use **তথ্য ও মূল্য সম্পাদনা** for title, price, and preview, **PDF বদলান** for the reader file, and **প্রচ্ছদ বদলান** for the cover. The table shows the saved price and public visibility. A new issue can save details as a draft before a PDF is ready. To publish a priced issue, use the premium setting, select a published parent magazine, and leave pages beyond the free preview. The publisher kept the existing Xpectrum test PDF under `hulo` on sale at ₹1 with four preview pages for the production launch.

### Online and print subscriptions

- Migrations `0015_magazine_subscription_packages.sql` and `0016_issue_subscriber_notices.sql` add the subscription formats, print delivery and dispatch records, payment environment, and subscriber email queue. The known annual online placeholder moves to ₹599. The annual print plan starts at ₹1,699. Both totals include GST, and the print total includes postage. The new shorter online drafts need admin prices before publication.
- Edit the name, format, allowed term, full price, and availability at `/admin/plans`. The supported online terms are 1, 3, 6, and 12 months. Print is 12 months with guest checkout and an Indian postal address. Only online payments create a digital membership. Paid print orders appear in `/admin/print-subscriptions` for address updates, per-issue dispatch, optional tracking, and dispatch email retry.
- First publication queues an email to verified active online subscribers. After replacing a published PDF, use **পাঠকদের জানান** for the revision notice. The PDF version prevents repeated sends. The admin issue table shows pending notices and the same action retries pending mail. Leave `ISSUE_RELEASE_EMAIL_SANDBOX=true` until ready to deliver release emails to subscribers.
- `/admin` reports paid orders, magazine and subscription collections, booking deposits, refunds, paid buyers, new readers, and active memberships. `/admin/readers`, `/admin/subscriptions`, and `/admin/payments` provide searchable tables. Legacy orders without a verified environment show as unknown. Sandbox payments generate labeled test receipts. Merchant billing information and the applicable GST rates are required for production tax invoices.
- The 13 December 2026 Playwright replay verified the annual offers and four-page preview on the main domain and opened the ₹1,699 hosted Cashfree sandbox without submitting payment. Isolated tests covered annual online and print fulfillment, subscriber notices, and admin dispatch. See the [QA report](docs/superpowers/plans/2026-12-13-live-admin-customer-qa.md#subscription-release-recheck).

The app uses Singapore functions (`sin1`) near Neon in `ap-southeast-1`. The public issue list has a short cache that is invalidated when issue or parent magazine publication changes. Slow navigation keeps the page header or account sidebar visible and offers a retry. Booking listings show a reader's booking eligibility, and cancellation uses a Bangla dialog and a distinct cancelled status.

#### Verification of the four fixes on 13 December 2026

- Both older issue rows pointed to the same Xpectrum PDF and had a saved price of ₹0. The published copy, `hulo`, was assigned a ₹1 sandbox price and four free pages. The duplicate remained a draft. Playwright opened all four free pages and confirmed the fifth page returned 403 before purchase. A hosted Cashfree sandbox payment added the issue to the reader's library and made page five readable.
- A second reader outside the tester list saw the eligibility message on the event listing and restaurant calendar before selecting a slot. A direct magazine checkout request from that account returned 403. An approved test reader paid the ₹99 event deposit in the Cashfree sandbox and saw **অনুমোদনের অপেক্ষায়**. The Bangla cancellation dialog freed the seat and started a ₹99 sandbox refund. Test sessions and the issue test entitlement were revoked, and the tester setting was restored to the administrator.
- The isolated editor test saved a new issue as a draft when the parent magazine was a draft, then published it after the parent was published. A single edit saved a changed price and replacement PDF. The published card refreshed and page five stayed locked. A separate simulated slow query confirmed the account navigation stayed visible, the retry button appeared, and the booking page recovered when retried.
- Direct catalogue requests measured about 3.44 and 0.98 seconds before the release, compared with 0.40 and 0.15 seconds after it from the same session. Public responses confirmed execution in `sin1`. Production build, type checking, lint and all 26 regression tests passed.

Use the existing main Brevo sender and API key with `BOOKING_ALERT_ADMIN_EMAIL`. Booking alerts use the Brevo sandbox header. Registration verification continues to deliver through the existing Brevo flow. Use `/api/cashfree/webhook` on the canonical domain for main test callbacks.

### Reader registration and purchase receipts

- Reader signup requires the **আমি শর্তাবলিতে সম্মত।** checkbox. The server rejects a signup without consent. After signup the reader lands on login with verification instructions. The resend button uses the login email and reports errors. Signup and verification links from a purchase preserve `/account/library` as the destination.
- Apply `0014_issue_payment_receipts.sql` before deploying the receipt flow. A verified single-issue payment queues one Brevo email with the order number, issue, amount, paid date and links to sign in or register with the payment email. The email carries the invoice details in its body. The magazine stays in the reader, behind the verified account and the same four-page preview limit.
- Cashfree sandbox payments get a labeled test invoice. The main site uses the configured Brevo sender for these purchase emails. Set `ISSUE_RECEIPT_EMAIL_SANDBOX=true` for an isolated validation run that should stop at Brevo. The payment list shows whether Brevo accepted the receipt or it is awaiting delivery, and administrators can retry a pending receipt. A production GST invoice requires the merchant's verified billing and tax details.

In the first custom-domain test on 13 December 2026, Playwright completed a ₹99 Cashfree test payment for one seat in the demo pop-up. The Cashfree callback recorded the payment and showed **অনুমোদনের অপেক্ষায়** in My Bookings. Brevo accepted the admin alert in sandbox mode. The test then cancelled the reservation, released the demo seat and queued a ₹99 sandbox refund. The QA login was disabled and the checkout tester setting was restored to the administrator.

### Booking behavior

1. The account and empty library link to the magazine catalogue. Issue cards use the uploaded cover or a readable title card. Premium preview limits are enforced on the PDF image endpoint. The live sandbox copy, `hulo`, offers four preview pages and a ₹1 test checkout. The duplicate test issue stays in draft. Upload and verify the approved Hangla PDF and cover before publishing a real issue.
2. A private request or scheduled event booking takes one ₹99 deposit. Cashfree verification puts it in **অনুমোদনের অপেক্ষায়**. Approve or decline from `/admin/pop-ups`. Approval confirms the booking and credits ₹99 against the quoted balance. Customers track status at `/account/bookings` and `/account/history`. A live deposit opens within 180 days of the event so pre-event cancellations fit the gateway's refund window.
3. Customers who pick another slot on the same India-time date can keep their booking or ask for a replacement. The current booking holds its place while the request is reviewed. Approval rechecks the target price and capacity and moves the existing deposit. A declined replacement keeps the original booking and deposit.
4. A customer who cancels before the event starts receives ₹99 back. An administrator declining the initial paid request refunds the entire payment. Cashfree verifies refunds against the original order. Use **ফেরত ও ইমেল যাচাই** on the admin booking card to retry pending updates. The publisher approved standard Payment Gateway deposits at ₹99 with no surcharge. One Escrow requires separate Cashfree onboarding.
5. Main Vercel production needs `BOOKING_ALERT_ADMIN_EMAIL`, `BREVO_SENDER_EMAIL`, and `BREVO_API_KEY` to accept live deposits. Paid booking and replacement requests alert the administrator. Customers receive approval, decline and confirmed refund emails. Sandbox orders continue to use Brevo sandbox delivery. If new deposits need to pause, set `ENABLE_POPUP_DEPOSITS=false` and redeploy. Retain keys for existing payments, refunds and alerts.

### Replay the two recorded journeys

Run `node scripts/test-popup-sandbox.mjs` from the project root with Playwright, Microsoft Edge and the Git-ignored `.env.cashfree-sandbox.local` file. The test checks the sandbox database name before writing, creates labeled fixtures, and disables its test logins, venue and slots after the run. Use `--reader-only` for the catalogue, PDF and subscription replay, `--refunds-only` for the scheduled-event decline and customer cancellation, or `--capacity-only` to race two readers for the last seat. Use `--require-brevo` once the sandbox Brevo key is configured to require provider acceptance.

Before the four fixes on 13 December 2026, Playwright opened the homepage, catalogue, issue and subscription pages at 1366 px and 390 px. Pages one through four rendered, the unauthenticated page-five request returned HTTP 403, and a signed-in test reader with an entitlement could read page five. A local build with checkout disabled showed the free-preview link and opened the catalogue. Moving both sample issues to draft removed them from the public pages and their page-one image endpoints returned 403. At that stage, live checkout returned 503. The current live results are recorded under **Verification of the four fixes on 13 December 2026**.

In the hosted sandbox replay after the admin action fix, the catalogue opened in about 3.6 seconds on desktop and 1.0 second on mobile. The first PDF page took about 3.8 seconds on both viewports. Sign-in to the reader account took about 4.6 seconds, and opening the venue calendar from the list took 3.5 seconds. Clicking the selected subscription link did not start the loader. Timings vary between the first request and later requests.

A ₹99 private test payment returned to My Bookings pending admin approval. The admin approved it, the calendar linked to the reader's existing reservation, and the reader saw the confirmed status. Playwright moved that reservation to a six-seat event at ₹2,994, rejected the first request to change to five seats, then approved the retry at ₹2,495. The original ₹99 deposit carried forward and the reader had one payment order.

Playwright paid ₹99 at hosted Cashfree checkout for both a two-seat scheduled booking and a one-seat booking. An admin declined the two-seat request and the one-seat customer cancelled before the event. Cashfree confirmed both ₹99 refunds after the admin status check. Payment history showed the customer refund, and the sandbox outbox had two new-request alerts, one decline alert, and two refund alerts.

Two signed-in Playwright readers submitted for the last seat at the same time. One reached checkout and the other saw that there were no seats left. The integration test also verified that paid requests reserve capacity while awaiting approval and that decline and cancellation release it.

The test suite passed all 26 tests against a separate Neon integration database, including signed payment fulfillment, registration and verification, and idempotent booking and refund updates. A simulated ₹2 approved fee verified that customer cancellation returns ₹99 and admin decline returns ₹101. The focused re-run also verified that customer cancellation closes at the event start and that a payment arriving too late is refunded in full. The Brevo request and persisted delivery queue passed with a simulated provider. At this check the sandbox project had a sender and alert recipient configured, with `BREVO_API_KEY` still pending. Actual Brevo API acceptance awaits the sandbox key. [Brevo sandbox behavior](https://developers.brevo.com/docs/using-sandbox-mode)
