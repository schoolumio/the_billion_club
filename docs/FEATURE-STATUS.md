# Feature Status

| Feature | Status | Notes |
|---|---|---|
| Public website (11 pages) | ✅ Production-ready | Content requires legal review before publication |
| Registration & sign-in | ✅ Production-ready | |
| Two-step sign-in (authenticator app) | ✅ Production-ready | Required for real staff before admin opens; optional for members; 8 single-use backup codes |
| Members' data rights (NDPA 2023) | ✅ Production-ready | Self-service: edit details, change email (confirmed by link), download all data (JSON), delete account (erasure with legal-retention anonymisation). Retention periods to be confirmed by counsel |
| Staff management | ✅ Production-ready | Invite by email (72-hour link), roles, deactivate, reset two-step; last-admin and self-lockout protection |
| Password reset ("Forgot password?") | ✅ Production-ready | Needs `RESEND_API_KEY` to email real members; single-use 1-hour links, signs out all devices |
| Role-based access control | ✅ Production-ready | admin · auditor · support · member |
| Append-only audit log | ✅ Production-ready | DB-enforced |
| Member dashboard UI | ✅ Built | Displays **simulated** ledger data |
| Admin console UI | ✅ Built | Displays **demonstration** data |
| Support ticketing | ✅ Production-ready | Add notifications/SLA tracking |
| Financial model & calculator | ✅ Built | Assumptions are placeholders pending professional review |
| Contribution ledger schema | ✅ Built | Rows are `simulated` |
| Reconciliation view | 🧪 Simulated | Real matching needs custodian integration |
| Fraud alerts | 🧪 Simulated | Detection rules not implemented; alerts are seeded |
| Impact dashboard | 🧪 Demonstration | Clearly labelled demo data |
| Payment processing | ⛔ Not implemented by design | Awaiting approvals — interface only |
| Identity verification (NIN/BVN) | ⛔ Not implemented by design | Interface only |
| Beneficiary selection | ⛔ Not implemented by design | Interface only; methodology needs approval |
| Award payouts | ⛔ Not implemented by design | — |
| Leadership profiles | 📝 Placeholder | Awaiting real, consented information |
| Partnership email | 📝 Placeholder | — |
| **Waitlist & referrals** | | |
| Waitlist landing page, registration, attribution | ✅ Production-ready | Add CAPTCHA and SMS OTP before mass campaigns |
| Email verification & security emails | ✅ Production-ready | Branded HTML + text; Admin → Email shows status, log and test button. Needs `RESEND_API_KEY` + verified domain |
| Referral links, QR, cards, flyers, share buttons | ✅ Production-ready | |
| Member referral dashboard, levels, appeals, privacy | ✅ Production-ready | |
| Leaderboard (opt-in names) | ✅ Production-ready | |
| Fraud scoring & human review | ✅ Production-ready | Tune thresholds with real data |
| Bot protection (Cloudflare Turnstile) | ✅ Production-ready | Active once the two Turnstile keys are set in Vercel |
| Admin growth, review, settings, campaigns, exports | ✅ Production-ready | |
| Admin: publish news & opportunities | ✅ Production-ready | Drafts, pinning, archive; jobs with closing dates, how-to-apply and https application links (admin & support) |
| Scheduled aggregation (cron) | ✅ Built | Daily on Vercel Hobby; move to incremental worker at scale |
| Referral rewards calculation engine | ✅ Built, **inactive** | Requires legal approval, funding and founder approval of the 1% source |
| Referral reward payouts | ⛔ Not implemented by design | Payments module disabled |
| Phone/SMS verification | 📝 Interface only | Needs licensed SMS provider |

