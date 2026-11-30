import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { formatUzs } from "@/lib/i18n";
import { calculatePricing } from "@/lib/pricing";
import { STATUS_LABELS, parseJsonArray } from "@/lib/status";

const STEPS = ["SUBMITTED", "IN_REVIEW", "APPROVED", "LISTED"];

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const t = await getT();
  const { id } = await params;
  const p = await db.product.findUnique({ where: { id } });
  if (!p || (p.ownerId !== user.id && user.role !== "ADMIN")) notFound();

  const rate = Number(process.env.USD_UZS_RATE || 12700);
  const est = calculatePricing({ costUzs: p.costUzs, weightKg: p.weightKg, usdUzsRate: rate });
  const current = STEPS.indexOf(p.status);

  return (
    <>
      <h1>{p.nameUz}</h1>
      <p>
        <span className={`badge ${p.status}`}>{t(STATUS_LABELS[p.status] ?? p.status)}</span>
      </p>

      {p.status === "REJECTED" && p.adminNote && <div className="alert error">{p.adminNote}</div>}

      <div className="grid">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{t("Босқичлар")}</h2>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s} style={{ opacity: current >= i ? 1 : 0.45 }}>{t(STATUS_LABELS[s])}</li>
            ))}
          </ol>
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{t("Тахминий ҳисоб")}</h2>
          <dl className="kv">
            <dt>{t("Amazon нархи")}</dt>
            <dd>${(p.priceUsd ?? est.recommendedPriceUsd).toFixed(2)}</dd>
            <dt>{t("Сизга (бир дона)")}</dt>
            <dd>{formatUzs(est.producerPayoutUzs, t)}</dd>
            <dt>{t("Миқдор")}</dt>
            <dd>{p.quantity} {t("дона")}</dd>
          </dl>
        </div>
      </div>

      <h2>{t("Маълумотлар")}</h2>
      <div className="card stack">
        <div className="thumbs">
          {parseJsonArray(p.images).map((src) => (
            <img key={src} src={src} alt="" />
          ))}
        </div>
        <p style={{ whiteSpace: "pre-line" }}>{p.descriptionUz}</p>
        <dl className="kv">
          <dt>{t("Категория")}</dt>
          <dd>{t(p.category)}</dd>
          <dt>{t("Материал")}</dt>
          <dd>{p.materials || "—"}</dd>
          <dt>{t("Таннарх")}</dt>
          <dd>{formatUzs(p.costUzs, t)}</dd>
          <dt>{t("Оғирлик")}</dt>
          <dd>{p.weightKg} {t("кг")}</dd>
          <dt>{t("Штрих-код")}</dt>
          <dd>{p.gtin || "—"}</dd>
        </dl>
      </div>

      {p.titleEn && (
        <>
          <h2>{t("Amazon'даги кўриниши (инглизча)")}</h2>
          <div className="card stack">
            <strong>{p.titleEn}</strong>
            <ul>
              {parseJsonArray(p.bulletsEn).map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        </>
      )}
    </>
  );
}
