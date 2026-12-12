# হ্যাংলা হেঁশেল — project handoff

## Latest direction — 9 December 2026

The user has ruled out Oracle Cloud and intends to migrate to the existing Hostinger VPS later. For now, continue development on Vercel and the Neon test database. Cashfree and Brevo credentials are not available; leave their environment variables empty and do not enable real checkout, send email, or claim paid access works until provider integration and verification are complete.

Last updated: 30 November 2026.

## Project and decisions

- A Bengali-only digital magazine storefront with blog content and space for advertising. The supplied হ্যাংলা হেঁশেল logo is in `public/hangla-logo.jpg` and the interface uses Tiro Bangla.
- Next.js App Router, TypeScript, Drizzle ORM and PostgreSQL. No separate Express server. Docker is not required for the app.
- Neon PostgreSQL 17 is the current **test database**. The project `hangla-magazine-test` is in the Singapore region. Later, the app and database are intended to move to the existing Hostinger VPS.
- Intended future integrations: Cashfree payments, Brevo email and magazine entitlements. Restaurant directory is a later phase.

## What is implemented

- Public homepage, magazine listing, blog listing and individual blog pages. They read published magazines and blog posts from PostgreSQL. Home and public listings contain empty states until content is published.
- Admin (`/admin/magazines` and `/admin/blog`) can create drafts or publish records. The blog screen supports editing, formatting, links, image uploads, a category, and an English URL slug required on publication. Existing plain-text posts remain readable. Editors may edit their own drafts; only administrators can publish. Published content appears on the public site.
- Administrators manage categories at `/admin/categories` and the main navigation at `/admin/menus`. Drag the handle to reorder; drag right or use the submenu button to nest an item under the preceding main item. Drag left or use the main-menu button to promote it. Save the menu to publish its new arrangement; a parent moves with its children. Visible movement buttons also support keyboard and touch users. The menu supports one level of submenus. Categories have filter pages at `/stories?category=<slug>`. Changing a published story slug does not create a redirect, so avoid changing established URLs without arranging one. The original main navigation is seeded by migration 0003.
- Blog images are validated, resized, converted to WebP and stored in PostgreSQL, with a 700 KB upload limit. Rich text is sanitized on save and rendering. These database-backed assets migrate with PostgreSQL; plan dedicated object storage and lifecycle management if media volume grows.
- Better Auth email/password sign-in and database-backed role checks are deployed. Administrators can publish magazines and posts; editors can create blog drafts only. Public sign-up is disabled. Each admin page and write action checks authorization. Login has a database-backed rate limit. Unauthenticated visits to `/admin` redirect to `/login`. The first administrator signed in successfully and the dashboard was verified on the live site.
- Administrators can upload, edit, activate and delete advertisements at `/admin/ads`. One selected banner appears in the shared ad spaces across the site; when none is active, the placeholder appears. Images (JPEG, PNG or WebP, up to 700 KB) are validated, converted to WebP and stored in PostgreSQL. Ad scheduling, per-placement selection and analytics are not implemented. Consider dedicated object storage if advertising volume grows.
- Administrators upload PDF issues under `/admin/issues`, selecting an existing magazine, title, issue number, free or premium status, preview limit and draft or published state. Uploads are chunked to fit Vercel request limits; the current limits are 20 MB and 200 pages. Issues can be published or returned to draft, and preview settings can be edited. Only issues belonging to published magazines appear at `/magazines`.
- Uploaded PDFs are stored privately as PostgreSQL bytes. `/reader/<issue-id>` displays individual server-rendered page images, with direct page entry, zoom, page-turn animation and optional sound. The page endpoint checks publication and preview access server-side and does not return the original PDF. Premium pages beyond the preview are denied to everyone until actual payment and entitlement checks are implemented. Screenshots, screen recording, image saving and photography cannot be reliably blocked by web code. Image-only output is also not a full accessible text alternative.
- `next.config.ts` explicitly includes `pdf.worker.mjs` in the upload and page-rendering deployment traces, along with standard fonts, CMaps and WebAssembly assets for page rendering. PDF.js and `@napi-rs/canvas` are pinned to compatible versions; differing canvas versions can produce blank output or rendering errors. PDF validation and rendering failures log their error type and message without logging file contents. Run `node --conditions=react-server --import tsx --test tests/pdf-rendering.test.ts` to verify the output contains visible text pixels.
- `/reader` remains the original four-page demonstration. Customer account pages and subscriptions are previews; the admin sidebar links to the customer panel at `/account`.
- Loading feedback is shown for navigation, server actions, uploads and PDF page rendering. Navigation uses the shared `pending-link` wrapper; pending buttons use `PendingLabel`. Instant local controls respond without an artificial delay.
- The initial migration creates `users`, `magazines`, `issues` and `blog_posts`. Later migrations add Better Auth tables, advertisements, categories, navigation and content images. New blog posts use the authenticated editor's application user ID. Existing test posts may still reference the placeholder editor.

