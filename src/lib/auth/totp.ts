/**
 * Time-based one-time passwords (RFC 6238 / RFC 4226) for authenticator apps.
 * Pure and dependency-free apart from node:crypto, so it is unit-tested directly.
 */
import { createHmac, randomBytes } from "node:crypto";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const STEP_SECONDS = 30;
export const DIGITS = 6;

export function base32Encode(buf: Uint8Array): string {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0, value = 0; const out: number[] = [];
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

export const generateSecret = () => base32Encode(randomBytes(20));

export function hotp(secret: Buffer, counter: number, digits = DIGITS): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", secret).update(msg).digest();
  const off = h[h.length - 1] & 0xf;
  const bin = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}

export const stepAt = (ms: number) => Math.floor(ms / 1000 / STEP_SECONDS);

/**
 * Accepts the current code or one step either side (clock drift), and refuses
 * any step at or before `lastStep` so a code can't be used twice.
 */
export function verifyTotp(secretB32: string, code: string, opts: { now?: number; lastStep?: number | null; window?: number } = {}): { ok: true; step: number } | { ok: false } {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return { ok: false };
  const key = base32Decode(secretB32);
  const now = stepAt(opts.now ?? Date.now());
  const w = opts.window ?? 1;
  for (let d = -w; d <= w; d++) {
    const step = now + d;
    if (opts.lastStep != null && step <= opts.lastStep) continue;
    if (timingSafeEqualStr(hotp(key, step), c)) return { ok: true, step };
  }
  return { ok: false };
}

function timingSafeEqualStr(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export function otpauthUrl(secretB32: string, account: string, issuer = "The Billionaire Circle") {
  const label = encodeURIComponent(`${issuer}:${account}`);
  return `otpauth://totp/${label}?secret=${secretB32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${DIGITS}&period=${STEP_SECONDS}`;
}

/** 8 backup codes like "K7Q2-M9XD". Unambiguous characters only. */
export function generateRecoveryCodes(n = 8): string[] {
  const A = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  return Array.from({ length: n }, () => {
    const b = randomBytes(8);
    const s = Array.from(b, (x) => A[x % A.length]).join("");
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  });
}
export const normalizeRecoveryCode = (s: string) => s.toUpperCase().replace(/[^0-9A-Z]/g, "");
