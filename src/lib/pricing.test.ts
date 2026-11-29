import { test } from "node:test";
import assert from "node:assert/strict";
import { calculatePricing } from "./pricing.ts";

test("тавсия нарх .99 билан тугайди ва барча харажатларни қоплайди", () => {
  const r = calculatePricing({ costUzs: 127_000, weightKg: 0.5, usdUzsRate: 12_700 });
  assert.equal(r.costUsd, 10);
  assert.equal(r.shippingUsd, 4);
  assert.equal(Math.round((r.recommendedPriceUsd % 1) * 100), 99);
  // ишлаб чиқарувчи камида таннарх + 30% олади
  assert.ok(r.producerPayoutUsd >= 13 - 0.01, `payout ${r.producerPayoutUsd}`);
  assert.ok(r.producerProfitUzs > 0);
});

test("нотўғри курс хато беради", () => {
  assert.throws(() => calculatePricing({ costUzs: 1, weightKg: 1, usdUzsRate: 0 }));
});

import { payoutForSale } from "./pricing.ts";

test("сотувдан тўлов: калькулятор билан бир хил формула", () => {
  const r = calculatePricing({ costUzs: 127_000, weightKg: 0.5, usdUzsRate: 12_700 });
  const p = payoutForSale({ itemPriceUsd: r.recommendedPriceUsd * 2, quantity: 2, weightKg: 0.5 });
  assert.ok(Math.abs(p - r.producerPayoutUsd * 2) < 0.02, `${p} vs ${r.producerPayoutUsd * 2}`);
});

test("зарарли сотувда тўлов 0", () => {
  assert.equal(payoutForSale({ itemPriceUsd: 1, quantity: 1, weightKg: 5 }), 0);
});