## Local setup

1. Install Node.js 20 or newer and run `npm install`.
2. Create `.env.local` using `.env.example`. Set `DATABASE_URL` to the Neon pooled connection and `DATABASE_URL_UNPOOLED` to its direct connection. Set a unique high-entropy `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` for the environment. The existing local `.env.local` is ignored by Git. Never commit or paste credentials in this file.
3. Run `npm run db:migrate` for a new empty test database. For a schema change, edit `src/db/schema.ts`, run `npm run db:generate`, review and commit the migration and `drizzle/meta`, then run `npm run db:migrate` against the intended test database.
4. Run `npm run dev`; open `http://127.0.0.1:3000`. Create a first admin on a trusted terminal using `npm run admin:create -- email@example.com`; the script prompts for a hidden password and creates an administrator in the configured database. Log in at `/login` and open `/admin`.
5. Run `npm run typecheck`, `npm run lint` and `npm run build` before a deployment. The Neon development environment is test-only; use a separate production database before taking real payments.

## GitHub and temporary Vercel preview

The intended repository is `https://github.com/surelyshubham/hangla_hneshel`, provided by the user. It is public and initially contained a README-only commit. The connected GitHub app was signed in as `vonglass` and did not have push permission for this repository.

1. Obtain the intended GitHub repository URL/account and choose the appropriate visibility with the user; initialize the local repository if needed.
2. Verify `.env.local`, build output, dependencies and other secrets are excluded before committing. Push the reviewed project, lockfile and migration files to the agreed repository.
3. Confirm Vercel account access and create/import the project. Configure `DATABASE_URL` as a server-side Vercel environment variable from the Neon **test** database without exposing the value in logs or chat. `DATABASE_URL_UNPOOLED` is required only where migrations are run; do not run migrations during every deployment.
4. The Vercel Production project has `BETTER_AUTH_SECRET` saved as a secret and `BETTER_AUTH_URL` configured for its production origin. Do not print or commit the secret. Verify live sign-in and content creation with the account owner; reconfigure the origin when changing domains.
5. Verify the preview is suitable for the intended audience and disclose that it is a test environment. Paid reader access, payments and customer account functionality are not implemented. PDF uploads and free previews are test features.

## Hostinger migration later

The existing VPS also hosts Xtra Time services. It runs Ubuntu 24.04, Nginx on ports 80/443, PM2 apps and PostgreSQL 17 in the existing Docker container. The container is used by the Xtra Time sites and publishes port 32768; do not change its configuration, network exposure, existing databases or roles without first understanding dependencies.

1. Establish off-VPS database backups and verify restoration. Hostinger's whole-VPS snapshot can roll all sites back together and does not replace a separately restorable database backup.
2. Create a separate Hangla database and restricted database role; test isolation and ensure PostgreSQL access for Hangla stays private to the VPS. Check connection and PostgreSQL version compatibility.
3. Rehearse a Neon export and restore into the separate target database, verify schema and data, then plan a cutover with a write pause if real data exists. Move any files stored outside PostgreSQL separately.
4. Deploy Next.js as its own process on an unused loopback port behind a domain-specific Nginx configuration. Do not disturb existing sites. Confirm DNS, renew the expired `hanglamagazine.com` certificate and verify existing certificates before changing routing.
5. Keep rollback and monitoring plans. Only switch traffic after a successful restore and smoke check.

## Immediate outstanding work

- Project pushed to `surelyshubham/hangla_hneshel` on `main` and imported into Vercel project `surelyshubhams-projects/hangla_hneshel`. The temporary domain is `https://hanglahneshel.vercel.app`. The Neon test database's pooled `DATABASE_URL` and `BETTER_AUTH_SECRET` are saved as Vercel Production secrets. The logo fix and authentication are deployed. Preview-environment deployments do not yet have the required secrets. Empty listings reflect the current test database, not a database error.
- Production build passed on 29 November after rerunning with suitable permissions; the initial sandboxed run failed to create a `.next` directory.
- Add password reset, MFA, user management, magazine editing, accessible text alternatives and paid reader entitlement checks. Consider dedicated private object storage and upload cleanup/monitoring as PDF volume grows. The customer panel is still a preview.
- Add Cashfree webhook verification and idempotent entitlement updates, Brevo messaging, backups, monitoring, and a proper production release process.

## Issue publication and homepage

The homepage shows the three newest published issues with reader links and preview covers. Both the parent magazine and the issue must be published to be visible. Administrators can change a magazine’s publication status at `/admin/magazines`; `/admin/issues` warns when a parent magazine is still a draft. The reader continues to enforce preview limits on the server.

Administrators can edit an issue's parent magazine, title, issue number, access type and preview limit under `/admin/issues`. Its PDF can be replaced separately using the chunked uploader, which validates the file before atomically replacing the stored PDF. The issue ID, reader URL and publication status remain unchanged. When the replacement has fewer pages, the preview limit is capped to the new page count. No PDF version history is retained.

