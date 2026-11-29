import { test } from "node:test";
import assert from "node:assert/strict";
import { base32Decode, base32Encode, generateRecoveryCodes, generateSecret, hotp, normalizeRecoveryCode, otpauthUrl, stepAt, verifyTotp } from "../src/lib/auth/totp.ts";

const RFC_SECRET = Buffer.from("12345678901234567890"); // RFC 6238 test key (SHA-1)

test("matches the RFC 6238 test vectors", () => {
  // 8-digit vectors from the RFC; our codes are the last 6 digits.
  const cases: [number, string][] = [[59, "94287082"], [1111111109, "07081804"], [1234567890, "89005924"], [2000000000, "69279037"]];
  for (const [t, code] of cases) assert.equal(hotp(RFC_SECRET, Math.floor(t / 30), 8), code);
});

test("base32 round-trips", () => {
  const s = generateSecret();
  assert.match(s, /^[A-Z2-7]{32}$/);
  assert.equal(base32Encode(base32Decode(s)), s);
});

test("accepts the current code and one step of drift, rejects others", () => {
  const secret = base32Encode(RFC_SECRET);
  const now = 1_700_000_000_000;
  const code = (offsetSteps: number) => hotp(RFC_SECRET, stepAt(now) + offsetSteps);
  assert.equal(verifyTotp(secret, code(0), { now }).ok, true);
  assert.equal(verifyTotp(secret, code(-1), { now }).ok, true);
  assert.equal(verifyTotp(secret, code(1), { now }).ok, true);
  assert.equal(verifyTotp(secret, code(-3), { now }).ok, false);
  assert.equal(verifyTotp(secret, "12345", { now }).ok, false);
  assert.equal(verifyTotp(secret, "abcdef", { now }).ok, false);
});

test("a code can't be used twice", () => {
  const secret = base32Encode(RFC_SECRET);
  const now = 1_700_000_000_000;
  const c = hotp(RFC_SECRET, stepAt(now));
  const first = verifyTotp(secret, c, { now });
  assert.equal(first.ok, true);
  assert.equal(verifyTotp(secret, c, { now, lastStep: first.ok ? first.step : null }).ok, false);
});

test("otpauth link and recovery codes", () => {
  const u = otpauthUrl("ABC", "admin@tbc.ng");
  assert.ok(u.startsWith("otpauth://totp/The%20Billionaire%20Circle%3Aadmin%40tbc.ng?secret=ABC"));
  const codes = generateRecoveryCodes();
  assert.equal(codes.length, 8);
  assert.equal(new Set(codes).size, 8);
  for (const c of codes) assert.match(c, /^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  assert.equal(normalizeRecoveryCode(" k7q2-m9xd "), "K7Q2M9XD");
});
