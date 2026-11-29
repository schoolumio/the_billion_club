import { SignJWT, jwtVerify } from "jose";
import type { Role } from "./roles";

export const SESSION_COOKIE = "tbc_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours

export interface SessionClaims {
  sub: string;
  email: string;
  name: string;
  role: Role;
  /** Issued-at (seconds). Sessions older than the user's last password change are rejected. */
  iat?: number;
}

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 characters");
  return new TextEncoder().encode(s);
}

export async function signSession(c: SessionClaims): Promise<string> {
  return new SignJWT({ email: c.email, name: c.name, role: c.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(c.sub)
    .setIssuedAt()
    .setIssuer("the-billion-club")
    .setAudience("tbc-web")
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: "the-billion-club", audience: "tbc-web" });
    return { sub: String(payload.sub), email: String(payload.email), name: String(payload.name), role: payload.role as Role, iat: payload.iat };
  } catch {
    return null;
  }
}

/* ------------------------- two-step sign-in ticket ------------------------- */

export const MFA_COOKIE = "tbc_mfa";
export const MFA_TTL_SECONDS = 5 * 60;

/** Short-lived proof that the password step passed; exchanged for a session after the code step. */
export async function signMfaTicket(sub: string, next: string | null): Promise<string> {
  return new SignJWT({ next: next ?? "" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setIssuedAt()
    .setIssuer("the-billion-club")
    .setAudience("tbc-mfa")
    .setExpirationTime(`${MFA_TTL_SECONDS}s`)
    .sign(secret());
}

export async function verifyMfaTicket(token: string | undefined): Promise<{ sub: string; next: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: "the-billion-club", audience: "tbc-mfa" });
    return { sub: String(payload.sub), next: String(payload.next ?? "") };
  } catch {
    return null;
  }
}
