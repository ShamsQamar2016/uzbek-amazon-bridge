import "server-only";
import { db } from "./db";

// USD/UZS курси: админ панелида кўлда ёки Марказий банк (cbu.uz) дан янгиланади.
// Базада бўлмаса USD_UZS_RATE муҳит ўзгарувчиси, у ҳам бўлмаса 12700.

const KEY = "usdUzsRate";
const FALLBACK = 12700;
const CBU_URL = "https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/";

export async function getUsdUzsRate(): Promise<number> {
  const row = await db.syncState.findUnique({ where: { key: KEY } });
  const fromDb = row ? Number(JSON.parse(row.value).rate) : NaN;
  if (Number.isFinite(fromDb) && fromDb > 0) return fromDb;
  const env = Number(process.env.USD_UZS_RATE || FALLBACK);
  return Number.isFinite(env) && env > 0 ? env : FALLBACK;
}

export async function getUsdUzsRateInfo(): Promise<{ rate: number; source: string; updatedAt: Date | null }> {
  const row = await db.syncState.findUnique({ where: { key: KEY } });
  if (row) {
    const v = JSON.parse(row.value) as { rate: number; source: string; updatedAt: string };
    return { rate: v.rate, source: v.source, updatedAt: new Date(v.updatedAt) };
  }
  return { rate: await getUsdUzsRate(), source: "env", updatedAt: null };
}

export async function setUsdUzsRate(rate: number, source: "manual" | "cbu") {
  if (!Number.isFinite(rate) || rate < 1000 || rate > 100000) throw new Error("Курс нотўғри");
  const value = JSON.stringify({ rate, source, updatedAt: new Date().toISOString() });
  await db.syncState.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** Марказий банкнинг расмий курси. */
export async function fetchCbuUsdRate(): Promise<number> {
  const res = await fetch(CBU_URL, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!res.ok) throw new Error(`CBU HTTP ${res.status}`);
  const data = (await res.json()) as { Ccy?: string; Rate?: string }[];
  const usd = data.find((d) => d.Ccy === "USD");
  const rate = Number(usd?.Rate);
  if (!Number.isFinite(rate) || rate <= 0) throw new Error("CBU: USD курси топилмади");
  return rate;
}
