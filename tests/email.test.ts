import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyEmail, passwordReset, passwordChanged, redactSecrets, esc } from "../src/lib/email/templates.ts";

test("every email has subject, text and branded HTML", () => {
  for (const m of [verifyEmail({ firstName: "Ada", link: "https://x.test/verify?token=abc" }), passwordReset({ firstName: "Ada", link: "https://x.test/reset-password?token=abc", minutes: 60 }), passwordChanged({ firstName: "Ada" })]) {
    assert.ok(m.subject.length > 5);
    assert.ok(m.text.includes("never ask for your password"));
    assert.ok(m.html.includes("THE BILLIONAIRE CIRCLE"));
    assert.ok(m.html.startsWith("<!doctype html>"));
  }
});

test("links appear in both versions", () => {
  const m = passwordReset({ firstName: "Ada", link: "https://x.test/reset-password?token=abc123", minutes: 60 });
  assert.ok(m.text.includes("https://x.test/reset-password?token=abc123"));
  assert.ok(m.html.includes('href="https://x.test/reset-password?token=abc123"'));
});

test("names are escaped in HTML", () => {
  const m = passwordChanged({ firstName: "<script>alert(1)</script>" });
  assert.ok(!m.html.includes("<script>alert"));
  assert.equal(esc('a"b<c>'), "a&quot;b&lt;c&gt;");
});

test("one-time tokens are removed before logging", () => {
  assert.equal(redactSecrets("Go to https://x.test/reset-password?token=Ab_c-12.3 now"), "Go to https://x.test/reset-password?token=[removed] now");
  assert.equal(redactSecrets("a?x=1&token=zz"), "a?x=1&token=[removed]");
});
