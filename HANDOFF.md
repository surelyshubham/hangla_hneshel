# হ্যাংলা হেঁশেল — project handoff

Last updated: 29 November 2026.

## Project and decisions

- A Bengali-only digital magazine storefront with blog content and space for advertising. The supplied হ্যাংলা হেঁশেল logo is in `public/hangla-logo.jfif` and the interface uses Tiro Bangla.
- Next.js App Router, TypeScript, Drizzle ORM and PostgreSQL. No separate Express server. Docker is not required for the app.
- Neon PostgreSQL 17 is the current **test database**. The project `hangla-magazine-test` is in the Singapore region. Later, the app and database are intended to move to the existing Hostinger VPS.
- Intended future integrations: Cashfree payments, Brevo email, PDF reading and magazine entitlements. Restaurant directory is a later phase.

## What is implemented

- Public homepage, magazine listing, blog listing and individual blog pages. They read published magazines and blog posts from PostgreSQL. Home and public listings contain empty states until content is published.
- Local admin (`/admin/magazines` and `/admin/blog`) can create drafts or publish new records. Drafts are excluded from public pages. Published content appears on the public site. Admin dashboard counts are database-backed.
- Admin has **no authentication**. Its routes and editing actions are restricted to development mode; the default development server binds to `127.0.0.1`. Do not expose the development server publicly. A production/Vercel deployment cannot use this admin until real authentication and authorization are implemented.
- Reader (`/reader`) is a UI demonstration with four sample pages followed by a lock prompt. It does not load PDFs or enforce payment access. Account pages, ad spaces and subscriptions are previews.
- The initial migration creates `users`, `magazines`, `issues` and `blog_posts`. Blog creation currently uses a placeholder editor user (`editor@hangla.invalid`); replace this with the authenticated editor when auth is implemented.

## Local setup

1. Install Node.js 20 or newer and run `npm install`.
2. Create `.env.local` using `.env.example`. Set `DATABASE_URL` to the Neon pooled connection and `DATABASE_URL_UNPOOLED` to its direct connection. The existing local `.env.local` is ignored by Git. Never commit or paste credentials in this file.
3. Run `npm run db:migrate` for a new empty test database. For a schema change, edit `src/db/schema.ts`, run `npm run db:generate`, review and commit the migration and `drizzle/meta`, then run `npm run db:migrate` against the intended test database.
4. Run `npm run dev`; open `http://127.0.0.1:3000`. Local editing screens are at `/admin`.
5. Run `npm run typecheck`, `npm run lint` and `npm run build` before a deployment. The Neon development environment is test-only; use a separate production database before taking real payments.

## GitHub and temporary Vercel preview

The intended repository is `https://github.com/surelyshubham/hangla_hneshel`, provided by the user. It is public and initially contained a README-only commit. The connected GitHub app was signed in as `vonglass` and did not have push permission for this repository.

1. Obtain the intended GitHub repository URL/account and choose the appropriate visibility with the user; initialize the local repository if needed.
2. Verify `.env.local`, build output, dependencies and other secrets are excluded before committing. Push the reviewed project, lockfile and migration files to the agreed repository.
3. Confirm Vercel account access and create/import the project. Configure `DATABASE_URL` as a server-side Vercel environment variable from the Neon **test** database without exposing the value in logs or chat. `DATABASE_URL_UNPOOLED` is required only where migrations are run; do not run migrations during every deployment.
4. Deploy and verify the public homepage, magazine listing and blog pages. Vercel preview will not provide a working admin in production mode. **Do not remove the admin guard** to make a public preview editable; implement authentication and role checks first.
5. Verify the preview is suitable for the intended audience and disclose that it is a test environment. Paid reader access, payments, PDF uploads and account functionality are not implemented.

## Hostinger migration later

The existing VPS also hosts Xtra Time services. It runs Ubuntu 24.04, Nginx on ports 80/443, PM2 apps and PostgreSQL 17 in the existing Docker container. The container is used by the Xtra Time sites and publishes port 32768; do not change its configuration, network exposure, existing databases or roles without first understanding dependencies.

1. Establish off-VPS database backups and verify restoration. Hostinger's whole-VPS snapshot can roll all sites back together and does not replace a separately restorable database backup.
2. Create a separate Hangla database and restricted database role; test isolation and ensure PostgreSQL access for Hangla stays private to the VPS. Check connection and PostgreSQL version compatibility.
3. Rehearse a Neon export and restore into the separate target database, verify schema and data, then plan a cutover with a write pause if real data exists. Move any files stored outside PostgreSQL separately.
4. Deploy Next.js as its own process on an unused loopback port behind a domain-specific Nginx configuration. Do not disturb existing sites. Confirm DNS, renew the expired `hanglamagazine.com` certificate and verify existing certificates before changing routing.
5. Keep rollback and monitoring plans. Only switch traffic after a successful restore and smoke check.

## Immediate outstanding work

- Project pushed to `surelyshubham/hangla_hneshel` on `main` and imported into Vercel project `surelyshubhams-projects/hangla_hneshel`. The temporary domain is `https://hanglahneshel.vercel.app`. The Neon test database's pooled `DATABASE_URL` is saved as a Vercel Production secret. The deployed homepage, magazine and story listings loaded successfully after redeployment; the production admin returned 404 as designed. Preview-environment deployments do not yet have this secret. The empty listings reflect the current test database, not a database error.
- Production build passed on 29 November after rerunning with suitable permissions; the initial sandboxed run failed to create a `.next` directory.
- Implement authentication, roles and server-side authorization before allowing a public administrator to create or change content. Add editing, PDF upload/storage and actual reader access checks.
- Add Cashfree webhook verification and idempotent entitlement updates, Brevo messaging, backups, monitoring, and a proper production release process.