The login, sample reader, PDF reader and not-found pages use the shared site logo. Public, account and admin layouts also display the logo; keep it visible when adding new page layouts.
## Homepage slides and issue covers

Administrators can manage homepage slides under `/admin/hero`, including image, title, description, internal link, order and active state. The original homepage hero remains the fallback when no slide is active. In `/admin/issues`, expand an issue and upload or remove its cover image; without a custom cover the public card uses the first preview page when permitted. Images are limited to 700 KB and converted to WebP. Run the Drizzle migrations before deploying this version.

## In-progress purchase journey — 9 December 2026

The user wants both per-issue pricing and administrator-managed subscription plans. Example amounts: INR 600 for six months and INR 1,000 for twelve months. Local changes add editable issue prices, plan administration and public plan display, protected account views, and entitlement tables and reader checks. Migrations 0006 and 0007 have been applied only to `.env.test.local`; the test branch contains disposable modified sample prices. These changes have not been deployed or fully integrated. Public registration remains disabled. Do not enable public registration while administrator roles are assigned by email without preventing privileged-account impersonation. Cashfree checkout, verified/idempotent webhook handling, transaction history, Brevo email verification and password recovery are not implemented. Do not accept real payments or claim the customer journey is complete. Review authorization, transaction integrity, subscription coverage, test real customer isolation and payment lifecycle before deployment. Credentials remain empty in `.env.example`.

## Additional in-progress security and registration work

Migration 0008 links existing application roles to immutable Better Auth user IDs, backfilled using existing email matches; requireRole now checks the linked ID. This migration was applied only on the isolated test branch. The new registration form and Brevo verification sender are disabled unless ENABLE_CUSTOMER_REGISTRATION=true and valid Brevo credentials exist. Customer session creation requires verified email; existing linked administrator/editor sessions remain allowed. Verify this end to end, including administrator access and malicious registration cases, before deployment. A Cashfree raw-body signature verification helper and unit test exist, but no Cashfree order creation, checkout, webhook endpoint, fulfillment, idempotency or payment history exists. Do not enable registration or payment or deploy these changes until the remaining implementation and tests are complete.

## Customer journey — current implementation

Customer accounts use Better Auth and email verification through Brevo. Registration stays disabled unless ENABLE_CUSTOMER_REGISTRATION=true plus BREVO_API_KEY and BREVO_SENDER_EMAIL are configured. Existing staff roles are linked to immutable auth user IDs by migration 0008; the pre-existing unmatched editor role has no login and is not linked. Individual issue and plan prices are set in admin. Migrations 0006–0009 add entitlements, plans, identity links and payment orders. Example plan prices are INR 600/6 months and INR 1000/12 months; they are editable.

Cashfree checkout remains disabled unless ENABLE_CASHFREE_CHECKOUT=true, CASHFREE_APP_ID, CASHFREE_SECRET_KEY, CASHFREE_ENV and BETTER_AUTH_URL are configured. Checkout uses server-side prices and a verified login. Signed success webhooks are independently checked against Cashfree order status, amount and currency and fulfilled transactionally with per-order and per-user locking; a repeat notification does not grant access twice. The account history shows pending/paid orders. Subscriptions are fixed-duration purchases, not automatic renewals. Failed/expired order reconciliation, refunds and chargeback workflows are not implemented; payment success email is not implemented.

Before any real launch, configure a verified Brevo sender and Cashfree sandbox account, test actual email delivery and verify/retry links, test the full hosted checkout, signed webhook delivery and recovery for missing notifications, review refunds and duplicate pending orders, then perform a security review. Real provider sandbox and production credentials were unavailable during implementation; tests use simulated responses. Configure provider dashboard webhook URL `/api/cashfree/webhook`, set the correct deployment origin and configure the flags only after review. Never put credentials in source or chat. Keep external database backups and test restore before accepting real orders. Hostinger is the intended later deployment; do not disrupt other VPS services.

## Cashfree website review

- The canonical production URL and `BETTER_AUTH_URL` are `https://www.hanglamagazine.com`. The apex redirects to it.
- The public footer and checkout link to `/contact`, `/terms-and-conditions`, `/privacy-policy`, `/refund-and-cancellation`, and `/shipping-and-delivery`. The contact page uses the confirmed support inbox `hanglahneshelbusiness@gmail.com`.
- Before requesting review, publish the registered merchant name, business address, support phone, and grievance contact on `/contact` using the `MERCHANT_*` variables in `.env.example`. Redeploy after configuring production values. The details must match the Cashfree application.
- Paid magazines are read in the account's web reader. The refund policy excludes change-of-mind refunds after access is granted and preserves legally required remedies. Support must handle duplicate charges and access failures. Cashfree reviews the merchant and site separately from the technical integration.
