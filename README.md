# Hangla Magazine Platform

Next.js + TypeScript starter for the Hangla digital magazine storefront. Magazine and blog creation use PostgreSQL. Authentication, payments, uploads, and editing existing content are not connected yet.

## Local setup

1. Install Node.js 20 or newer and run `npm install`.
2. Copy `.env.example` to `.env.local`. Set `DATABASE_URL` to your PostgreSQL application connection and `DATABASE_URL_UNPOOLED` to the direct connection for migrations. For Neon, use its pooled and direct URLs respectively; for a local PostgreSQL server the same URL can be used for both. Keep this file private.
3. Run `npm run db:migrate` to apply the existing migrations. After changing the schema, run `npm run db:generate` and commit the generated SQL and metadata before applying it.
4. Run `npm run dev`.

The public prototype uses Tiro Bangla, loaded from Google Fonts with a serif fallback. An internet connection is needed to load the font. The admin routes have no authentication and are restricted to development mode; the default development server listens only on 127.0.0.1. Keep the development server private until authentication and server-side role checks are implemented. Never use development credentials or data for production payments. Test blog posts use a placeholder editor account until real authentication is implemented.

## Current routes

- `/` — Bengali storefront landing page
- `/magazines` — sample magazine catalog
- `/subscribe` — subscription placeholder
- `/admin` — prototype admin overview
- `/admin/magazines`, `/admin/issues`, `/admin/blog` — prototype content management screens

See [PLAN.md](./PLAN.md) for the approved scope and next delivery phases.
