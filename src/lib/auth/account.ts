import "server-only";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { query, one, transaction, koboToNaira } from "@/lib/db";
import { maskName, referralUrl } from "@/lib/referrals/codes";
import { getConfig } from "@/lib/referrals/server";

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

/* ------------------------------ email change ------------------------------ */

export async function createEmailChangeToken(userId: string, newEmail: string): Promise<string> {
  await query(`UPDATE verification_tokens SET used_at = now() WHERE user_id = $1 AND kind = 'email_change' AND used_at IS NULL`, [userId]);
  await query(`UPDATE users SET pending_email = $2 WHERE id = $1`, [userId, newEmail]);
  const raw = randomBytes(32).toString("base64url");
  await query(`INSERT INTO verification_tokens(user_id, kind, token_hash, expires_at) VALUES ($1, 'email_change', $2, now() + interval '48 hours')`, [userId, hash(raw)]);
  return raw;
}

export async function consumeEmailChangeToken(raw: string): Promise<{ ok: true; userId: string; oldEmail: string; newEmail: string } | { ok: false; reason: string }> {
  if (!raw || raw.length < 20) return { ok: false, reason: "invalid" };
  return transaction(async (q) => {
    const t = (await q<{ id: string; user_id: string }>(
      `UPDATE verification_tokens SET used_at = now() WHERE token_hash = $1 AND kind = 'email_change' AND used_at IS NULL AND expires_at > now() RETURNING id, user_id`, [hash(raw)]))[0];
    if (!t) return { ok: false as const, reason: "expired" };
    const u = (await q<{ email: string; pending_email: string | null; status: string }>(`SELECT email, pending_email, status FROM users WHERE id = $1 FOR UPDATE`, [t.user_id]))[0];
    if (!u?.pending_email || u.status !== "active") return { ok: false as const, reason: "invalid" };
    const { normalizeEmail } = await import("@/lib/referrals/codes");
    const norm = normalizeEmail(u.pending_email);
    const taken = (await q(`SELECT 1 FROM users WHERE email_normalized = $1 AND id <> $2`, [norm, t.user_id]))[0];
    if (taken) return { ok: false as const, reason: "taken" };
    await q(`UPDATE users SET email = pending_email, email_normalized = $2, email_verified_at = now(), pending_email = NULL WHERE id = $1`, [t.user_id, norm]);
    return { ok: true as const, userId: t.user_id, oldEmail: u.email, newEmail: u.pending_email };
  });
}

/* ------------------------------ data export ------------------------------- */

