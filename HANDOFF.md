# হ্যাংলা হেঁশেল — project handoff

## Current deployment

Last updated 12 December 2026.

- Public site: [www.hanglamagazine.com](https://www.hanglamagazine.com) on the Vercel project `hangla_hneshel`. Customer registration is live at `/register`, and the **আমার অ্যাকাউন্ট** menu opens the reader account. Cashfree production checkout is off while the merchant account is under review.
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
- Administrators manage categories at `/admin/categories` and the main navigation at `/admin/menus`. Drag the handle to reorder; drag right or use the submenu button to nest an item under the preceding main item. Drag left or use the main-menu button to promote it. Save the menu to publish its new arrangement; a parent moves with its children. Visible movement buttons also support keyboard and touch users. The menu supports one level of submenus. Categories have filter pages at `/stories?category=<slug>`. Changing a published story slug does not create a redirect, so avoid changing established URLs without arranging one. The original main navigation is seeded by migration 0003.
- Blog images are validated, resized, converted to WebP and stored in PostgreSQL, with a 700 KB upload limit. Rich text is sanitized on save and rendering. These database-backed assets migrate with PostgreSQL; plan dedicated object storage and lifecycle management if media volume grows.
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

## Issue publication and homepage

The homepage shows the three newest published issues with reader links and preview covers. Both the parent magazine and the issue must be published to be visible. Administrators can change a magazine’s publication status at `/admin/magazines`; `/admin/issues` warns when a parent magazine is still a draft. The reader continues to enforce preview limits on the server.

Administrators can edit an issue's parent magazine, title, issue number, access type and preview limit under `/admin/issues`. Its PDF can be replaced separately using the chunked uploader, which validates the file before atomically replacing the stored PDF. The issue ID, reader URL and publication status remain unchanged. When the replacement has fewer pages, the preview limit is capped to the new page count. No PDF version history is retained.

The login, sample reader, PDF reader and not-found pages use the shared site logo. Public, account and admin layouts also display the logo; keep it visible when adding new page layouts.
## Homepage slides and issue covers

Administrators can manage homepage slides under `/admin/hero`, including image, title, description, internal link, order and active state. The original homepage hero remains the fallback when no slide is active. In `/admin/issues`, expand an issue and upload or remove its cover image; without a custom cover the public card uses the first preview page when permitted. Images are limited to 700 KB and converted to WebP. Run the Drizzle migrations before deploying this version.

## Customer journey — current implementation

Customer accounts use Better Auth and email verification through Brevo. The public Vercel project has `ENABLE_CUSTOMER_REGISTRATION=true`, `BREVO_API_KEY`, and `BREVO_SENDER_EMAIL` set in Production. A live check on 12 December 2026 created one labeled test reader. Brevo delivered the email to the Hangla business inbox, the verification link returned to the canonical domain, and the reader could sign in only after verification. The account overview, profile, and sign-out were checked.

Existing staff roles are linked to immutable auth user IDs by migration 0008. The pre-existing unmatched editor role has no login. Individual issue and plan prices are set in admin. Migrations 0006–0009 add entitlements, plans, identity links and payment orders. Example plan prices are INR 600/6 months and INR 1000/12 months.

Cashfree checkout remains disabled unless ENABLE_CASHFREE_CHECKOUT=true, CASHFREE_APP_ID, CASHFREE_SECRET_KEY, CASHFREE_ENV and BETTER_AUTH_URL are configured. Checkout uses server-side prices and a verified login. Signed success webhooks are independently checked against Cashfree order status, amount and currency and fulfilled transactionally with per-order and per-user locking; a repeat notification does not grant access twice. The account history shows pending/paid orders. Subscriptions are fixed-duration purchases, not automatic renewals. Failed/expired order reconciliation, refunds and chargeback workflows are not implemented; payment success email is not implemented.

Each Cashfree order uses `/account/history` as its customer return and `/api/cashfree/webhook` as its notification URL. Access is granted after server-side payment verification through that webhook. Before enabling production payments, verify the production credentials and notification delivery, and rehearse recovery for delayed or missing notifications and duplicate pending orders.

## Cashfree sandbox

- Vercel project `hangla-cashfree-sandbox` is separate from `hangla_hneshel`. The sandbox project's **Production** environment serves its own `.vercel.app` domain. `BETTER_AUTH_URL` is the sandbox origin. `CASHFREE_ENV=sandbox` and `ENABLE_CASHFREE_CHECKOUT=true` are set there. The App ID and Secret Key are Vercel secrets from Cashfree's **Test Environment**.
- Sandbox orders and readers use `hangla_cashfree_sandbox`, a separate database with a dedicated role on the Neon test branch. Its two synthetic issues and ₹1 subscription are for testing. The pre-verified test reader's credentials are in a Git-ignored local sandbox environment file. Public registration and Brevo are disabled in the sandbox.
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
- An optional deposit is a fixed amount per private booking or an amount per event seat. With online deposits off, available reservations confirm immediately. For deposit testing, enable `ENABLE_POPUP_DEPOSITS=true` in the separate Cashfree sandbox project. The signed payment callback confirms the booking only after checking the Cashfree order ID, INR amount, and paid status.
- The deposit hold lasts up to 20 minutes. A hold without a Cashfree order frees its capacity when it times out. If an order exists and a callback is delayed, use **অগ্রিম পেমেন্ট যাচাই** in the admin booking list. The system releases capacity only when the provider order expires, terminates, or remains absent after the hold and its safety window. Paid-deposit cancellations and refunds require manual handling.
- Apply migration `0010_icy_black_bolt.sql` through Drizzle before deploying this feature to each database. In the sandbox, grant its dedicated application role access to the three new tables. Add real restaurants, slots, and events in the public admin panel after release.
- Verified on 12 December 2026. Admin created venues and calendar entries, and readers opened the mobile calendar without seeing private restaurant contact details. Concurrent requests confirmed only one private booking and stayed within the seat limit for a scheduled event. A ₹1 private deposit and a ₹2 deposit for two seats both went through the hosted Cashfree sandbox; retried checkout reused the same payment session, and the webhooks marked the bookings confirmed. The public database has the new tables with an empty venue directory ready for real listings.
