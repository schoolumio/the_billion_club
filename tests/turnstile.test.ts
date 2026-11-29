import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyTurnstile, turnstileConfigured } from "../src/lib/turnstile.ts";

const env = { TURNSTILE_SECRET_KEY: "secret", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site" };
const reply = (status: number, json: unknown) => (async () => new Response(JSON.stringify(json), { status })) as unknown as typeof fetch;

test("skipped when not configured (development / previews)", async () => {
  assert.equal(turnstileConfigured({}), false);
  assert.deepEqual(await verifyTurnstile(undefined, { env: {} }), { ok: true, skipped: true });
});

test("missing token is rejected when configured", async () => {
  assert.deepEqual(await verifyTurnstile("", { env }), { ok: false, reason: "missing" });
});

test("Cloudflare success passes; failure is rejected", async () => {
  assert.deepEqual(await verifyTurnstile("tok", { env, action: "join", fetchImpl: reply(200, { success: true, action: "join" }) }), { ok: true });
  assert.deepEqual(await verifyTurnstile("tok", { env, fetchImpl: reply(200, { success: false, "error-codes": ["invalid-input-response"] }) }), { ok: false, reason: "invalid" });
});

test("a token issued for another form is rejected", async () => {
  assert.deepEqual(await verifyTurnstile("tok", { env, action: "join", fetchImpl: reply(200, { success: true, action: "reset" }) }), { ok: false, reason: "action_mismatch" });
});

test("fails open (flagged) when Cloudflare is unreachable", async () => {
  const boom = (async () => { throw new Error("network"); }) as unknown as typeof fetch;
  assert.deepEqual(await verifyTurnstile("tok", { env, fetchImpl: boom }), { ok: true, unavailable: true });
  assert.deepEqual(await verifyTurnstile("tok", { env, fetchImpl: reply(503, {}) }), { ok: true, unavailable: true });
});

test("sends secret, token and visitor IP to Cloudflare", async () => {
  let sent: URLSearchParams | null = null;
  const spy = (async (_u: string, init: RequestInit) => { sent = init.body as URLSearchParams; return new Response(JSON.stringify({ success: true })); }) as unknown as typeof fetch;
  await verifyTurnstile("tok", { env, ip: "102.89.1.1", fetchImpl: spy });
  assert.equal(sent!.get("secret"), "secret");
  assert.equal(sent!.get("response"), "tok");
  assert.equal(sent!.get("remoteip"), "102.89.1.1");
});
