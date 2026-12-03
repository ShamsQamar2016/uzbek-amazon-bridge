import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLang } from "@/lib/i18n-server";
import { formatDate, formatUzs, translator } from "@/lib/i18n";
import { calculatePricing, payoutForSale } from "@/lib/pricing";
import { SHIPMENT_STATUS_LABELS, STATUS_LABELS, parseJsonArray } from "@/lib/status";
import { getUsdUzsRate } from "@/lib/fx";
import { getDutySettings } from "@/lib/duties-server";
import { dutyParams } from "@/lib/duties";

const STEPS = ["SUBMITTED", "IN_REVIEW", "APPROVED", "LISTED"];

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const lang = await getLang();
  const t = translator(lang);
  const { id } = await params;
  const p = await db.product.findUnique({
    where: { id },
    include: { shipmentItems: { include: { shipment: true }, orderBy: { shipment: { createdAt: "desc" } } } },
  });
  if (!p || (p.ownerId !== user.id && user.role !== "ADMIN")) notFound();

  const rate = await getUsdUzsRate();
  const duties = await getDutySettings();
  const est = calculatePricing({ costUzs: p.costUzs, weightKg: p.weightKg, usdUzsRate: rate, ...dutyParams(duties, p.category) });
  // Админ белгилаган нарх бўлса шу бўйича, бўлмаса тавсия нарх бўйича
  const salePrice = p.priceUsd ?? est.recommendedPriceUsd;
  const payoutUzs = Math.round(payoutForSale({ itemPriceUsd: salePrice, quantity: 1, weightKg: p.weightKg, dutyPerUnitUsd: est.dutyUsd }) * rate);
  const current = STEPS.indexOf(p.status);

  return (
    <>
      <h1>{p.nameUz}</h1>
      <p>
        <span className={`badge ${p.status}`}>{t(STATUS_LABELS[p.status] ?? p.status)}</span>
      </p>

      {p.status === "REJECTED" && p.adminNote && <div className="alert error">{p.adminNote}</div>}
      {p.status === "DRAFT" && (
        <div className="alert warn">{t("Бу қоралама: у ҳали кўриб чиқишга юборилмаган.")}</div>
      )}
      {p.ownerId === user.id && ["DRAFT", "SUBMITTED", "REJECTED"].includes(p.status) && (
        <p>
          <Link href={`/dashboard/products/${p.id}/edit`} className="btn secondary">
            {p.status === "REJECTED" ? t("Тузатиб қайта юбориш") : t("Таҳрирлаш")}
          </Link>
        </p>
      )}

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
            <dd>${salePrice.toFixed(2)}</dd>
            <dt>{t("Сизга (бир дона)")}</dt>
            <dd>{formatUzs(payoutUzs, t)}</dd>
            <dt>{t("Миқдор")}</dt>
            <dd>{p.quantity} {t("дона")}</dd>
          </dl>
        </div>
      </div>

      {p.shipmentItems.length > 0 && (
        <>
          <h2>{t("Юклар")}</h2>
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t("Юк")}</th>
                  <th>{t("Дона")}</th>
                  <th>{t("Жўнатилган")}</th>
                  <th>{t("Ҳолат")}</th>
                </tr>
              </thead>
              <tbody>
                {p.shipmentItems.map((si) => (
                  <tr key={si.id}>
                    <td>{si.shipment.name}</td>
                    <td>{si.quantity}</td>
                    <td>{si.shipment.shippedAt ? formatDate(si.shipment.shippedAt, lang) : "—"}</td>
                    <td>
                      <span className="badge">{t(SHIPMENT_STATUS_LABELS[si.shipment.status] ?? si.shipment.status)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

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
          {(p.lotNumber || p.expiryDate || p.allergens || p.containsSulfites) && (
            <>
              <dt>{t("Партия / лот рақами")}</dt>
              <dd>{p.lotNumber || "—"}</dd>
              <dt>{t("Яроқлилик муддати")}</dt>
              <dd>{p.expiryDate ? formatDate(p.expiryDate, lang) : "—"}</dd>
              <dt>{t("Аллергенлар")}</dt>
              <dd>{p.allergens || "—"}</dd>
              <dt>{t("Сульфит")}</dt>
              <dd>{p.containsSulfites ? t("бор") : t("йўқ")}</dd>
            </>
          )}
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
