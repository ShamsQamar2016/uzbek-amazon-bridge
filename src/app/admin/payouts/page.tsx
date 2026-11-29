import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { formatUzs } from "@/lib/i18n";
import { cancelPayout, createPayout, markPayoutPaid } from "@/lib/actions";
import { unpaidEarningItemsWhere } from "@/lib/sales";
import { ErrorBox } from "../../ErrorBox";

export default async function AdminPayouts({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireAdmin();
  const t = await getT();
  const { error } = await searchParams;
  const rate = Number(process.env.USD_UZS_RATE || 12700);

  const unpaid = await db.orderItem.findMany({
    where: unpaidEarningItemsWhere(),
    include: { product: { include: { owner: true } } },
  });
  const balances = new Map<string, { company: string; phone: string; usd: number; items: number }>();
  for (const it of unpaid) {
    const owner = it.product!.owner;
    const b = balances.get(owner.id) ?? { company: owner.company, phone: owner.phone, usd: 0, items: 0 };
    b.usd += it.payoutUsd ?? 0;
    b.items += 1;
    balances.set(owner.id, b);
  }

  const payouts = await db.payout.findMany({
    include: { producer: true, _count: { select: { items: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <>
      <h1>{t("Тўловлар")}</h1>
      <ErrorBox error={error} />
      <p className="muted">
        {t("Фақат жўнатилган (Shipped) буюртмалар тўловга киради. Курс")}: 1 USD = {formatUzs(rate, t)}
      </p>

      <h2>{t("Тўланмаган баланслар")}</h2>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Ишлаб чиқарувчи")}</th>
              <th>{t("Сотувлар")}</th>
              <th>{t("Сумма")}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {[...balances.entries()].map(([producerId, b]) => (
              <tr key={producerId}>
                <td>
                  {b.company}
                  <br />
                  <span className="muted">{b.phone}</span>
                </td>
                <td>{b.items}</td>
                <td>
                  <strong>{formatUzs(Math.round(b.usd * rate), t)}</strong>
                  <br />
                  <span className="muted">${b.usd.toFixed(2)}</span>
                </td>
                <td>
                  <form action={createPayout}>
                    <input type="hidden" name="producerId" value={producerId} />
                    <button className="btn" type="submit">{t("Тўлов яратиш")}</button>
                  </form>
                </td>
              </tr>
            ))}
            {balances.size === 0 && (
              <tr>
                <td colSpan={4} className="muted">{t("Тўланмаган сотувлар йўқ")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2>{t("Тўловлар тарихи")}</h2>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Сана")}</th>
              <th>{t("Ишлаб чиқарувчи")}</th>
              <th>{t("Сумма")}</th>
              <th>{t("Ҳолат")}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {payouts.map((p) => (
              <tr key={p.id}>
                <td>{p.createdAt.toLocaleDateString("ru-RU")}</td>
                <td>{p.producer.company}</td>
                <td>
                  <strong>{formatUzs(p.amountUzs, t)}</strong>
                  <br />
                  <span className="muted">
                    ${p.amountUsd.toFixed(2)} · {p._count.items} {t("сотув")}
                  </span>
                </td>
                <td>
                  {p.status === "PAID" ? (
                    <>
                      <span className="badge LISTED">{t("Тўланди")}</span>
                      <br />
                      <span className="muted">
                        № {p.reference} · {p.paidAt?.toLocaleDateString("ru-RU")}
                      </span>
                    </>
                  ) : (
                    <span className="badge IN_REVIEW">{t("Кутилмоқда")}</span>
                  )}
                </td>
                <td>
                  {p.status === "PENDING" && (
                    <div className="stack">
                      <form action={markPayoutPaid} className="actions">
                        <input type="hidden" name="id" value={p.id} />
                        <input
                          name="reference"
                          placeholder={t("Тўлов топшириқномаси №")}
                          aria-label={t("Тўлов топшириқномаси №")}
                          required
                          style={{ maxWidth: 200 }}
                        />
                        <button className="btn" type="submit">{t("Тўланди")}</button>
                      </form>
                      <form action={cancelPayout}>
                        <input type="hidden" name="id" value={p.id} />
                        <button className="btn-link" type="submit">{t("Бекор қилиш")}</button>
                      </form>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {payouts.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">{t("Ҳали тўловлар йўқ")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
