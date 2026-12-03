// АҚШ бож ставкалари категориялар бўйича (бошланғич қийматлар; админ «Созламалар»да ўзгартиради).
// Якуний HTS код ва ставкани бож брокери тасдиқлайди.

export interface DutyRule {
  hts: string; // намунавий HTS код
  ratePct: number; // асосий (MFN) бож, %
  perKgUsd: number; // оғирликдан бож, $/кг
  verified: boolean; // ставка манбалардан текширилганми (акс ҳолда тахмин)
}

export interface DutySettings {
  additionalPct: number; // Ўзбекистонга қўшимча бож (Section 301), %
  rules: Record<string, DutyRule>;
}

// Манбалар: CBP қарорлари ва тариф жадваллари (2026 йил декабрь ҳолатига).
export const DEFAULT_DUTY_SETTINGS: DutySettings = {
  additionalPct: 10,
  rules: {
    "Тўқимачилик ва кийим": { hts: "6214.10.10", ratePct: 1.2, perKgUsd: 0, verified: true }, // ипак рўмол; кийим учун юқорироқ
    "Уй-рўзғор ва ошхона": { hts: "6304.92.00", ratePct: 6.3, perKgUsd: 0, verified: true }, // пахта ёстиқ жилди
    "Сопол ва кулолчилик": { hts: "6912.00.48", ratePct: 9.8, perKgUsd: 0, verified: true },
    "Гилам ва сўзана": { hts: "6304.92.00", ratePct: 6.3, perKgUsd: 0, verified: false },
    "Қуруқ мевалар ва ёнғоқ": { hts: "0813.10.00", ratePct: 0, perKgUsd: 0.018, verified: true }, // ўрик: 1.8¢/кг
    "Зираворлар ва чой": { hts: "", ratePct: 5, perKgUsd: 0, verified: false },
    "Косметика ва совун": { hts: "", ratePct: 5, perKgUsd: 0, verified: false },
    "Заргарлик ва безаклар": { hts: "", ratePct: 5, perKgUsd: 0, verified: false },
    "Ёғоч буюмлар": { hts: "", ratePct: 5, perKgUsd: 0, verified: false },
    "Бошқа": { hts: "", ratePct: 5, perKgUsd: 0, verified: false },
  },
};

export function dutyRule(settings: DutySettings, category: string): DutyRule {
  return settings.rules[category] ?? settings.rules["Бошқа"] ?? { hts: "", ratePct: 0, perKgUsd: 0, verified: false };
}

/** calculatePricing / payoutForSale учун параметрлар. */
export function dutyParams(settings: DutySettings, category: string) {
  const r = dutyRule(settings, category);
  return { dutyRate: (r.ratePct + settings.additionalPct) / 100, dutyPerKgUsd: r.perKgUsd };
}
