import { test } from "node:test";
import assert from "node:assert/strict";
import { generateCode, hashCode, verifyCode, resetSmsText } from "./reset-code.ts";

test("код 6 рақамли", () => {
  for (let i = 0; i < 200; i++) assert.match(generateCode(), /^\d{6}$/);
});

test("тўғри код текширувдан ўтади, нотўғриси ўтмайди", () => {
  const secret = "test-secret-0123456789";
  const h = hashCode("042517", secret);
  assert.equal(verifyCode("042517", h, secret), true);
  assert.equal(verifyCode("042518", h, secret), false);
  assert.equal(verifyCode("42517", h, secret), false);
  assert.equal(verifyCode("042517", h, "other-secret-0123456789"), false);
  assert.equal(verifyCode("abcdef", h, secret), false);
});

test("SMS матнида код бор", () => {
  assert.ok(resetSmsText("123456").includes("123456"));
});
