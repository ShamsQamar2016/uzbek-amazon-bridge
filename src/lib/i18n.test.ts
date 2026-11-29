import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { RU } from "./i18n-ru.ts";

// Манба кодидаги барча t("...") ва fail(..., "...") матнлари учун русча таржима борлигини текширади.
function collectKeys(): Set<string> {
  const keys = new Set<string>();
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(p) && !p.endsWith(".test.ts") && !p.includes("i18n-ru")) {
        const s = fs.readFileSync(p, "utf8");
        for (const m of s.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"\s*,?\s*\)/g)) keys.add(m[1]);
        for (const m of s.matchAll(/\bfail\([^,]+,\s*"((?:[^"\\]|\\.)*)"\)/g)) keys.add(m[1]);
      }
    }
  };
  walk("src");
  const status = fs.readFileSync("src/lib/status.ts", "utf8");
  for (const m of status.split("export function")[0].matchAll(/"([^"]*[Ѐ-ӿ][^"]*)"/g)) keys.add(m[1]);
  return keys;
}

test("ҳар бир интерфейс матнининг русча таржимаси бор", () => {
  const missing = [...collectKeys()].filter((k) => !(k in RU));
  assert.deepEqual(missing, []);
});

test("луғатда ишлатилмаётган калитлар йўқ", () => {
  const keys = collectKeys();
  const unused = Object.keys(RU).filter((k) => !keys.has(k));
  assert.deepEqual(unused, []);
});
