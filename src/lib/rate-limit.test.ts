import { test } from "node:test";
import assert from "node:assert/strict";
import { createLimiter } from "./rate-limit.ts";

test("5 та хатодан кейин блок, муддат ўтгач очилади", () => {
  const l = createLimiter(5, 60_000, 60_000);
  const t0 = 1_000_000;
  for (let i = 0; i < 4; i++) l.fail("a", t0 + i);
  assert.equal(l.blocked("a", t0 + 10), false);
  l.fail("a", t0 + 20);
  assert.equal(l.blocked("a", t0 + 30), true);
  assert.equal(l.blocked("b", t0 + 30), false);
  assert.equal(l.blocked("a", t0 + 20 + 60_001), false);
});

test("ойна ўтгач ҳисоб қайта бошланади", () => {
  const l = createLimiter(3, 1000, 5000);
  l.fail("a", 0);
  l.fail("a", 500);
  l.fail("a", 2000); // янги ойна
  assert.equal(l.blocked("a", 2001), false);
});

test("reset ҳисобни тозалайди", () => {
  const l = createLimiter(2, 1000, 1000);
  l.fail("a", 0);
  l.reset("a");
  l.fail("a", 1);
  assert.equal(l.blocked("a", 2), false);
});
