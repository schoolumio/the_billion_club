# Technical Architecture

## Stack
Next.js 15 (App Router, React 19 Server Components & Server Actions) · TypeScript (strict) · Tailwind CSS v4 · PostgreSQL via `pg` (parameterised SQL) · `jose` JWT sessions · `bcryptjs` · `zod` validation · `lucide-react` icons · self-hosted fonts (`@fontsource`).

## Layout
```
src/
  app/(site)/          public marketing pages (static, prerendered)
  app/(auth)/          login, register
  app/dashboard/       member area (dynamic, permission-gated)
  app/admin/           admin area (dynamic, permission-gated)
  components/          ui primitives, site chrome, charts, app shell
  lib/auth/            JWT, session, RBAC matrix, server actions
  lib/db/              pool + typed query functions
  lib/finance/model.ts pure financial model (shared by pages, calculator, tests)
  lib/modules/         payments / identity / selection interfaces — disabled
  lib/content/         editorial content (FAQ, compliance, steps, roadmap)
  middleware.ts        edge auth gate for /dashboard and /admin
db/migrations/         SQL migrations (applied by scripts/migrate.ts)
scripts/               migrate, seed (demo data)
tests/                 node:test unit tests
```

## Security
- **Authentication:** bcrypt (cost 12) password hashes; HS256 JWT in an `httpOnly`, `SameSite=Lax`, `Secure` (prod) cookie, 8-hour expiry; issuer/audience checked.
- **Authorisation:** single RBAC matrix (`lib/auth/roles.ts`); enforced at the edge (middleware) *and* in every page/action (`requirePermission`). Auditors are read-only.
- **Input:** all forms validated with zod; all SQL parameterised; open-redirect protection on `next`.
- **Abuse:** rate limiting on login, registration and tickets (in-memory; swap for Redis when scaling horizontally); constant-time-style login failure path.
- **Two-step sign-in:** RFC 6238 TOTP (`src/lib/auth/totp.ts`, tested against the RFC vectors), ±30s drift, replay protection via `totp_last_step`. Secrets are AES-256-GCM encrypted at rest. After the password step the browser holds only a 5-minute signed ticket (`tbc_mfa`), exchanged for a session after the code step. Backup codes are stored as SHA-256 hashes and work once. Staff (non-demo) are redirected to set it up before any admin page loads.
- **Staff management:** admins invite staff by email (single-use 72-hour link, hashed); role changes, deactivation and two-step resets sign the person out immediately (session check on every request). Admins can't change or deactivate themselves, and the last active admin can't be removed.
- **Data rights (NDPA 2023):** members edit details and consents; email changes need a 48-hour confirmation link to the new address plus a notice to the old one; `/api/me/export` returns all personal data as JSON (audit-logged, rate-limited). Account deletion runs in one transaction: tokens, backup codes, tickets, appeals, activity and email-log rows are deleted; the user row is anonymised (name, email, phone, state, hashes, two-step cleared, status `closed`); payment records and the append-only audit log are retained without identifying details. The closing email is deliberately not logged.
- **Bot protection:** Cloudflare Turnstile on Join and Forgot password, verified server-side (`src/lib/turnstile.ts`) with the expected action per form. Tokens are single-use, so the widget resets after a failed submit. If Cloudflare is unreachable the check fails open but adds a `BOT_CHECK_UNAVAILABLE` risk flag; failures are written to the audit log as `CAPTCHA_FAILED`. Layered with the honeypot field, minimum fill time and per-network rate limits.
- **Password reset:** single-use tokens stored only as SHA-256 hashes, 1-hour expiry, newer links cancel older ones, identical response for unknown emails (no account enumeration), per-network and per-email rate limits. A reset sets `password_changed_at`; `requirePermission` rejects any session issued before it, so every device is signed out. On-screen links appear only for sample accounts when email isn't configured.
- **Audit:** `audit_logs` is append-only — a database trigger rejects UPDATE/DELETE. Logins, failures, registrations, admin views of member data, ticket and alert changes are logged with IP.
- **Headers:** HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy; `X-Powered-By` removed.
- **Money:** stored as integer kobo (`bigint`). Contributions are a ledger; status transitions `simulated → reconciled | failed | reversed`.

## Data model
`users` · `contributions` (ledger) · `announcements` · `opportunities` · `ventures` · `support_tickets` · `audit_logs` · `fraud_alerts` · `compliance_items`. Every demo-able table has `is_demo`. See `db/migrations/0001_init.sql`.

## Integration modules (post-approval)
`src/lib/modules/index.ts` defines `PaymentProvider`, `IdentityProvider` and `SelectionEngine`. Today each is a proxy that throws `FeatureNotApprovedError` (tested). To integrate:
1. Implement the interface against the licensed provider.
2. Payments: write ledger rows only from **verified webhooks**, idempotent on provider reference; reconciliation job matches custodian statements.
3. Selection: commit-reveal seed, hashed eligibility snapshot, independent observer sign-off, immutable record.
4. Gate behind a feature flag plus a recorded compliance sign-off.

## Daily places (10 million per day)
Not yet implemented; it depends on payments approval. Proposed design:
- `daily_places(day, member_id)` with a **unique constraint on (day, member_id)** (one place per person per day) and a counter enforced atomically (Redis `INCR` with a ceiling, reconciled to Postgres).
- Place is **reserved → paid → confirmed**; unpaid reservations expire after N minutes and return to the pool.
- **Virtual waiting room** in front of the purchase flow at opening time; rate limits per identity and device; bot detection.
- Pre-funded wallet debits (via a licensed partner) avoid millions of card authorisations in the opening minutes.
- USSD channel draws from the same counter for fairness.
- Each confirmed place = one selection entry for the month (pending approval of the methodology).

## Scaling path
Stateless app servers behind a load balancer; PgBouncer; read replicas for reporting; partition `contributions` by month (≈300M rows/month at full target); move aggregates to materialised views refreshed by a job; Redis for rate limiting and sessions revocation list; queue (e.g. SQS) for webhooks and notifications; CDN for static pages.

## Accessibility & performance
Semantic landmarks, skip link, visible focus, `aria-current`, `aria-live` regions on interactive diagrams, status shown as icon + text (never colour alone), chart data tables, `prefers-reduced-motion` honoured. Chart palette validated for colour-vision deficiency. Marketing pages are statically prerendered (~105–113 kB first load JS).
