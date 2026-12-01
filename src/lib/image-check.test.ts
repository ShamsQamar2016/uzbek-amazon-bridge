import { test } from "node:test";
import assert from "node:assert/strict";
import { detectImageType } from "./image-check.ts";

test("сурат турини байтлардан аниқлаш", () => {
  assert.equal(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0])), ".jpg");
  assert.equal(detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), ".png");
  const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
  assert.equal(detectImageType(webp), ".webp");
  assert.equal(detectImageType(new TextEncoder().encode("<html><script>")), null);
  assert.equal(detectImageType(new Uint8Array([])), null);
});
