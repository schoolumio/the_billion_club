import "server-only";
import { createHash } from "node:crypto";
import { query, one } from "@/lib/db";
import { open, seal } from "./secretbox";
import { generateRecoveryCodes, generateSecret, normalizeRecoveryCode, otpauthUrl, verifyTotp } from "./totp";

const hashCode = (c: string) => createHash("sha256").update(`tbc-recovery:${normalizeRecoveryCode(c)}`).digest("hex");

export interface MfaStatus { enabled: boolean; enabledAt: Date | null; recoveryLeft: number; required: boolean; isStaff: boolean }

/** Staff (except sample/demo accounts) must use two-step sign-in. */
export async function mfaStatus(userId: string): Promise<MfaStatus> {
  const u = await one<{ totp_enabled_at: Date | null; role: string; is_demo: boolean; left: string }>(
    `SELECT u.totp_enabled_at, u.role, u.is_demo, (SELECT count(*) FROM recovery_codes r WHERE r.user_id = u.id AND r.used_at IS NULL) AS left FROM users u WHERE u.id = $1`, [userId]);
  const isStaff = !!u && u.role !== "member";
  return { enabled: !!u?.totp_enabled_at, enabledAt: u?.totp_enabled_at ?? null, recoveryLeft: Number(u?.left ?? 0), isStaff, required: isStaff && !u?.is_demo };
}

/** Step 1 of setup: create a new secret (kept "pending" until confirmed with a code). */
export async function beginSetup(userId: string, email: string) {
  const secret = generateSecret();
  await query(`UPDATE users SET totp_pending_enc = $2 WHERE id = $1`, [userId, seal(secret)]);
  return { secret, url: otpauthUrl(secret, email) };
}

/** Step 2: confirm with a code from the app. Returns one-time recovery codes. */
export async function confirmSetup(userId: string, code: string): Promise<{ ok: true; recoveryCodes: string[] } | { ok: false; error: string }> {
  const u = await one<{ totp_pending_enc: string | null }>(`SELECT totp_pending_enc FROM users WHERE id = $1`, [userId]);
  if (!u?.totp_pending_enc) return { ok: false, error: "Setup has expired. Please start again." };
  const v = verifyTotp(open(u.totp_pending_enc), code);
  if (!v.ok) return { ok: false, error: "That code didn't match. Check the time on your phone is set automatically, then try the newest code." };
  await query(`UPDATE users SET totp_secret_enc = totp_pending_enc, totp_pending_enc = NULL, totp_enabled_at = now(), totp_last_step = $2 WHERE id = $1`, [userId, v.step]);
  return { ok: true, recoveryCodes: await replaceRecoveryCodes(userId) };
}

export async function replaceRecoveryCodes(userId: string): Promise<string[]> {
  const codes = generateRecoveryCodes();
  await query(`DELETE FROM recovery_codes WHERE user_id = $1`, [userId]);
  for (const c of codes) await query(`INSERT INTO recovery_codes(user_id, code_hash) VALUES ($1, $2)`, [userId, hashCode(c)]);
  return codes;
}

/** Checks an authenticator code (or a one-time recovery code) for an account with two-step on. */
export async function checkSecondFactor(userId: string, input: string): Promise<{ ok: true; method: "app" | "recovery" } | { ok: false }> {
  const u = await one<{ totp_secret_enc: string | null; totp_last_step: string | null }>(`SELECT totp_secret_enc, totp_last_step FROM users WHERE id = $1`, [userId]);
  if (!u?.totp_secret_enc) return { ok: false };
  const digits = input.replace(/\s/g, "");
  if (/^\d{6}$/.test(digits)) {
    const v = verifyTotp(open(u.totp_secret_enc), digits, { lastStep: u.totp_last_step == null ? null : Number(u.totp_last_step) });
    if (!v.ok) return { ok: false };
    // Conditional update makes concurrent re-use of the same code impossible.
    const r = await one(`UPDATE users SET totp_last_step = $2 WHERE id = $1 AND (totp_last_step IS NULL OR totp_last_step < $2) RETURNING id`, [userId, v.step]);
    return r ? { ok: true, method: "app" } : { ok: false };
  }
  if (normalizeRecoveryCode(input).length === 8) {
    const r = await one(`UPDATE recovery_codes SET used_at = now() WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL RETURNING id`, [userId, hashCode(input)]);
    return r ? { ok: true, method: "recovery" } : { ok: false };
  }
  return { ok: false };
}

/** Turns two-step off (member choice, or an admin reset for a staff member who lost their phone). */
export async function clearTwoStep(userId: string) {
  await query(`UPDATE users SET totp_secret_enc = NULL, totp_pending_enc = NULL, totp_enabled_at = NULL, totp_last_step = NULL WHERE id = $1`, [userId]);
  await query(`DELETE FROM recovery_codes WHERE user_id = $1`, [userId]);
}
