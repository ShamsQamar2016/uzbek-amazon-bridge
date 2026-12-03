"use client";

import { useState } from "react";
import { calculatePricing } from "@/lib/pricing";
import { type Lang, formatUzs, translator } from "@/lib/i18n";

const fmtUsd = (n: number) => `$${n.toFixed(2)}`;

export interface CategoryDuty {
  name: string;
  hts: string;
  dutyRate: number;
  dutyPerKgUsd: number;
}

export function Calculator({
  defaultRate,
  lang,
  categories,
}: {
  defaultRate: number;
  lang: Lang;
  categories: CategoryDuty[];
}) {
  const t = translator(lang);
  const [category, setCategory] = useState(categories[0]?.name ?? "");
  const duty = categories.find((c) => c.name === category);
  const [costUzs, setCost] = useState(150000);
  const [weightKg, setWeight] = useState(0.5);
  const [rate, setRate] = useState(defaultRate);

  let r: ReturnType<typeof calculatePricing> | null = null;
  try {
    if (costUzs > 0 && weightKg > 0 && rate > 0) r = calculatePricing({
        costUzs,
        weightKg,
        usdUzsRate: rate,
        dutyRate: duty?.dutyRate,
        dutyPerKgUsd: duty?.dutyPerKgUsd,
      });
  } catch {
    r = null;
  }

  return (
    <div className="grid">
      <div className="card stack">
        <div>
          <label htmlFor="category">{t("Категория")}</label>
          <select id="category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => (
              <option key={c.name} value={c.name}>{t(c.name)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="cost">
            {t("Бир дона таннархи")} <span className="hint">({t("сўм")})</span>
          </label>
          <input id="cost" type="number" min={0} value={costUzs} onChange={(e) => setCost(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="w">
            {t("Бир дона оғирлиги")} <span className="hint">({t("кг, қадоқ билан")})</span>
          </label>
          <input
            id="w"
            type="number"
            min={0}
            step={0.1}
            value={weightKg}
            onChange={(e) => setWeight(Number(e.target.value))}
          />
        </div>
        <div>
          <label htmlFor="rate">
            {t("Курс")} <span className="hint">(1 USD = ? {t("сўм")})</span>
          </label>
          <input id="rate" type="number" min={1} value={rate} onChange={(e) => setRate(Number(e.target.value))} />
        </div>
      </div>
      <div className="card">
        {r ? (
          <dl className="kv">
            <dt>{t("Amazon'даги тавсия нарх")}</dt>
            <dd><strong>{fmtUsd(r.recommendedPriceUsd)}</strong></dd>
            <dt>{t("Amazon комиссияси")} (15%)</dt>
            <dd>−{fmtUsd(r.amazonReferralUsd)}</dd>
            <dt>{t("FBA тўлови (тахминий)")}</dt>
            <dd>−{fmtUsd(r.fbaFeeUsd)}</dd>
            <dt>{t("АҚШга етказиш")}</dt>
            <dd>−{fmtUsd(r.shippingUsd)}</dd>
            <dt>
              {t("АҚШ божи")}
              {duty && (
                <span className="hint">
                  {" "}
                  ({duty.hts ? `${duty.hts}, ` : ""}
                  {Math.round(duty.dutyRate * 1000) / 10}%{duty.dutyPerKgUsd ? ` + $${duty.dutyPerKgUsd}/${t("кг")}` : ""})
                </span>
              )}
            </dt>
            <dd>−{fmtUsd(r.dutyUsd)}</dd>
            <dt>{t("Платформа улуши")} (10%)</dt>
            <dd>−{fmtUsd(r.platformFeeUsd)}</dd>
            <dt>{t("Сизга тўланади")}</dt>
            <dd>
              <strong>{formatUzs(r.producerPayoutUzs, t)}</strong> ({fmtUsd(r.producerPayoutUsd)})
            </dd>
            <dt>{t("Соф фойдангиз")}</dt>
            <dd>
              <strong>{formatUzs(r.producerProfitUzs, t)}</strong> / {t("дона")}
            </dd>
          </dl>
        ) : (
          <p className="muted">{t("Қийматларни киритинг.")}</p>
        )}
      </div>
    </div>
  );
}
