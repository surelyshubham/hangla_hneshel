# Hangla Magazine Platform

Next.js + TypeScript starter for the Hangla digital magazine storefront. Magazine and blog creation use PostgreSQL. Better Auth provides email/password sign-in and server-side role checks. Payments, PDF uploads, and editing existing content are not connected yet.

## Local setup

1. Install Node.js 20 or newer and run `npm install`.
2. Copy `.env.example` to `.env.local`. Set `DATABASE_URL` to your PostgreSQL application connection and `DATABASE_URL_UNPOOLED` to the direct connection for migrations. For Neon, use its pooled and direct URLs respectively; for a local PostgreSQL server the same URL can be used for both. Generate `BETTER_AUTH_SECRET` as a unique random secret of at least 32 characters and set `BETTER_AUTH_URL` to the application's origin. Keep this file private.
3. Run `npm run db:migrate` to apply the existing migrations. After changing the schema, run `npm run db:generate` and commit the generated SQL and metadata before applying it.
4. Run `npm run dev`.

The public prototype uses Tiro Bangla, loaded from Google Fonts with a serif fallback. An internet connection is needed to load the font. Create a first administrator from a trusted local terminal using `npm run admin:create -- email@example.com`; the command prompts for a hidden password and does not change existing accounts. The database configured locally is the database that will be changed. Public sign-up is disabled. Administrators can publish magazines and posts; editors can create blog drafts only. Password reset, MFA, and user management are not yet implemented. Never use development data for real payments.

## Current routes

- `/` — Bengali storefront landing page
- `/magazines` — sample magazine catalog
- `/subscribe` — subscription placeholder
- `/login` — administrator/editor sign-in
- `/admin` — protected admin overview
- `/admin/magazines`, `/admin/issues`, `/admin/blog` — prototype content management screens

See [PLAN.md](./PLAN.md) for the approved scope and next delivery phases.
