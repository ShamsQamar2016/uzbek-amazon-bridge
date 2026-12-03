import { test } from "node:test";
import assert from "node:assert/strict";
import {
  declaredUnitValueUsd,
  nextShipmentStatus,
  normalizeFnsku,
  prevShipmentStatus,
  shipmentTotals,
} from "./shipments.ts";

test("юк ҳолатлари тартиби", () => {
  assert.equal(nextShipmentStatus("PREPARING"), "IN_TRANSIT");
  assert.equal(nextShipmentStatus("SENT_TO_AMAZON"), "RECEIVED");
  assert.equal(nextShipmentStatus("RECEIVED"), null);
  assert.equal(prevShipmentStatus("PREPARING"), null);
  assert.equal(prevShipmentStatus("IN_TRANSIT"), "PREPARING");
  assert.equal(nextShipmentStatus("NOPE"), null);
});

test("юк жами: дона, оғирлик, қиймат, бож, $2500 чегараси", () => {
  const unit = declaredUnitValueUsd(127_000, 12_700, 0.3); // 10 * 1.3
  assert.equal(unit, 13);
  const t = shipmentTotals([
    { quantity: 50, weightKg: 0.2, unitValueUsd: unit, unitDutyUsd: 1.46 },
    { quantity: 30, weightKg: 0.35, unitValueUsd: 20, unitDutyUsd: 2.26 },
  ]);
  assert.deepEqual(t, { units: 80, weightKg: 20.5, valueUsd: 1250, dutyUsd: 140.8, overInformalLimit: false });
  assert.equal(shipmentTotals([{ quantity: 200, weightKg: 0.2, unitValueUsd: 13, unitDutyUsd: 1 }]).overInformalLimit, true);
});

test("FNSKU текшируви", () => {
  assert.equal(normalizeFnsku(" x001abcdef "), "X001ABCDEF");
  assert.equal(normalizeFnsku("X001"), null);
  assert.equal(normalizeFnsku("X001-ABCDE"), null);
});
