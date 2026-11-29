import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { one, DatabaseUnavailableError } from "@/lib/db";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession, type SessionClaims } from "./jwt";
import { can, type Permission } from "./roles";

export async function getSession(): Promise<SessionClaims | null> {
  const jar = await cookies();
  return verifySession(jar.get(SESSION_COOKIE)?.value);
}

export async function startSession(c: SessionClaims) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await signSession(c), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/**
 * Server-side check that the account still exists, is active, and that the
 * session was issued after the most recent password change (so a reset signs
 * out every other device). Cached once per request.
 */
const sessionStillValid = cache(async (sub: string, iat: number | undefined): Promise<boolean> => {
  try {
    const u = await one<{ status: string; changed: number | null }>(
      `SELECT status, extract(epoch FROM password_changed_at)::bigint AS changed FROM users WHERE id = $1`, [sub]);
    if (!u || u.status !== "active") return false;
    if (u.changed && (!iat || iat < Number(u.changed))) return false;
    return true;
  } catch (e) {
    if (e instanceof DatabaseUnavailableError) throw e;
    return true;
  }
});

/** Server-side guard: use at the top of every protected page and action. */
export async function requirePermission(perm: Permission): Promise<SessionClaims> {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!(await sessionStillValid(s.sub, s.iat))) redirect("/login?expired=1");
  if (!can(s.role, perm)) redirect("/dashboard?denied=1");
  return s;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}