/** Everything we hold about a member, in plain language, for the right of access. */
export async function buildDataExport(userId: string) {
  const u = await one<Record<string, unknown> & { referral_code: string; full_name: string }>(
    `SELECT member_no, full_name, email, phone, state, role, verification, status, created_at, email_verified_at, last_login_at,
            referral_code, leaderboard_opt_in, leaderboard_alias, marketing_consent, totp_enabled_at IS NOT NULL AS two_step_on, pending_email
     FROM users WHERE id = $1`, [userId]);
  if (!u) return null;
  const { config } = await getConfig();
  const [referredBy, referrals, payments, tickets, rewards, emails, events] = await Promise.all([
    one(`SELECT r.code_used AS invite_code_used, r.source, r.campaign_slug AS campaign, r.status, r.created_at AS joined_at FROM referrals r WHERE r.referred_id = $1`, [userId]),
    query<{ full_name: string; status: string; created_at: Date }>(`SELECT u.full_name, r.status, r.created_at FROM referrals r JOIN users u ON u.id = r.referred_id WHERE r.referrer_id = $1 ORDER BY r.created_at`, [userId]),
    query<{ contribution_date: Date; amount_kobo: string; channel: string; reference: string; status: string; is_demo: boolean }>(`SELECT contribution_date, amount_kobo, channel, reference, status, is_demo FROM contributions WHERE user_id = $1 ORDER BY contribution_date`, [userId]),
    query(`SELECT subject, category, body AS message, status, created_at FROM support_tickets WHERE user_id = $1 ORDER BY created_at`, [userId]),
    query(`SELECT rr.run_date AS day, w.eligible_referrals, w.amount_kobo, w.status FROM referral_rewards w JOIN referral_reward_runs rr ON rr.id = w.run_id WHERE w.user_id = $1 AND rr.status <> 'simulation' ORDER BY rr.run_date`, [userId]),
    query(`SELECT created_at AS sent_at, subject, status FROM email_outbox WHERE lower(to_email) = lower($1) ORDER BY id`, [u.email]),
    query(`SELECT created_at AS at, action, ip FROM audit_logs WHERE actor_id = $1 ORDER BY id DESC LIMIT 500`, [userId]),
  ]);
  return {
    about: "This file contains the personal data The Billionaire Circle holds about you, provided under the Nigeria Data Protection Act 2023. Names of people you invited are shortened to protect their privacy. Security signals (device and network) are stored only as one-way hashes and cannot be shown.",
    exportedAt: new Date().toISOString(),
    account: { ...u, referral_link: referralUrl(config.baseUrl, u.referral_code) },
    youWereInvited: referredBy ?? null,
    peopleYouInvited: referrals.map((r) => ({ name: maskName(r.full_name), status: r.status, joined: r.created_at })),
    payments: payments.map((p) => ({ date: p.contribution_date, amount_naira: koboToNaira(p.amount_kobo), channel: p.channel, reference: p.reference, status: p.status, sampleData: p.is_demo })),
    supportRequests: tickets,
    referralRewards: rewards,
    emailsWeSentYou: emails,
    accountActivity: events,
  };
}

/* ------------------------------ account deletion -------------------------- */

/**
 * Erases a member's personal data. Records that the law requires us to keep
 * (payments, the security/audit log) are retained but no longer identify them.
 */
export async function eraseMemberAccount(userId: string): Promise<{ email: string; firstName: string } | null> {
  const unusable = await bcrypt.hash(randomBytes(32).toString("hex"), 10);
  return transaction(async (q) => {
    const u = (await q<{ email: string; full_name: string; role: string; status: string }>(`SELECT email, full_name, role, status FROM users WHERE id = $1 FOR UPDATE`, [userId]))[0];
    if (!u || u.role !== "member" || u.status === "closed") return null;
    await q(`DELETE FROM verification_tokens WHERE user_id = $1`, [userId]);
    await q(`DELETE FROM recovery_codes WHERE user_id = $1`, [userId]);
    await q(`DELETE FROM referral_daily_activity WHERE referrer_id = $1`, [userId]);
    await q(`DELETE FROM referral_appeals WHERE user_id = $1`, [userId]);
    await q(`DELETE FROM referral_stats WHERE user_id = $1`, [userId]);
    await q(`DELETE FROM support_tickets WHERE user_id = $1`, [userId]);
    await q(`DELETE FROM email_outbox WHERE lower(to_email) = lower($1)`, [u.email]);
    await q(
      `UPDATE users SET full_name = 'Deleted member', email = 'deleted+' || id || '@deleted.invalid', email_normalized = 'deleted+' || id || '@deleted.invalid',
         phone = NULL, phone_normalized = NULL, state = NULL, password_hash = $2, leaderboard_opt_in = false, leaderboard_alias = NULL,
         marketing_consent = false, signup_ip_hash = NULL, signup_device_hash = NULL, pending_email = NULL,
         totp_secret_enc = NULL, totp_pending_enc = NULL, totp_enabled_at = NULL, totp_last_step = NULL,
         status = 'closed', closed_at = now(), password_changed_at = now()
       WHERE id = $1`, [userId, unusable]);
    return { email: u.email, firstName: u.full_name.split(" ")[0] };
  });
}
