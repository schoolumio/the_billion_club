"use server";

import { z } from "zod";
import { audit } from "@/lib/audit";
import { requirePermission, clientIp } from "./session";
import { beginSetup, checkSecondFactor, clearTwoStep, confirmSetup, mfaStatus, replaceRecoveryCodes } from "./mfa";
import { rateLimit } from "@/lib/rate-limit";

export interface SetupState { step?: "scan" | "codes" | "done"; secret?: string; url?: string; codes?: string[]; error?: string }

export async function beginTwoStepAction(): Promise<SetupState> {
  const s = await requirePermission("member:dashboard");
  const st = await mfaStatus(s.sub);
  if (st.enabled) return { error: "Two-step sign-in is already on." };
  const r = await beginSetup(s.sub, s.email);
  return { step: "scan", secret: r.secret, url: r.url };
}

export async function confirmTwoStepAction(_: SetupState, form: FormData): Promise<SetupState> {
  const s = await requirePermission("member:dashboard");
  if (!rateLimit(`mfa-setup:${s.sub}`, 10, 10 * 60_000).ok) return { error: "Too many attempts. Please wait a few minutes." };
  const code = z.string().trim().max(10).safeParse(form.get("code"));
  const secret = String(form.get("secret") ?? ""); const url = String(form.get("url") ?? "");
  if (!code.success || !code.data) return { step: "scan", secret, url, error: "Enter the 6-digit code from your app." };
  const r = await confirmSetup(s.sub, code.data);
  if (!r.ok) return { step: "scan", secret, url, error: r.error };
  await audit({ actorId: s.sub, actorEmail: s.email, action: "TWO_STEP_ENABLED", ip: await clientIp() });
  return { step: "codes", codes: r.recoveryCodes };
}

export interface CodeState { ok?: boolean; error?: string; codes?: string[] }

/** Members may turn two-step off (with a valid code). Staff can't — an admin must reset it. */
export async function disableTwoStepAction(_: CodeState, form: FormData): Promise<CodeState> {
  const s = await requirePermission("member:dashboard");
  const st = await mfaStatus(s.sub);
  if (st.required) return { error: "Two-step sign-in is required for staff accounts. Ask an admin if you've lost your phone." };
  if (!rateLimit(`mfa-off:${s.sub}`, 6, 10 * 60_000).ok) return { error: "Too many attempts. Please wait a few minutes." };
  const ok = await checkSecondFactor(s.sub, String(form.get("code") ?? ""));
  if (!ok.ok) return { error: "That code didn't work." };
  await clearTwoStep(s.sub);
  await audit({ actorId: s.sub, actorEmail: s.email, action: "TWO_STEP_DISABLED", ip: await clientIp() });
  return { ok: true };
}

export async function newRecoveryCodesAction(_: CodeState, form: FormData): Promise<CodeState> {
  const s = await requirePermission("member:dashboard");
  if (!rateLimit(`mfa-codes:${s.sub}`, 6, 10 * 60_000).ok) return { error: "Too many attempts. Please wait a few minutes." };
  const ok = await checkSecondFactor(s.sub, String(form.get("code") ?? ""));
  if (!ok.ok) return { error: "That code didn't work." };
  const codes = await replaceRecoveryCodes(s.sub);
  await audit({ actorId: s.sub, actorEmail: s.email, action: "RECOVERY_CODES_REPLACED", ip: await clientIp() });
  return { ok: true, codes };
}

/** QR image for the setup screen (generated server-side, never sent to a third party). */
export async function qrForAction(url: string): Promise<string> {
  await requirePermission("member:dashboard");
  if (!url.startsWith("otpauth://totp/")) return "";
  const { qrSvg } = await import("@/lib/referrals/qr");
  return qrSvg(url);
}
