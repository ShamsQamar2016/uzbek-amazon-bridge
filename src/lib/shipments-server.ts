import "server-only";
import type { Product, Shipment, ShipmentItem } from "@prisma/client";
import { db } from "./db";
import { getUsdUzsRate } from "./fx";
import { getDutySettings, productDutyUsd } from "./duties-server";
import { dutyRule } from "./duties";
import { DEFAULTS } from "./pricing";
import { declaredUnitValueUsd, shipmentTotals } from "./shipments";

export type ShipmentLineView = ShipmentItem & {
  product: Product & { owner: { company: string } };
  hts: string;
  unitValueUsd: number;
  unitDutyUsd: number;
};

/** Юк, унинг қаторлари (божхона қиймати ва бож билан) ва жами кўрсаткичлар. */
export async function loadShipment(id: string) {
  const sh = await db.shipment.findUnique({
    where: { id },
    include: { items: { include: { product: { include: { owner: true } } }, orderBy: { id: "asc" } } },
  });
  if (!sh) return null;
  const [rate, duties] = await Promise.all([getUsdUzsRate(), getDutySettings()]);
  const lines: ShipmentLineView[] = sh.items.map((i) => ({
    ...i,
    hts: dutyRule(duties, i.product.category).hts,
    unitValueUsd: declaredUnitValueUsd(i.product.costUzs, rate, DEFAULTS.producerMarkupRate),
    unitDutyUsd: productDutyUsd(i.product, rate, duties),
  }));
  const totals = shipmentTotals(
    lines.map((l) => ({
      quantity: l.quantity,
      weightKg: l.product.weightKg,
      unitValueUsd: l.unitValueUsd,
      unitDutyUsd: l.unitDutyUsd,
    })),
  );
  return { shipment: sh as Shipment, lines, totals, rate };
}
