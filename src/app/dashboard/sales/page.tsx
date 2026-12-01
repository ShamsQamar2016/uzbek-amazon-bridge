import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLang } from "@/lib/i18n-server";
import { formatDate, formatUzs, translator } from "@/lib/i18n";
import { unpaidEarningItemsWhere } from "@/lib/sales";
import { getUsdUzsRate } from "@/lib/fx";

export default async function SalesPage() {
  const user = await requireUser();
  const lang = await getLang();
  const t = translator(lang);
  const rate = await getUsdUzsRate();

  const [items, unpaid, payouts] = await Promise.all([
    db.orderItem.findMany({
      where: { product: { ownerId: user.id } },
      include: { order: true, product: true },
      orderBy: { order: { purchaseDate: "desc" } },
      take: 200,
    }),
    db.orderItem.findMany({ where: unpaidEarningItemsWhere(user.id) }),
    db.payout.findMany({ where: { producerId: user.id }, orderBy: { createdAt: "desc" } }),
  ]);

  const balanceUsd = unpaid.reduce((s, i) => s + (i.payoutUsd ?? 0), 0);
  const pendingUzs = payouts.filter((p) => p.status === "PENDING").reduce((s, p) => s + p.amountUzs, 0);
  const paidUzs = payouts.filter((p) => p.status === "PAID").reduce((s, p) => s + p.amountUzs, 0);
  const soldUnits = items
    .filter((i) => i.order.status !== "Canceled")
    .reduce((s, i) => s + i.quantity, 0);

  return (
    <>
      <h1>{t("Сотувлар ва тўловлар")}</h1>
      <div className="grid stats">
        <div className="card">
          <div className="muted">{t("Сотилган")}</div>
          <div className="stat">{soldUnits} {t("дона")}</div>
        </div>
        <div className="card">
          <div className="muted">{t("Балансингиз (тўловга тайёр)")}</div>
          <div className="stat">{formatUzs(Math.round(balanceUsd * rate), t)}</div>
        </div>
        <div className="card">
          <div className="muted">{t("Тўланмоқда")}</div>
          <div className="stat">{formatUzs(pendingUzs, t)}</div>
        </div>
        <div className="card">
          <div className="muted">{t("Жами тўланган")}</div>
          <div className="stat">{formatUzs(paidUzs, t)}</div>
        </div>
      </div>

      <h2>{t("Сотувлар")}</h2>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Сана")}</th>
              <th>{t("Товар")}</th>
              <th>{t("Миқдор")}</th>
              <th>{t("Сизга")}</th>
              <th>{t("Ҳолат")}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td>{formatDate(i.order.purchaseDate, lang)}</td>
                <td>{i.product?.nameUz}</td>
                <td>{i.quantity}</td>
                <td>{i.payoutUsd != null ? formatUzs(Math.round(i.payoutUsd * rate), t) : "—"}</td>
                <td>
                  {i.order.status === "Canceled" ? (
                    <span className="badge REJECTED">{t("Бекор қилинди")}</span>
                  ) : i.payoutId ? (
                    <span className="badge LISTED">{t("Тўловга киритилди")}</span>
                  ) : i.order.status === "Shipped" ? (
                    <span className="badge APPROVED">{t("Жўнатилди")}</span>
                  ) : (
                    <span className="badge IN_REVIEW">{t("Жўнатилмоқда")}</span>
                  )}
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">{t("Ҳали сотувлар йўқ")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2>{t("Тўловлар")}</h2>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Сана")}</th>
              <th>{t("Сумма")}</th>
              <th>{t("Ҳолат")}</th>
            </tr>
          </thead>
          <tbody>
            {payouts.map((p) => (
              <tr key={p.id}>
                <td>{formatDate(p.createdAt, lang)}</td>
                <td>{formatUzs(p.amountUzs, t)}</td>
                <td>
                  {p.status === "PAID" ? (
                    <span className="badge LISTED">
                      {t("Тўланди")} {(p.paidAt ? formatDate(p.paidAt, lang) : "")}
                    </span>
                  ) : (
                    <span className="badge IN_REVIEW">{t("Кутилмоқда")}</span>
                  )}
                </td>
              </tr>
            ))}
            {payouts.length === 0 && (
              <tr>
                <td colSpan={3} className="muted">{t("Ҳали тўловлар йўқ")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
