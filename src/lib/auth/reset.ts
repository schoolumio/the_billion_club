import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { query, one } from "@/lib/db";

export const RESET_TTL_MINUTES = 60;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

/** Creates a single-use reset token (only the hash is stored) and cancels any earlier unused ones. */
export const INVITE_TTL_MINUTES = 72 * 60;
export type LinkKind = "password_reset" | "invite";

export async function createResetToken(userId: string, kind: LinkKind = "password_reset", minutes = RESET_TTL_MINUTES): Promise<string> {
  await query(`UPDATE verification_tokens SET used_at = now() WHERE user_id = $1 AND kind = $2 AND used_at IS NULL`, [userId, kind]);
  const raw = randomBytes(32).toString("base64url");
  await query(
    `INSERT INTO verification_tokens(user_id, kind, token_hash, expires_at) VALUES ($1, $4, $2, now() + ($3 || ' minutes')::interval)`,
    [userId, hash(raw), String(minutes), kind],
  );
  return raw;
}

export type TokenCheck = { ok: true; userId: string; email: string; firstName: string; kind: LinkKind } | { ok: false; reason: "invalid" | "used" | "expired" };

/** Looks a token up without using it (for showing the form). */
export async function checkResetToken(raw: string): Promise<TokenCheck> {
  if (!raw || raw.length < 20) return { ok: false, reason: "invalid" };
  const t = await one<{ user_id: string; used_at: Date | null; expired: boolean; email: string; full_name: string; status: string; kind: LinkKind }>(
    `SELECT t.user_id, t.used_at, t.expires_at < now() AS expired, u.email, u.full_name, u.status, t.kind
     FROM verification_tokens t JOIN users u ON u.id = t.user_id
     WHERE t.token_hash = $1 AND t.kind IN ('password_reset', 'invite')`, [hash(raw)]);
  if (!t || t.status !== "active") return { ok: false, reason: "invalid" };
  if (t.used_at) return { ok: false, reason: "used" };
  if (t.expired) return { ok: false, reason: "expired" };
  return { ok: true, userId: t.user_id, email: t.email, firstName: t.full_name.split(" ")[0], kind: t.kind };
}

/**
 * Atomically marks the token used and sets the new password hash.
 * Returns the user id, or null if the token was already used / expired (race-safe).
 */
export async function consumeResetToken(raw: string, passwordHash: string): Promise<{ userId: string; email: string } | null> {
  const t = await one<{ user_id: string }>(
    `UPDATE verification_tokens SET used_at = now()
     WHERE token_hash = $1 AND kind IN ('password_reset', 'invite') AND used_at IS NULL AND expires_at > now()
     RETURNING user_id`, [hash(raw)]);
  if (!t) return null;
  // Setting password_changed_at signs out every existing session (see requirePermission).
  // Opening the reset link also proves the member controls the inbox, so the email counts as confirmed.
  const u = await one<{ email: string }>(
    `UPDATE users SET password_hash = $2, password_changed_at = now(), email_verified_at = COALESCE(email_verified_at, now())
     WHERE id = $1 AND status = 'active' RETURNING email`, [t.user_id, passwordHash]);
  return u ? { userId: t.user_id, email: u.email } : null;
}
