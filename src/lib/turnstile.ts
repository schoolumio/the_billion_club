/**
 * Cloudflare Turnstile bot protection (server-side verification).
 *
 * Configure with:
 *   NEXT_PUBLIC_TURNSTILE_SITE_KEY  — public, used by the widget in the browser
 *   TURNSTILE_SECRET_KEY            — secret, used only on the server
 *
 * If no secret is set, checks are skipped (the honeypot, timing check and rate
 * limits still apply) so local development and previews keep working.
 *
 * If Cloudflare can't be reached, we FAIL OPEN and report `unavailable`, so an
 * outage never stops real people joining; callers add a risk flag instead.
 */
export type TurnstileResult =
  | { ok: true; skipped?: boolean; unavailable?: boolean }
  | { ok: false; reason: "missing" | "invalid" | "action_mismatch" };

export const TURNSTILE_FIELD = "cf-turnstile-response";

export function turnstileConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return !!env.TURNSTILE_SECRET_KEY && !!env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
}

export async function verifyTurnstile(
  token: string | null | undefined,
  opts: { ip?: string; action?: string; env?: Record<string, string | undefined>; fetchImpl?: typeof fetch } = {},
): Promise<TurnstileResult> {
  const env = opts.env ?? process.env;
  if (!turnstileConfigured(env)) return { ok: true, skipped: true };
  if (!token || token.length > 2048) return { ok: false, reason: "missing" };

  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY!, response: token });
  if (opts.ip && opts.ip !== "unknown") body.set("remoteip", opts.ip);
  const url = env.TURNSTILE_VERIFY_URL || "https://challenges.cloudflare.com/turnstile/v0/siteverify";
  try {
    const res = await (opts.fetchImpl ?? fetch)(url, { method: "POST", body, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return { ok: true, unavailable: true };
    const data = (await res.json()) as { success?: boolean; action?: string; "error-codes"?: string[] };
    if (!data.success) return { ok: false, reason: "invalid" };
    if (opts.action && data.action && data.action !== opts.action) return { ok: false, reason: "action_mismatch" };
    return { ok: true };
  } catch {
    return { ok: true, unavailable: true };
  }
}
