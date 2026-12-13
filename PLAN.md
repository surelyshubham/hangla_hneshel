# Hangla Magazine Platform — MVP Plan

**Status:** Approved working plan. This replaces the earlier plan that specified NestJS, Docker, Redis, and a monorepo.

## Product and launch scope

Launch as a digital magazine storefront. Visitors can browse and read configurable free previews without an account. Subscribers can read eligible premium issues while their subscription is active. A one-time issue purchase grants ongoing access to that issue. Editors create and edit blog drafts; administrators publish magazines/issues and blog posts and manage the platform. The later restaurant directory is out of scope for this MVP.

## Agreed stack

- Next.js with TypeScript for public UI and backend routes.
- PostgreSQL on the Hostinger VPS, introduced after the initial UI/foundation phase.
- Typed database access with Drizzle ORM and committed schema migrations.
- Cashfree for Indian payments; access is granted only after a verified webhook.
- Brevo for transactional email.
- PDF page reader for magazines.
- Direct Node.js deployment on Hostinger with Nginx and PM2 or systemd; no Docker and no Vercel.
- GitHub Actions for deployment, to be addressed in the VPS phase.

## Roles and permissions

| Role | Capabilities |
|---|---|
| Visitor | Browse catalog, view public articles and configurable free previews; no login required. |
| Subscriber/reader | Manage account and read eligible premium issues while subscription is active; retain individually purchased issues. |
| Editor | Create and edit blog drafts; cannot publish unless separately granted permission. |
| Administrator | Publish and manage magazines, issues, blog posts, users, pricing, and site settings. |

Use least-privilege checks on every server-side mutation and protected content request. Record administrator actions and payment state transitions for support and audit.

## Access and commerce rules

1. Preview page count is configurable per issue, with a site default.
2. A live subscription grants access only to issues included in its plan.
3. A completed individual purchase grants lasting access to that issue, including after subscription expiry.
4. Never grant access based only on a browser redirect; verify Cashfree webhook signatures and reconcile payment state server-side.
5. Prevent duplicate webhook processing with provider event/order identifiers and database uniqueness constraints.

## Delivery phases

### Phase 1 — Confirm MVP and product rules (done)

Roles, launch scope, Cashfree, Brevo, PDF reader, access rules, and later restaurant directory scope have been agreed.

### Phase 2 — Data model and access design (approved; implement with foundation)

Define users/roles, blog posts, magazines, issues, plans, subscriptions, purchases, payment events, reading progress, and audit events. Add constraints for unique slugs, provider event IDs, and entitlements. The MVP schema should be small and migrations should be reversible where practical.

### Phase 3 — App foundation and first screens (current)

- Next.js App Router + TypeScript, lint/type-check scripts, Drizzle and PostgreSQL configuration.
- One development database is acceptable initially; do not put live customer/payment data in it. Before launch, provision a separate production database and keep its connection secret separate (a single `.env` file is not a requirement).
- Public landing/catalog/article screens with realistic sample content.
- Basic admin shell with magazine, issue, and blog-draft screens. Until authentication is implemented, clearly treat it as a UI prototype, not a protected production admin.
- Local run/setup instructions. Do not begin VPS configuration yet.

**Exit criteria:** app starts locally, TypeScript checks pass, migrations can be generated/applied when a local PostgreSQL URL is configured, and public/admin prototype screens are navigable.

### Phase 4 — Authentication and authorization

Implement registration/login, email verification/reset through Brevo, session management, roles, protected admin routes, and authorization checks in server actions/route handlers. Create the first administrator securely through a seed/CLI path rather than an open public role selector.

### Phase 5 — Content management and public catalog

Implement database-backed magazine, issue, category, and blog workflows; editorial draft/review/publish states; uploads to object storage; public catalog and article pages; and SEO metadata.

### Phase 6 — PDF reader and entitlements

Build the page-based PDF reader, configurable previews, access checks, bookmarks/progress, mobile behavior, and protected delivery. Avoid promising DRM: content rendered for a browser can be captured.

### Phase 7 — Cashfree payments and subscriptions

Add one-time purchases and the agreed subscription plan(s), Cashfree order creation, verified/idempotent webhooks, payment history, entitlement updates, and sandbox reconciliation.

### Phase 8 — Brevo notifications and launch readiness

Send verification, receipts, and subscription notices through Brevo. Add audit visibility, logging, security review, backup/restore procedure, and end-to-end checks.

### Phase 9 — Hostinger VPS and CI/CD

Provision PostgreSQL and Node.js app on Hostinger; restrict database networking; configure Nginx/HTTPS, process manager, off-server database backups, GitHub Actions SSH deploy, migrations, smoke check, and rollback. Keep this phase deferred until requested.

### Later phase — Restaurant directory

Scope and design the restaurant directory after the magazine storefront is operating; do not mix it into the first launch.

The [customer journey fix plan](docs/superpowers/plans/2026-12-13-popup-booking-approval.md) covers the catalogue, reader, loading, and subscription findings from both recordings, along with pop-up approval, deposits, refunds, and booking emails in sandbox.

## Decisions deliberately deferred

- Final subscription plan/pricing and included-issue rules.
- Object-storage provider and PDF rendering library.
- Exact authentication method and session library.
- Brand assets and final visual identity.
- VPS sizing, domain/DNS changes, and deployment workflow details.

## Operational guardrails

- Never commit credentials or payment secrets.
- Use migrations for schema changes; do not hand-edit production schema.
- Back up PostgreSQL off the VPS and periodically test restoration.
- Store PDFs/covers in object storage rather than PostgreSQL or the app release directory.
- Maintain a production database separate from development before accepting real users or payments.
- Keep admin actions and payment transitions traceable without logging secrets or full payment credentials.
