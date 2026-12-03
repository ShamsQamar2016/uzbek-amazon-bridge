import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLang } from "@/lib/i18n-server";
import { formatDate, translator } from "@/lib/i18n";
import { createShipment } from "@/lib/actions";
import { SHIPMENT_STATUS_LABELS } from "@/lib/status";
import { ErrorBox } from "../../ErrorBox";
import { SubmitButton } from "../../SubmitButton";

const BADGE: Record<string, string> = {
  PREPARING: "DRAFT",
  IN_TRANSIT: "IN_REVIEW",
  AT_PREP_CENTER: "IN_REVIEW",
  SENT_TO_AMAZON: "APPROVED",
  RECEIVED: "LISTED",
};

export default async function AdminShipments({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireAdmin();
  const lang = await getLang();
  const t = translator(lang);
  const { error } = await searchParams;
  const shipments = await db.shipment.findMany({
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <>
      <h1>{t("Юклар")}</h1>
      <p className="muted">
        {t("Тошкент → АҚШ (prep center) → Amazon FBA. Юкка тасдиқланган товарларни қўшинг, Amazon ёрлиқлари ва инвойсни чоп этинг, ҳолатини кузатинг.")}
      </p>
      <ErrorBox error={error} />

      <form action={createShipment} className="card row" style={{ alignItems: "end" }}>
        <div>
          <label htmlFor="name">{t("Юк номи")}</label>
          <input id="name" name="name" placeholder={t("Масалан: 1-синов юки, декабрь")} required />
        </div>
        <div>
          <label htmlFor="carrier">{t("Ташувчи")}</label>
          <input id="carrier" name="carrier" placeholder="DHL / FedEx / UPS" />
        </div>
        <div>
          <label htmlFor="destination">{t("Қаерга (prep center)")}</label>
          <input id="destination" name="destination" />
        </div>
        <div>
          <SubmitButton pendingLabel={t("Сақланмоқда…")}>{t("Янги юк")}</SubmitButton>
        </div>
      </form>

      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <table>
          <thead>
            <tr>
              <th>{t("Юк")}</th>
              <th>{t("Сана")}</th>
              <th>{t("Дона")}</th>
              <th>{t("Ташувчи")}</th>
              <th>{t("Ҳолат")}</th>
            </tr>
          </thead>
          <tbody>
            {shipments.map((s) => (
              <tr key={s.id}>
                <td>
                  <Link href={`/admin/shipments/${s.id}`}>{s.name}</Link>
                </td>
                <td>{formatDate(s.createdAt, lang)}</td>
                <td>{s.items.reduce((n, i) => n + i.quantity, 0)}</td>
                <td>
                  {s.carrier || "—"}
                  {s.trackingNumber && (
                    <>
                      <br />
                      <span className="muted">{s.trackingNumber}</span>
                    </>
                  )}
                </td>
                <td>
                  <span className={`badge ${BADGE[s.status] ?? ""}`}>{t(SHIPMENT_STATUS_LABELS[s.status] ?? s.status)}</span>
                </td>
              </tr>
            ))}
            {shipments.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">{t("Ҳали юклар йўқ")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
