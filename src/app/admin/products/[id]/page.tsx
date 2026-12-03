import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLang } from "@/lib/i18n-server";
import { formatDate, formatUzs, translator } from "@/lib/i18n";
import { calculatePricing } from "@/lib/pricing";
import { STATUS_LABELS, parseJsonArray } from "@/lib/status";
import { approveListing, generateListing, publishListing, rejectListing, saveListing } from "@/lib/actions";
import { aiConfigured } from "@/lib/ai";
import { ErrorBox } from "../../../ErrorBox";
import { SubmitButton } from "../../../SubmitButton";
import { getUsdUzsRate } from "@/lib/fx";
import { getDutySettings } from "@/lib/duties-server";
import { dutyParams, dutyRule } from "@/lib/duties";

export default async function AdminProduct({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const lang = await getLang();
  const t = translator(lang);
  const { id } = await params;
  const { error } = await searchParams;
  const p = await db.product.findUnique({ where: { id }, include: { owner: true } });
  if (!p) notFound();

  const rate = await getUsdUzsRate();
  const duties = await getDutySettings();
  const rule = dutyRule(duties, p.category);
  const est = calculatePricing({ costUzs: p.costUzs, weightKg: p.weightKg, usdUzsRate: rate, ...dutyParams(duties, p.category) });
  const defaultSku = `UZB-${p.id.slice(-8).toUpperCase()}`;
  const canPublish = p.status === "APPROVED" || p.status === "LISTED";

  return (
    <>
      <p><Link href="/admin">← {t("Барча товарлар")}</Link></p>
      <h1>{p.nameUz}</h1>
      <p>
        <span className={`badge ${p.status}`}>{t(STATUS_LABELS[p.status] ?? p.status)}</span>{" "}
        <span className="muted">
          {p.owner.company} · {p.owner.phone}
          {p.owner.city ? ` · ${p.owner.city}` : ""}
        </span>
      </p>
      <ErrorBox error={error} />

      <div className="grid">
        <div className="card stack">
          <h2 style={{ marginTop: 0 }}>{t("Ишлаб чиқарувчи маълумоти")}</h2>
          <div className="thumbs">
            {parseJsonArray(p.images).map((src) => (
              <a key={src} href={src} target="_blank" rel="noreferrer">
                <img src={src} alt="" />
              </a>
            ))}
          </div>
          <p style={{ whiteSpace: "pre-line" }}>{p.descriptionUz}</p>
          <dl className="kv">
            <dt>{t("Категория")}</dt><dd>{t(p.category)}</dd>
            <dt>{t("Бренд")}</dt><dd>{p.brand || "—"}</dd>
            <dt>{t("Материал")}</dt><dd>{p.materials || "—"}</dd>
            <dt>{t("Таннарх")}</dt><dd>{formatUzs(p.costUzs, t)}</dd>
            <dt>{t("Миқдор")}</dt><dd>{p.quantity}</dd>
            <dt>{t("Оғирлик")}</dt><dd>{p.weightKg} {t("кг")}</dd>
            <dt>{t("Ўлчам")}</dt>
            <dd>{[p.lengthCm, p.widthCm, p.heightCm].map((d) => d ?? "?").join(" × ")} {t("см")}</dd>
            <dt>GTIN</dt><dd>{p.gtin || t("йўқ (exemption керак)")}</dd>
            <dt>{t("Келиб чиқиш мамлакати")}</dt><dd>{p.countryOfOrigin}</dd>
            {(p.lotNumber || p.expiryDate || p.allergens || p.containsSulfites || p.owner.fdaRegistration) && (
              <>
                <dt>{t("Партия / лот рақами")}</dt><dd>{p.lotNumber || "—"}</dd>
                <dt>{t("Яроқлилик муддати")}</dt><dd>{p.expiryDate ? formatDate(p.expiryDate, lang) : "—"}</dd>
                <dt>{t("Аллергенлар")}</dt><dd>{p.allergens || "—"}</dd>
                <dt>{t("Сульфит")}</dt><dd>{p.containsSulfites ? t("бор") : t("йўқ")}</dd>
                <dt>{t("FDA рўйхат рақами")}</dt><dd>{p.owner.fdaRegistration || t("йўқ")}</dd>
              </>
            )}
          </dl>
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{t("Нарх ҳисоби")}</h2>
          <dl className="kv">
            <dt>{t("Тавсия нарх")}</dt><dd><strong>${est.recommendedPriceUsd.toFixed(2)}</strong></dd>
            <dt>{t("Таннарх")}</dt><dd>${est.costUsd.toFixed(2)}</dd>
            <dt>{t("Етказиш")}</dt><dd>${est.shippingUsd.toFixed(2)}</dd>
            <dt>FBA</dt><dd>${est.fbaFeeUsd.toFixed(2)}</dd>
            <dt>{t("АҚШ божи")}</dt>
            <dd>
              ${est.dutyUsd.toFixed(2)}{" "}
              <span className="muted">
                ({rule.hts || "HTS ?"}: {rule.ratePct}% + {duties.additionalPct}%
                {rule.perKgUsd ? ` + $${rule.perKgUsd}/${t("кг")}` : ""}
                {rule.verified ? "" : `, ${t("тахмин")}`})
              </span>
            </dd>
            <dt>Amazon 15%</dt><dd>${est.amazonReferralUsd.toFixed(2)}</dd>
            <dt>{t("Платформа")} 10%</dt><dd>${est.platformFeeUsd.toFixed(2)}</dd>
            <dt>{t("Ишлаб чиқарувчига")}</dt><dd>{formatUzs(est.producerPayoutUzs, t)}</dd>
          </dl>
          <form action={generateListing} style={{ marginTop: 20 }}>
            <input type="hidden" name="id" value={p.id} />
            <SubmitButton disabled={!aiConfigured()} pendingLabel={t("AI листинг тайёрламоқда…")}>
              {p.titleEn ? t("AI билан қайта яратиш") : t("AI билан инглизча листинг яратиш")}
            </SubmitButton>
          </form>
        </div>
      </div>

      <h2>{t("Amazon листинги")} (en_US)</h2>
      <form action={saveListing} className="card stack">
        <input type="hidden" name="id" value={p.id} />
        <div>
          <label htmlFor="titleEn">Title</label>
          <input id="titleEn" name="titleEn" defaultValue={p.titleEn ?? ""} maxLength={200} />
        </div>
        <div>
          <label htmlFor="bulletsEn">
            Bullet points <span className="hint">({t("ҳар бири алоҳида қаторда")})</span>
          </label>
          <textarea id="bulletsEn" name="bulletsEn" defaultValue={parseJsonArray(p.bulletsEn).join("\n")} />
        </div>
        <div>
          <label htmlFor="descriptionEn">Description</label>
          <textarea id="descriptionEn" name="descriptionEn" defaultValue={p.descriptionEn ?? ""} />
        </div>
        <div>
          <label htmlFor="keywordsEn">Search terms</label>
          <input id="keywordsEn" name="keywordsEn" defaultValue={p.keywordsEn ?? ""} />
        </div>
        <div className="row">
          <div>
            <label htmlFor="productType">Product type</label>
            <input id="productType" name="productType" defaultValue={p.productType ?? ""} placeholder="RUG" />
          </div>
          <div>
            <label htmlFor="priceUsd">{t("Нарх")} (USD)</label>
            <input id="priceUsd" name="priceUsd" inputMode="decimal" defaultValue={p.priceUsd ?? est.recommendedPriceUsd} />
          </div>
          <div>
            <label htmlFor="sku">SKU</label>
            <input id="sku" name="sku" defaultValue={p.sku ?? defaultSku} />
          </div>
          <div>
            <label htmlFor="fnsku">
              FNSKU <span className="hint">({t("Amazon беради, X00...")})</span>
            </label>
            <input id="fnsku" name="fnsku" defaultValue={p.fnsku ?? ""} placeholder="X001ABCDEF" maxLength={10} />
          </div>
        </div>
        <div>
          <label htmlFor="adminNote">
            {t("Изоҳ")} <span className="hint">({t("рад этилса, ишлаб чиқарувчи кўради")})</span>
          </label>
          <textarea id="adminNote" name="adminNote" defaultValue={p.adminNote ?? ""} style={{ minHeight: 70 }} />
        </div>
        <div className="actions">
          <SubmitButton className="btn secondary" formAction={saveListing} pendingLabel={t("Сақланмоқда…")}>
            {t("Сақлаш")}
          </SubmitButton>
          <SubmitButton formAction={approveListing} pendingLabel={t("Сақланмоқда…")}>
            {t("Сақлаш ва тасдиқлаш")}
          </SubmitButton>
          <SubmitButton className="btn danger" formAction={rejectListing} pendingLabel={t("Сақланмоқда…")}>
            {t("Рад этиш")}
          </SubmitButton>
        </div>
      </form>

      <h2>{t("Amazon'га юбориш")}</h2>
      <div className="card stack">
        <p className="muted" style={{ margin: 0 }}>
          {t("Аввал «Текшириш» (VALIDATION_PREVIEW): Amazon листингни сақламасдан хатоларни қайтаради.")}
        </p>
        <div className="actions">
          <form action={publishListing}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="mode" value="preview" />
            <SubmitButton className="btn secondary" pendingLabel={t("Кутилмоқда…")}>{t("Текшириш")}</SubmitButton>
          </form>
          <form action={publishListing}>
            <input type="hidden" name="id" value={p.id} />
            <SubmitButton disabled={!canPublish} pendingLabel={t("Юборилмоқда…")}>{t("Amazon'га жойлаш")}</SubmitButton>
          </form>
        </div>
        {p.amazonStatus && (
          <>
            <p style={{ margin: 0 }}>
              {t("Охирги жавоб")}: <strong>{p.amazonStatus}</strong>
            </p>
            <pre>{p.amazonResponse}</pre>
          </>
        )}
      </div>
    </>
  );
}
