import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLang } from "@/lib/i18n-server";
import { formatDate, formatDateTime, translator } from "@/lib/i18n";
import { syncOrdersAction } from "@/lib/actions";
import { spApiConfig } from "@/lib/amazon/spapi";
import { EARNING_ORDER_STATUSES } from "@/lib/pricing";
import { ErrorBox } from "../../ErrorBox";
import { SubmitButton } from "../../SubmitButton";

export default async function AdminOrders({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; synced?: string }>;
}) {
  await requireAdmin();
  const lang = await getLang();
  const t = translator(lang);
  const { error, synced } = await searchParams;
  const orders = await db.order.findMany({
    include: { items: { include: { product: { include: { owner: true } } } } },
    orderBy: { purchaseDate: "desc" },
    take: 200,
  });
  const last = await db.syncState.findUnique({ where: { key: "orders.lastUpdatedAfter" } });

  return (
    <>
      <h1>{t("Буюртмалар")}</h1>
      <ErrorBox error={error} />
      {synced && (
        <div className="alert ok">
          {t("Синхронланди (буюртма / қатор)")}: {synced}
        </div>
      )}
      {!spApiConfig() && (
        <div className="alert warn">
          {t("MOCK режим: «Синхронлаш» сотувдаги товар учун синов буюртмаси яратади.")}
        </div>
      )}
      <div className="actions" style={{ alignItems: "center", marginBottom: 16 }}>
        <form action={syncOrdersAction}>
          <SubmitButton pendingLabel={t("Кутилмоқда…")}>{t("Amazon'дан синхронлаш")}</SubmitButton>
        </form>
        {last && (
          <span className="muted">
            {t("Охирги синхронлаш")}: {formatDateTime(new Date(last.value), lang)}
          </span>
        )}
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Буюртма")}</th>
              <th>{t("Сана")}</th>
              <th>{t("Ҳолат")}</th>
              <th>{t("Товар")}</th>
              <th>{t("Сумма")}</th>
              <th>{t("Ишлаб чиқарувчига")}</th>
            </tr>
          </thead>
          <tbody>
            {orders.flatMap((o) =>
              o.items.map((it, idx) => (
                <tr key={it.id}>
                  <td>
                    {idx === 0 ? o.amazonOrderId : ""}
                    {idx === 0 && o.mock && <> <span className="badge">MOCK</span></>}
                  </td>
                  <td>{idx === 0 ? formatDate(o.purchaseDate, lang) : ""}</td>
                  <td>
                    {idx === 0 && (
                      <span className={`badge ${EARNING_ORDER_STATUSES.includes(o.status) ? "LISTED" : ""}`}>
                        {o.status}
                      </span>
                    )}
                  </td>
                  <td>
                    {it.product ? (
                      <Link href={`/admin/products/${it.product.id}`}>{it.product.nameUz}</Link>
                    ) : (
                      <span className="muted">{t("Номаълум SKU")}: {it.sku}</span>
                    )}
                    <br />
                    <span className="muted">
                      {it.quantity} {t("дона")}
                      {it.product ? ` · ${it.product.owner.company}` : ""}
                    </span>
                  </td>
                  <td>${it.itemPriceUsd.toFixed(2)}</td>
                  <td>
                    {it.payoutUsd != null ? `$${it.payoutUsd.toFixed(2)}` : "—"}
                    {it.payoutId && <> <span className="badge APPROVED">{t("тўловда")}</span></>}
                  </td>
                </tr>
              )),
            )}
            {orders.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">{t("Буюртмалар йўқ")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
