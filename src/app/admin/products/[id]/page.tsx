import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { calculatePricing } from "@/lib/pricing";
import { STATUS_LABELS, parseJsonArray } from "@/lib/status";
import { approveListing, generateListing, publishListing, rejectListing, saveListing } from "@/lib/actions";
import { aiConfigured } from "@/lib/ai";
import { ErrorBox } from "../../../ErrorBox";

export default async function AdminProduct({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { error } = await searchParams;
  const p = await db.product.findUnique({ where: { id }, include: { owner: true } });
  if (!p) notFound();

  const rate = Number(process.env.USD_UZS_RATE || 12700);
  const est = calculatePricing({ costUzs: p.costUzs, weightKg: p.weightKg, usdUzsRate: rate });
  const defaultSku = `UZB-${p.id.slice(-8).toUpperCase()}`;
  const canPublish = p.status === "APPROVED" || p.status === "LISTED";

  return (
    <>
      <p><Link href="/admin">← Барча товарлар</Link></p>
      <h1>{p.nameUz}</h1>
      <p>
        <span className={`badge ${p.status}`}>{STATUS_LABELS[p.status] ?? p.status}</span>{" "}
        <span className="muted">
          {p.owner.company} · {p.owner.phone}
          {p.owner.city ? ` · ${p.owner.city}` : ""}
        </span>
      </p>
      <ErrorBox error={error} />

      <div className="grid">
        <div className="card stack">
          <h2 style={{ marginTop: 0 }}>Ишлаб чиқарувчи маълумоти</h2>
          <div className="thumbs">
            {parseJsonArray(p.images).map((src) => (
              <a key={src} href={src} target="_blank" rel="noreferrer">
                <img src={src} alt="" />
              </a>
            ))}
          </div>
          <p style={{ whiteSpace: "pre-line" }}>{p.descriptionUz}</p>
          <dl className="kv">
            <dt>Категория</dt><dd>{p.category}</dd>
            <dt>Бренд</dt><dd>{p.brand || "—"}</dd>
            <dt>Материал</dt><dd>{p.materials || "—"}</dd>
            <dt>Таннарх</dt><dd>{p.costUzs.toLocaleString("ru-RU")} сўм</dd>
            <dt>Миқдор</dt><dd>{p.quantity}</dd>
            <dt>Оғирлик</dt><dd>{p.weightKg} кг</dd>
            <dt>Ўлчам</dt><dd>{[p.lengthCm, p.widthCm, p.heightCm].map((d) => d ?? "?").join(" × ")} см</dd>
            <dt>GTIN</dt><dd>{p.gtin || "йўқ (exemption керак)"}</dd>
          </dl>
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Нарх ҳисоби</h2>
          <dl className="kv">
            <dt>Тавсия нарх</dt><dd><strong>${est.recommendedPriceUsd.toFixed(2)}</strong></dd>
            <dt>Таннарх</dt><dd>${est.costUsd.toFixed(2)}</dd>
            <dt>Етказиш</dt><dd>${est.shippingUsd.toFixed(2)}</dd>
            <dt>FBA</dt><dd>${est.fbaFeeUsd.toFixed(2)}</dd>
            <dt>Amazon 15%</dt><dd>${est.amazonReferralUsd.toFixed(2)}</dd>
            <dt>Платформа 10%</dt><dd>${est.platformFeeUsd.toFixed(2)}</dd>
            <dt>Ишлаб чиқарувчига</dt><dd>{est.producerPayoutUzs.toLocaleString("ru-RU")} сўм</dd>
          </dl>
          <form action={generateListing} style={{ marginTop: 20 }}>
            <input type="hidden" name="id" value={p.id} />
            <button className="btn" type="submit" disabled={!aiConfigured()}>
              {p.titleEn ? "AI билан қайта яратиш" : "AI билан инглизча листинг яратиш"}
            </button>
          </form>
        </div>
      </div>

      <h2>Amazon листинги (en_US)</h2>
      <form action={saveListing} className="card stack">
        <input type="hidden" name="id" value={p.id} />
        <div>
          <label htmlFor="titleEn">Title</label>
          <input id="titleEn" name="titleEn" defaultValue={p.titleEn ?? ""} maxLength={200} />
        </div>
        <div>
          <label htmlFor="bulletsEn">Bullet points <span className="hint">(ҳар бири алоҳида қаторда)</span></label>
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
            <label htmlFor="priceUsd">Нарх (USD)</label>
            <input id="priceUsd" name="priceUsd" inputMode="decimal" defaultValue={p.priceUsd ?? est.recommendedPriceUsd} />
          </div>
          <div>
            <label htmlFor="sku">SKU</label>
            <input id="sku" name="sku" defaultValue={p.sku ?? defaultSku} />
          </div>
        </div>
        <div>
          <label htmlFor="adminNote">Изоҳ <span className="hint">(рад этилса, ишлаб чиқарувчи кўради)</span></label>
          <textarea id="adminNote" name="adminNote" defaultValue={p.adminNote ?? ""} style={{ minHeight: 70 }} />
        </div>
        <div className="actions">
          <button className="btn secondary" type="submit">Сақлаш</button>
          <button className="btn" type="submit" formAction={approveListing}>Сақлаш ва тасдиқлаш</button>
          <button className="btn danger" type="submit" formAction={rejectListing}>Рад этиш</button>
        </div>
      </form>

      <h2>Amazon'га юбориш</h2>
      <div className="card stack">
        <p className="muted" style={{ margin: 0 }}>
          Аввал «Текшириш» (VALIDATION_PREVIEW): Amazon листингни сақламасдан хатоларни қайтаради.
        </p>
        <div className="actions">
          <form action={publishListing}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="mode" value="preview" />
            <button className="btn secondary" type="submit">Текшириш</button>
          </form>
          <form action={publishListing}>
            <input type="hidden" name="id" value={p.id} />
            <button className="btn" type="submit" disabled={!canPublish}>Amazon'га жойлаш</button>
          </form>
        </div>
        {p.amazonStatus && (
          <>
            <p style={{ margin: 0 }}>Охирги жавоб: <strong>{p.amazonStatus}</strong></p>
            <pre>{p.amazonResponse}</pre>
          </>
        )}
      </div>
    </>
  );
}
