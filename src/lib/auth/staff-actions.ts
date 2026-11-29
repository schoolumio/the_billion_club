"use server";

import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { query, one } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission, clientIp } from "./session";
import { clearTwoStep } from "./mfa";
import { INVITE_TTL_MINUTES, createResetToken } from "./reset";
import { normalizeEmail } from "@/lib/referrals/codes";
import { sendEmail, emailDeliveryConfigured } from "@/lib/mailer";
import { staffInvite } from "@/lib/email/templates";
import { rateLimit } from "@/lib/rate-limit";
import { headers } from "next/headers";

export interface StaffState { ok?: boolean; error?: string; message?: string; link?: string; fieldErrors?: Record<string, string[] | undefined> }

const STAFF_ROLES = ["admin", "support", "auditor"] as const;

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host ? `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}` : process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

/** True if removing admin rights / access from `userId` would leave no active admin. */
async function wouldRemoveLastAdmin(userId: string) {
  const r = await one<{ n: string }>(`SELECT count(*) n FROM users WHERE role = 'admin' AND status = 'active' AND id <> $1`, [userId]);
  return Number(r?.n ?? 0) === 0;
}

export async function inviteStaffAction(_: StaffState, form: FormData): Promise<StaffState> {
  const s = await requirePermission("admin:staff");
  const p = z.object({
    fullName: z.string().trim().min(3, "Enter their full name").max(120),
    email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
    role: z.enum(STAFF_ROLES, { message: "Choose a role" }),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) return { fieldErrors: z.flattenError(p.error).fieldErrors };
  if (!rateLimit(`invite:${s.sub}`, 20, 60 * 60_000).ok) return { error: "You've sent a lot of invitations recently. Please wait a while." };
  const emailNorm = normalizeEmail(p.data.email);
  const existing = await one<{ role: string }>(`SELECT role FROM users WHERE email_normalized = $1`, [emailNorm]);
  if (existing) return { fieldErrors: { email: [existing.role === "member" ? "This person already has a member account. Ask a developer to convert it, or invite a work email instead." : "This person is already on the team."] } };

  const unusable = await bcrypt.hash(randomBytes(32).toString("hex"), 10);
  const u = await one<{ id: string }>(
    `INSERT INTO users(member_no, email, email_normalized, password_hash, full_name, role, verification, invited_by, invited_at)
     VALUES ('TBC-STAFF-' || upper(substr(md5(random()::text),1,6)), $1, $2, $3, $4, $5, 'verified', $6, now()) RETURNING id`,
    [p.data.email, emailNorm, unusable, p.data.fullName, p.data.role, s.sub]);
  const token = await createResetToken(u!.id, "invite", INVITE_TTL_MINUTES);
  const link = `${await origin()}/reset-password?token=${token}`;
  const sent = await sendEmail(p.data.email, staffInvite({ firstName: p.data.fullName.split(" ")[0], inviter: s.name, role: p.data.role, link, hours: INVITE_TTL_MINUTES / 60 }));
  await audit({ actorId: s.sub, actorEmail: s.email, action: "STAFF_INVITED", entity: "user", entityId: u!.id, metadata: { email: p.data.email, role: p.data.role, emailStatus: sent.status }, ip: await clientIp() });
  if (!emailDeliveryConfigured() || sent.status === "failed") {
    return { ok: true, message: `${p.data.fullName} has been added, but the invitation email couldn't be sent. Copy this one-time link and send it to them privately (it expires in 72 hours):`, link };
  }
  return { ok: true, message: `Invitation sent to ${p.data.email}. The link expires in 72 hours.` };
}

async function target(form: FormData) {
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return null;
  return one<{ id: string; email: string; role: string; status: string; full_name: string }>(`SELECT id, email, role, status, full_name FROM users WHERE id = $1 AND role <> 'member'`, [id.data]);
}

export async function changeRoleAction(_: StaffState, form: FormData): Promise<StaffState> {
  const s = await requirePermission("admin:staff");
  const t = await target(form);
  const role = z.enum(STAFF_ROLES).safeParse(form.get("role"));
  if (!t || !role.success) return { error: "Choose a valid role." };
  if (t.id === s.sub) return { error: "You can't change your own role. Ask another admin." };
  if (t.role === role.data) return { ok: true, message: "No change." };
  if (t.role === "admin" && (await wouldRemoveLastAdmin(t.id))) return { error: "There must always be at least one active admin." };
  await query(`UPDATE users SET role = $2::user_role, password_changed_at = now() WHERE id = $1`, [t.id, role.data]);
  await audit({ actorId: s.sub, actorEmail: s.email, action: "STAFF_ROLE_CHANGED", entity: "user", entityId: t.id, metadata: { from: t.role, to: role.data }, ip: await clientIp() });
  return { ok: true, message: `${t.full_name} is now ${role.data === "admin" ? "an admin" : role.data === "support" ? "support" : "an auditor"}. They've been signed out so the change takes effect.` };
}

export async function setStaffActiveAction(_: StaffState, form: FormData): Promise<StaffState> {
  const s = await requirePermission("admin:staff");
  const t = await target(form);
  if (!t) return { error: "Staff member not found." };
  const activate = form.get("activate") === "1";
  if (t.id === s.sub) return { error: "You can't deactivate your own account." };
  if (!activate && t.role === "admin" && (await wouldRemoveLastAdmin(t.id))) return { error: "There must always be at least one active admin." };
  await query(`UPDATE users SET status = $2::account_status WHERE id = $1`, [t.id, activate ? "active" : "suspended"]);
  await audit({ actorId: s.sub, actorEmail: s.email, action: activate ? "STAFF_REACTIVATED" : "STAFF_DEACTIVATED", entity: "user", entityId: t.id, ip: await clientIp() });
  return { ok: true, message: activate ? `${t.full_name} can sign in again.` : `${t.full_name} has been deactivated and signed out everywhere.` };
}

export async function resetStaffTwoStepAction(_: StaffState, form: FormData): Promise<StaffState> {
  const s = await requirePermission("admin:staff");
  const t = await target(form);
  if (!t) return { error: "Staff member not found." };
  if (t.id === s.sub) return { error: "You can't reset your own two-step sign-in. Ask another admin." };
  await clearTwoStep(t.id);
  await query(`UPDATE users SET password_changed_at = now() WHERE id = $1`, [t.id]);
  await audit({ actorId: s.sub, actorEmail: s.email, action: "STAFF_TWO_STEP_RESET", entity: "user", entityId: t.id, ip: await clientIp() });
  return { ok: true, message: `Two-step sign-in reset for ${t.full_name}. They've been signed out and must set it up again next time they sign in.` };
}

export async function resendInviteAction(_: StaffState, form: FormData): Promise<StaffState> {
  const s = await requirePermission("admin:staff");
  const t = await target(form);
  if (!t) return { error: "Staff member not found." };
  const token = await createResetToken(t.id, "invite", INVITE_TTL_MINUTES);
  const link = `${await origin()}/reset-password?token=${token}`;
  const sent = await sendEmail(t.email, staffInvite({ firstName: t.full_name.split(" ")[0], inviter: s.name, role: t.role, link, hours: INVITE_TTL_MINUTES / 60 }));
  await audit({ actorId: s.sub, actorEmail: s.email, action: "STAFF_INVITE_RESENT", entity: "user", entityId: t.id, ip: await clientIp() });
  if (!emailDeliveryConfigured() || sent.status === "failed") return { ok: true, message: "Email isn't set up, so copy this new one-time link and send it privately (older links no longer work):", link };
  return { ok: true, message: `New invitation sent to ${t.email}. Older links no longer work.` };
}
