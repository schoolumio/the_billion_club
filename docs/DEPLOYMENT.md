# Deployment

## Environment
| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Managed PostgreSQL with TLS (`?sslmode=require`) |
| `AUTH_SECRET` | yes | ≥32 random bytes, stored in a secrets manager |
| `NEXT_PUBLIC_SITE_URL` | yes | Canonical URL for SEO metadata and sitemap |
| `DB_POOL_MAX` | no | Default 10 |
| `CRON_SECRET` | yes (for referrals) | Long random string; Vercel Cron sends it automatically |
| `RESEND_API_KEY` / `EMAIL_FROM` | **required for real members** | Sends confirmation, password-reset and security emails via Resend. Verify your domain in Resend first. `EMAIL_FROM` e.g. `The Billionaire Circle <hello@thebillionairecircle.club>`. Optional `EMAIL_REPLY_TO`. Check status and send a test from Admin → Email. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | recommended | Cloudflare Turnstile bot protection on Join and Forgot password. Without them the widget is hidden and only the honeypot, timing check and rate limits apply. Redeploy after adding (the site key is built into the page). |
| `SEED_DEMO_DATA` | no | `true` loads demo accounts on deploy when the database is empty |

## Vercel (configured)
`vercel.json` runs `npm run vercel-build`, which:
1. applies any pending SQL migrations (skipped with a warning if `DATABASE_URL` is unset),
2. loads demonstration data **only if** `SEED_DEMO_DATA=true` **and** the database has no users,
3. runs `next build`.

Set `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL` (and `SEED_DEMO_DATA=true` for a demo deployment) in Project → Settings → Environment Variables. Remove `SEED_DEMO_DATA` before real launch.

## Other targets
- **Container (AWS ECS / GCP Cloud Run / Azure):** `npm ci && npm run build && npm start` on Node 22; put behind a TLS load balancer; health check `GET /`.
- **Data residency:** consider hosting member data in-country or in an NDPC-acceptable jurisdiction — confirm with the DPO.

## Pre-launch hardening checklist
- [ ] Remove demo accounts and demo data; never run `db:seed` in production
- [ ] Email + phone verification, MFA for all staff roles
- [ ] Redis-backed rate limiting and session revocation
- [ ] Content-Security-Policy with nonces
- [ ] Centralised logging, alerting on audit-log write failures
- [ ] Automated backups + point-in-time recovery; restore drill
- [ ] Independent penetration test and code review
- [ ] DPIA, privacy notice, cookie notice, terms (legal sign-off)
- [ ] All regulated modules remain disabled until compliance sign-off

## Reverting the November 2026 upgrade

A full copy of the platform before the upgrade is kept on the branch `backup/before-upgrade-2026-11-24` (commit `02309e2`). To restore it, either point Vercel's production branch at that backup branch, or reset the working branch:

```bash
git fetch origin backup/before-upgrade-2026-11-24
git reset --hard FETCH_HEAD
git push --force-with-lease origin claude/laughing-cerf-56gi3g
```

## Reverting the December 2026 brand refresh

The cream-and-coins brand style (Plus Jakarta Sans headlines, gold italic highlights, 3D coin artwork) was added on 5 December 2026. The design before it is kept on the branch `backup/before-rebrand-2026-12-05` (commit `a7f108d`). To go back, point Vercel's production branch at that backup branch, or reset `main`:

```bash
git fetch origin backup/before-rebrand-2026-12-05
git reset --hard FETCH_HEAD
git push --force-with-lease origin HEAD:main
```
