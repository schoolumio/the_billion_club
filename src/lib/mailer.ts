import "server-only";
import { query } from "@/lib/db";
import { redactSecrets, type EmailMessage } from "@/lib/email/templates";

/**
 * Email delivery via Resend (https://resend.com) when RESEND_API_KEY is set.
 * Without it, messages are only written to the email log and — for sample
 * accounts only — the UI shows the link on screen so the demo stays usable.
 *
 * The email log never stores one-time links (tokens are removed first).
 */
export const emailDeliveryConfigured = () => !!process.env.RESEND_API_KEY;
export const emailFrom = () => process.env.EMAIL_FROM || "The Billionaire Circle <no-reply@thebillionairecircle.club>";

export interface SendResult { status: "sent" | "failed" | "logged"; error?: string }

/** `log: false` skips the email log — used after an account is erased so nothing identifying is kept. */
export async function sendEmail(to: string, msg: EmailMessage, opts: { log?: boolean } = {}): Promise<SendResult> {
  let status: SendResult["status"] = "logged";
  let error: string | undefined;
  let providerId: string | null = null;
  const provider = emailDeliveryConfigured() ? "resend" : "log-only";

  if (provider === "resend") {
    try {
      const res = await fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: emailFrom(),
          to,
          subject: msg.subject,
          html: msg.html,
          text: msg.text,
          ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
          tags: [{ name: "template", value: msg.template }],
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
      if (res.ok) { status = "sent"; providerId = data.id ?? null; }
      else { status = "failed"; error = `${res.status}: ${data.message ?? data.name ?? "rejected by Resend"}`.slice(0, 300); }
    } catch (e) {
      status = "failed";
      error = (e as Error).message.slice(0, 300);
    }
    if (status === "failed") console.error(`[mailer] ${msg.template} to ${to} failed: ${error}`);
  }

  if (opts.log === false) return { status, error };
  await query(
    `INSERT INTO email_outbox(to_email, subject, body, provider, status, error, template, provider_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [to, msg.subject, redactSecrets(msg.text), provider, status, error ?? null, msg.template, providerId],
  ).catch((e) => console.error("[mailer] could not write email log", e));
  return { status, error };
}
