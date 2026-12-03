// Юклар: ҳолатлар тартиби ва ҳисоб-китоб (оғирлик, божхона қиймати, бож).

export const SHIPMENT_FLOW = ["PREPARING", "IN_TRANSIT", "AT_PREP_CENTER", "SENT_TO_AMAZON", "RECEIVED"] as const;
export type ShipmentStatus = (typeof SHIPMENT_FLOW)[number];

/** АҚШда соддалаштирилган расмийлаштириш (informal entry) чегараси. Брокер билан тасдиқланг. */
export const INFORMAL_ENTRY_LIMIT_USD = 2500;

export function nextShipmentStatus(s: string): ShipmentStatus | null {
  const i = SHIPMENT_FLOW.indexOf(s as ShipmentStatus);
  return i >= 0 && i < SHIPMENT_FLOW.length - 1 ? SHIPMENT_FLOW[i + 1] : null;
}

export function prevShipmentStatus(s: string): ShipmentStatus | null {
  const i = SHIPMENT_FLOW.indexOf(s as ShipmentStatus);
  return i > 0 ? SHIPMENT_FLOW[i - 1] : null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Божхона учун бир дона қиймати: ишлаб чиқарувчига тўланадиган нарх (таннарх + устама).
 * markup — pricing.ts'даги DEFAULTS.producerMarkupRate (бу файл тестда алоҳида юкланиши учун импорт қилинмайди).
 */
export function declaredUnitValueUsd(costUzs: number, usdUzsRate: number, markup: number) {
  return round2((costUzs / usdUzsRate) * (1 + markup));
}

export interface ShipmentLine {
  quantity: number;
  weightKg: number; // бир дона
  unitValueUsd: number;
  unitDutyUsd: number;
}

export function shipmentTotals(lines: ShipmentLine[]) {
  const t = lines.reduce(
    (acc, l) => ({
      units: acc.units + l.quantity,
      weightKg: acc.weightKg + l.weightKg * l.quantity,
      valueUsd: acc.valueUsd + l.unitValueUsd * l.quantity,
      dutyUsd: acc.dutyUsd + l.unitDutyUsd * l.quantity,
    }),
    { units: 0, weightKg: 0, valueUsd: 0, dutyUsd: 0 },
  );
  return {
    units: t.units,
    weightKg: Math.round(t.weightKg * 1000) / 1000,
    valueUsd: round2(t.valueUsd),
    dutyUsd: round2(t.dutyUsd),
    overInformalLimit: t.valueUsd > INFORMAL_ENTRY_LIMIT_USD,
  };
}

/** Amazon FNSKU (X00...) ёки ASIN: 10 та лотин ҳарфи/рақам. */
export function normalizeFnsku(v: string): string | null {
  const s = v.trim().toUpperCase();
  return /^[A-Z0-9]{10}$/.test(s) ? s : null;
}
