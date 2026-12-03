import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLang } from "@/lib/i18n-server";
import { formatDate, translator } from "@/lib/i18n";
import {
  addShipmentItem,
  deleteShipment,
  removeShipmentItem,
  setShipmentStatus,
  updateShipment,
} from "@/lib/actions";
import { INFORMAL_ENTRY_LIMIT_USD, SHIPMENT_FLOW, nextShipmentStatus, prevShipmentStatus } from "@/lib/shipments";
import { loadShipment } from "@/lib/shipments-server";
import { SHIPMENT_STATUS_LABELS } from "@/lib/status";
import { ErrorBox } from "../../../ErrorBox";
import { SubmitButton } from "../../../SubmitButton";

export default async function ShipmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  await requireAdmin();
  const lang = await getLang();
  const t = translator(lang);
  const { id } = await params;
  const { error, ok } = await searchParams;
  const data = await loadShipment(id);
  if (!data) notFound();
  const { shipment: s, lines, totals } = data;
  const editable = s.status === "PREPARING";
  const next = nextShipmentStatus(s.status);
  const prev = prevShipmentStatus(s.status);
  const missingFnsku = lines.filter((l) => !l.product.fnsku);

  const products = editable
    ? await db.product.findMany({
        where: { status: { in: ["APPROVED", "LISTED"] } },
        include: { owner: true },
        orderBy: { nameUz: "asc" },
      })
    : [];

  const stepIndex = SHIPMENT_FLOW.indexOf(s.status as (typeof SHIPMENT_FLOW)[number]);

  return (
    <>
      <p>
        <Link href="/admin/shipments">← {t("Барча юклар")}</Link>
      </p>
      <h1>{s.name}</h1>
      {ok && <div className="alert ok">{t("Сақланди")}</div>}
      <ErrorBox error={error} />

      <ol className="flow" aria-label={t("Ҳолат")}>
        {SHIPMENT_FLOW.map((st, i) => (
          <li key={st} className={i < stepIndex ? "done" : i === stepIndex ? "current" : ""} aria-current={i === stepIndex ? "step" : undefined}>
            {t(SHIPMENT_STATUS_LABELS[st])}
          </li>
        ))}
      </ol>

      <div className="actions" style={{ margin: "12px 0 20px" }}>
        {next && (
          <form action={setShipmentStatus}>
            <input type="hidden" name="id" value={s.id} />
            <input type="hidden" name="status" value={next} />
            <SubmitButton pendingLabel={t("Сақланмоқда…")}>
              → {t(SHIPMENT_STATUS_LABELS[next])}
            </SubmitButton>
          </form>
        )}
        {prev && (
          <form action={setShipmentStatus}>
            <input type="hidden" name="id" value={s.id} />
            <input type="hidden" name="status" value={prev} />
            <SubmitButton className="btn secondary" pendingLabel={t("Сақланмоқда…")}>
              ← {t("Орқага")}
            </SubmitButton>
          </form>
        )}
        <Link href={`/admin/shipments/${s.id}/labels`} className="btn secondary">
          {t("Amazon ёрлиқлари")}
        </Link>
        <Link href={`/admin/shipments/${s.id}/invoice`} className="btn secondary">
          {t("Инвойс (божхона учун)")}
        </Link>
      </div>

      <div className="grid stats">
        <div className="card">
          <div className="muted">{t("Дона")}</div>
          <div className="stat">{totals.units}</div>
        </div>
        <div className="card">
          <div className="muted">{t("Оғирлик (тахминий)")}</div>
          <div className="stat">{totals.weightKg} {t("кг")}</div>
        </div>
        <div className="card">
          <div className="muted">{t("Божхона қиймати")}</div>
          <div className="stat">${totals.valueUsd.toFixed(2)}</div>
        </div>
        <div className="card">
          <div className="muted">{t("АҚШ божи (тахминий)")}</div>
          <div className="stat">${totals.dutyUsd.toFixed(2)}</div>
        </div>
      </div>

      {totals.overInformalLimit && (
        <div className="alert warn" style={{ marginTop: 16 }}>
          {t("Юк қиймати соддалаштирилган расмийлаштириш чегарасидан ошди")} (${INFORMAL_ENTRY_LIMIT_USD}).{" "}
          {t("Расмий расмийлаштириш ва бож кафолати керак бўлиши мумкин — брокер билан маслаҳатлашинг ёки юкни иккига бўлинг.")}
        </div>
      )}
      {missingFnsku.length > 0 && (
        <div className="alert warn" style={{ marginTop: 16 }}>
          {t("FNSKU киритилмаган товарлар")}: {missingFnsku.map((l) => l.product.nameUz).join(", ")}.{" "}
          {t("Товар саҳифасида Amazon берган FNSKU'ни киритинг — усиз ёрлиқ чоп этиб бўлмайди.")}
        </div>
      )}

      <h2>{t("Таркиби")}</h2>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Товар")}</th>
              <th>FNSKU</th>
              <th>{t("Дона")}</th>
              <th>{t("Оғирлик")}</th>
              <th>{t("Қиймати")}</th>
              <th>{t("Бож")}</th>
              {editable && <th></th>}
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id}>
                <td>
                  <Link href={`/admin/products/${l.product.id}`}>{l.product.nameUz}</Link>
                  <br />
                  <span className="muted">
                    {l.product.owner.company} · SKU {l.product.sku ?? "—"}
                  </span>
                </td>
                <td>{l.product.fnsku ?? <span className="badge REJECTED">{t("йўқ")}</span>}</td>
                <td>{l.quantity}</td>
                <td>{Math.round(l.product.weightKg * l.quantity * 1000) / 1000} {t("кг")}</td>
                <td>${(l.unitValueUsd * l.quantity).toFixed(2)}</td>
                <td>${(l.unitDutyUsd * l.quantity).toFixed(2)}</td>
                {editable && (
                  <td>
                    <form action={removeShipmentItem}>
                      <input type="hidden" name="shipmentId" value={s.id} />
                      <input type="hidden" name="itemId" value={l.id} />
                      <SubmitButton className="btn-link" pendingLabel={t("Кутилмоқда…")}>{t("Ўчириш")}</SubmitButton>
                    </form>
                  </td>
                )}
              </tr>
            ))}
            {lines.length === 0 && (
              <tr>
                <td colSpan={7} className="muted">{t("Юк бўш")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editable && (
        <form action={addShipmentItem} className="card row" style={{ marginTop: 12, alignItems: "end" }}>
          <input type="hidden" name="shipmentId" value={s.id} />
          <div style={{ gridColumn: "span 2" }}>
            <label htmlFor="productId">{t("Товар қўшиш")}</label>
            <select id="productId" name="productId" required defaultValue="">
              <option value="" disabled>
                {products.length ? t("Тасдиқланган товарни танланг") : t("Тасдиқланган товарлар йўқ")}
              </option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameUz} — {p.owner.company} ({t("бор")}: {p.quantity})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="quantity">{t("Дона")}</label>
            <input id="quantity" name="quantity" type="number" min={1} required />
          </div>
          <div>
            <SubmitButton pendingLabel={t("Кутилмоқда…")}>{t("Қўшиш")}</SubmitButton>
          </div>
        </form>
      )}

      <h2>{t("Маълумотлар")}</h2>
      <form action={updateShipment} className="card stack">
        <input type="hidden" name="id" value={s.id} />
        <div className="row">
          <div>
            <label htmlFor="sname">{t("Юк номи")}</label>
            <input id="sname" name="name" defaultValue={s.name} required />
          </div>
          <div>
            <label htmlFor="carrier">{t("Ташувчи")}</label>
            <input id="carrier" name="carrier" defaultValue={s.carrier ?? ""} />
          </div>
          <div>
            <label htmlFor="trackingNumber">{t("Кузатув рақами")}</label>
            <input id="trackingNumber" name="trackingNumber" defaultValue={s.trackingNumber ?? ""} />
          </div>
        </div>
        <div className="row">
          <div>
            <label htmlFor="destination">{t("Қаерга (prep center)")}</label>
            <input id="destination" name="destination" defaultValue={s.destination ?? ""} />
          </div>
          <div>
            <label htmlFor="amazonShipmentId">{t("Amazon юк рақами (FBA...)")}</label>
            <input id="amazonShipmentId" name="amazonShipmentId" defaultValue={s.amazonShipmentId ?? ""} />
          </div>
        </div>
        <div>
          <label htmlFor="notes">{t("Изоҳ")}</label>
          <textarea id="notes" name="notes" defaultValue={s.notes ?? ""} style={{ minHeight: 70 }} />
        </div>
        <dl className="kv">
          <dt>{t("Яратилган")}</dt>
          <dd>{formatDate(s.createdAt, lang)}</dd>
          <dt>{t("Жўнатилган")}</dt>
          <dd>{s.shippedAt ? formatDate(s.shippedAt, lang) : "—"}</dd>
          <dt>{t("Prep center'га етди")}</dt>
          <dd>{s.arrivedAt ? formatDate(s.arrivedAt, lang) : "—"}</dd>
          <dt>{t("Amazon қабул қилди")}</dt>
          <dd>{s.receivedAt ? formatDate(s.receivedAt, lang) : "—"}</dd>
        </dl>
        <div className="actions">
          <SubmitButton pendingLabel={t("Сақланмоқда…")}>{t("Сақлаш")}</SubmitButton>
        </div>
      </form>

      {editable && (
        <form action={deleteShipment} style={{ marginTop: 16 }}>
          <input type="hidden" name="id" value={s.id} />
          <SubmitButton className="btn danger" pendingLabel={t("Кутилмоқда…")}>{t("Юкни ўчириш")}</SubmitButton>
        </form>
      )}
    </>
  );
}
