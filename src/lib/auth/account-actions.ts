"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { query, one } from "@/lib/db";
import { audit } from "@/lib/audit";
import { clientIp, endSession, requirePermission } from "./session";
import { checkSecondFactor } from "./mfa";
import { createEmailChangeToken, eraseMemberAccount } from "./account";
import { normalizeEmail, normalizePhone } from "@/lib/referrals/codes";
import { emailDeliveryConfigured, sendEmail } from "@/lib/mailer";
import { accountClosed, emailChangeConfirm, emailChangeNotice } from "@/lib/email/templates";
import { rateLimit } from "@/lib/rate-limit";

export interface AccountState { ok?: boolean; message?: string; error?: string; demoLink?: string; fieldErrors?: Record<string, string[] | undefined> }

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host ? `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}` : process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

/* -------------------------------- details --------------------------------- */

export async function updateDetailsAction(_: AccountState, form: FormData): Promise<AccountState> {
  const s = await requirePermission("member:dashboard");
  const p = z.object({
    fullName: z.string().trim().min(3, "Enter your full name").max(120),
    phone: z.string().trim().refine((v) => !!normalizePhone(v), "Enter a valid Nigerian phone number"),
    state: z.string().trim().min(2, "Choose your state").max(40),
    marketingConsent: z.string().optional(),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) return { fieldErrors: z.flattenError(p.error).fieldErrors };
  const phoneNorm = normalizePhone(p.data.phone)!;
  const taken = await one(`SELECT 1 FROM users WHERE phone_normalized = $1 AND id <> $2`, [phoneNorm, s.sub]);
  if (taken) return { fieldErrors: { phone: ["This phone number is already used by another account"] } };
  const before = await one<{ full_name: string; phone: string | null; state: string | null; marketing_consent: boolean }>(`SELECT full_name, phone, state, marketing_consent FROM users WHERE id = $1`, [s.sub]);
  await query(`UPDATE users SET full_name = $2, phone = $3, phone_normalized = $4, state = $5, marketing_consent = $6 WHERE id = $1`,
    [s.sub, p.data.fullName, p.data.phone, phoneNorm, p.data.state, p.data.marketingConsent === "on"]);
  const changed = before ? (["full_name", "phone", "state", "marketing_consent"] as const).filter((k) => String(before[k]) !== String({ full_name: p.data.fullName, phone: p.data.phone, state: p.data.state, marketing_consent: p.data.marketingConsent === "on" }[k])) : [];
  await audit({ actorId: s.sub, actorEmail: s.email, action: "PROFILE_UPDATED", entity: "user", entityId: s.sub, metadata: { changed }, ip: await clientIp() });
  return { ok: true, message: changed.length ? "Your details have been saved." : "Nothing changed." };
}

/* ------------------------------ email change ------------------------------ */

export async function requestEmailChangeAction(_: AccountState, form: FormData): Promise<AccountState> {
  const s = await requirePermission("member:dashboard");
  const p = z.object({ newEmail: z.string().trim().toLowerCase().email("Enter a valid email address").max(200), password: z.string().min(1, "Enter your password") }).safeParse(Object.fromEntries(form));
  if (!p.success) return { fieldErrors: z.flattenError(p.error).fieldErrors };
  if (!rateLimit(`email-change:${s.sub}`, 3, 60 * 60_000).ok) return { error: "Too many requests. Please try again in an hour." };
  const u = await one<{ password_hash: string; email: string; full_name: string; is_demo: boolean }>(`SELECT password_hash, email, full_name, is_demo FROM users WHERE id = $1`, [s.sub]);
  if (!u || !(await bcrypt.compare(p.data.password, u.password_hash))) return { fieldErrors: { password: ["That password isn't right"] } };
  const norm = normalizeEmail(p.data.newEmail);
  if (norm === normalizeEmail(u.email)) return { fieldErrors: { newEmail: ["That's already your email address"] } };
  if (await one(`SELECT 1 FROM users WHERE email_normalized = $1`, [norm])) return { fieldErrors: { newEmail: ["That email is already used by another account"] } };
  const token = await createEmailChangeToken(s.sub, p.data.newEmail);
  const link = `${await origin()}/verify-email-change?token=${token}`;
  const first = u.full_name.split(" ")[0];
  await sendEmail(p.data.newEmail, emailChangeConfirm({ firstName: first, newEmail: p.data.newEmail, link }));
  await sendEmail(u.email, emailChangeNotice({ firstName: first, newEmail: p.data.newEmail }));
  await audit({ actorId: s.sub, actorEmail: s.email, action: "EMAIL_CHANGE_REQUESTED", entity: "user", entityId: s.sub, ip: await clientIp() });
  return {
    ok: true,
    message: `We've sent a confirmation link to ${p.data.newEmail}. Your email won't change until you click it (within 48 hours).`,
    demoLink: !emailDeliveryConfigured() && u.is_demo ? link : undefined,
  };
}

/* ------------------------------ delete account ---------------------------- */

export async function deleteAccountAction(_: AccountState, form: FormData): Promise<AccountState> {
  const s = await requirePermission("member:dashboard");
  if (s.role !== "member") return { error: "Staff accounts are closed by an admin from Staff & access." };
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") return { fieldErrors: { confirm: ["Type DELETE to confirm"] } };
  if (!rateLimit(`delete:${s.sub}`, 5, 60 * 60_000).ok) return { error: "Too many attempts. Please try again later." };
  const u = await one<{ password_hash: string; two_step: boolean }>(`SELECT password_hash, totp_enabled_at IS NOT NULL AS two_step FROM users WHERE id = $1`, [s.sub]);
  if (!u || !(await bcrypt.compare(String(form.get("password") ?? ""), u.password_hash))) return { fieldErrors: { password: ["That password isn't right"] } };
  if (u.two_step && !(await checkSecondFactor(s.sub, String(form.get("code") ?? ""))).ok) return { fieldErrors: { code: ["Enter a current code from your authenticator app (or a backup code)"] } };

  const ip = await clientIp();
  const erased = await eraseMemberAccount(s.sub);
  if (!erased) return { error: "This account can't be deleted here. Please contact support." };
  await audit({ actorId: s.sub, action: "ACCOUNT_DELETED_BY_MEMBER", entity: "user", entityId: s.sub, ip });
  await sendEmail(erased.email, accountClosed({ firstName: erased.firstName }), { log: false }).catch(() => {});
  await endSession();
  redirect("/goodbye");
}
