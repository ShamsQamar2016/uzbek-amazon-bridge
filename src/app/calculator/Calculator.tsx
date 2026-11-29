"use client";

import { useState } from "react";
import { calculatePricing } from "@/lib/pricing";

const fmtUsd = (n: number) => `$${n.toFixed(2)}`;
const fmtUzs = (n: number) => `${n.toLocaleString("ru-RU")} сўм`;

export function Calculator({ defaultRate }: { defaultRate: number }) {
  const [costUzs, setCost] = useState(150000);
  const [weightKg, setWeight] = useState(0.5);
  const [rate, setRate] = useState(defaultRate);

  let r: ReturnType<typeof calculatePricing> | null = null;
  try {
    if (costUzs > 0 && weightKg > 0 && rate > 0) r = calculatePricing({ costUzs, weightKg, usdUzsRate: rate });
  } catch {
    r = null;
  }

  return (
    <div className="grid">
      <div className="card stack">
        <div>
          <label htmlFor="cost">Бир дона таннархи <span className="hint">(сўм)</span></label>
          <input id="cost" type="number" min={0} value={costUzs} onChange={(e) => setCost(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="w">Бир дона оғирлиги <span className="hint">(кг, қадоқ билан)</span></label>
          <input id="w" type="number" min={0} step={0.1} value={weightKg} onChange={(e) => setWeight(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="rate">Курс <span className="hint">(1 USD = ? сўм)</span></label>
          <input id="rate" type="number" min={1} value={rate} onChange={(e) => setRate(Number(e.target.value))} />
        </div>
      </div>
      <div className="card">
        {r ? (
          <dl className="kv">
            <dt>Amazon'даги тавсия нарх</dt><dd><strong>{fmtUsd(r.recommendedPriceUsd)}</strong></dd>
            <dt>Amazon комиссияси (15%)</dt><dd>−{fmtUsd(r.amazonReferralUsd)}</dd>
            <dt>FBA тўлови (тахминий)</dt><dd>−{fmtUsd(r.fbaFeeUsd)}</dd>
            <dt>АҚШга етказиш</dt><dd>−{fmtUsd(r.shippingUsd)}</dd>
            <dt>Платформа улуши (10%)</dt><dd>−{fmtUsd(r.platformFeeUsd)}</dd>
            <dt>Сизга тўланади</dt><dd><strong>{fmtUzs(r.producerPayoutUzs)}</strong> ({fmtUsd(r.producerPayoutUsd)})</dd>
            <dt>Соф фойдангиз</dt><dd><strong>{fmtUzs(r.producerProfitUzs)}</strong> / дона</dd>
          </dl>
        ) : (
          <p className="muted">Қийматларни киритинг.</p>
        )}
      </div>
    </div>
  );
}
