import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { calculatePricing } from "@/lib/pricing";
import { STATUS_LABELS, parseJsonArray } from "@/lib/status";

const STEPS = ["SUBMITTED", "IN_REVIEW", "APPROVED", "LISTED"];

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const p = await db.product.findUnique({ where: { id } });
  if (!p || (p.ownerId !== user.id && user.role !== "ADMIN")) notFound();

  const rate = Number(process.env.USD_UZS_RATE || 12700);
  const est = calculatePricing({ costUzs: p.costUzs, weightKg: p.weightKg, usdUzsRate: rate });
  const current = STEPS.indexOf(p.status);

  return (
    <>
      <h1>{p.nameUz}</h1>
      <p><span className={`badge ${p.status}`}>{STATUS_LABELS[p.status] ?? p.status}</span></p>

      {p.status === "REJECTED" && p.adminNote && <div className="alert error">{p.adminNote}</div>}

      <div className="grid">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Босқичлар</h2>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s} style={{ opacity: current >= i ? 1 : 0.45 }}>{STATUS_LABELS[s]}</li>
            ))}
          </ol>
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Тахминий ҳисоб</h2>
          <dl className="kv">
            <dt>Amazon нархи</dt><dd>${(p.priceUsd ?? est.recommendedPriceUsd).toFixed(2)}</dd>
            <dt>Сизга (бир дона)</dt><dd>{est.producerPayoutUzs.toLocaleString("ru-RU")} сўм</dd>
            <dt>Миқдор</dt><dd>{p.quantity} дона</dd>
          </dl>
        </div>
      </div>

      <h2>Маълумотлар</h2>
      <div className="card stack">
        <div className="thumbs">
          {parseJsonArray(p.images).map((src) => <img key={src} src={src} alt="" />)}
        </div>
        <p style={{ whiteSpace: "pre-line" }}>{p.descriptionUz}</p>
        <dl className="kv">
          <dt>Категория</dt><dd>{p.category}</dd>
          <dt>Материал</dt><dd>{p.materials || "—"}</dd>
          <dt>Таннарх</dt><dd>{p.costUzs.toLocaleString("ru-RU")} сўм</dd>
          <dt>Оғирлик</dt><dd>{p.weightKg} кг</dd>
          <dt>Штрих-код</dt><dd>{p.gtin || "—"}</dd>
        </dl>
      </div>

      {p.titleEn && (
        <>
          <h2>Amazon'даги кўриниши (инглизча)</h2>
          <div className="card stack">
            <strong>{p.titleEn}</strong>
            <ul>{parseJsonArray(p.bulletsEn).map((b) => <li key={b}>{b}</li>)}</ul>
          </div>
        </>
      )}
    </>
  );
}
