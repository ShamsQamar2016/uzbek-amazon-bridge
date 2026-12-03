import "server-only";
import { db } from "./db";
import { DEFAULT_DUTY_SETTINGS, type DutySettings, dutyParams } from "./duties";
import { calculatePricing } from "./pricing";

const KEY = "dutySettings";

export async function getDutySettings(): Promise<DutySettings> {
  const row = await db.syncState.findUnique({ where: { key: KEY } });
  if (!row) return DEFAULT_DUTY_SETTINGS;
  try {
    const saved = JSON.parse(row.value) as DutySettings;
    // янги категориялар қўшилса, бошланғич қийматлари сақланади
    return { additionalPct: saved.additionalPct, rules: { ...DEFAULT_DUTY_SETTINGS.rules, ...saved.rules } };
  } catch {
    return DEFAULT_DUTY_SETTINGS;
  }
}

export async function saveDutySettings(settings: DutySettings) {
  const value = JSON.stringify(settings);
  await db.syncState.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** Товарнинг бир донаси учун тахминий АҚШ божи ($), ҳозирги курс ва созламалар бўйича. */
export function productDutyUsd(
  p: { costUzs: number; weightKg: number; category: string },
  usdUzsRate: number,
  settings: DutySettings,
): number {
  return calculatePricing({
    costUzs: p.costUzs,
    weightKg: p.weightKg,
    usdUzsRate,
    ...dutyParams(settings, p.category),
  }).dutyUsd;
}
