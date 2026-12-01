import type { User } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLang } from "@/lib/i18n-server";
import { formatDate, formatUzs, translator } from "@/lib/i18n";
import { cancelPayout, createPayout, markPayoutPaid } from "@/lib/actions";
import { unpaidEarningItemsWhere } from "@/lib/sales";
import { ErrorBox } from "../../ErrorBox";
import { SubmitButton } from "../../SubmitButton";
import { getUsdUzsRate } from "@/lib/fx";

export default async function AdminPayouts({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireAdmin();
  const lang = await getLang();
  const t = translator(lang);
  const { error } = await searchParams;
  const rate = await getUsdUzsRate();

  const unpaid = await db.orderItem.findMany({
    where: unpaidEarningItemsWhere(),
    include: { product: { include: { owner: true } } },
  });
  const balances = new Map<string, { owner: User; usd: number; items: number }>();
  for (const it of unpaid) {
    const owner = it.product!.owner;
    const b = balances.get(owner.id) ?? { owner, usd: 0, items: 0 };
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
                  {b.owner.company}
                  <br />
                  <span className="muted">{b.owner.phone}</span>
                  <BankDetails user={b.owner} t={t} />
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
                    <SubmitButton pendingLabel={t("Кутилмоқда…")}>{t("Тўлов яратиш")}</SubmitButton>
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
                <td>{formatDate(p.createdAt, lang)}</td>
                <td>
                  {p.producer.company}
                  <BankDetails user={p.producer} t={t} />
                </td>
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
                        № {p.reference} · {(p.paidAt ? formatDate(p.paidAt, lang) : "")}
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
                        <SubmitButton pendingLabel={t("Сақланмоқда…")}>{t("Тўланди")}</SubmitButton>
                      </form>
                      <form action={cancelPayout}>
                        <input type="hidden" name="id" value={p.id} />
                        <SubmitButton className="btn-link" pendingLabel={t("Кутилмоқда…")}>{t("Бекор қилиш")}</SubmitButton>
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

function BankDetails({ user, t }: { user: User; t: (s: string) => string }) {
  if (!user.bankAccount) {
    return (
      <>
        <br />
        <span className="badge REJECTED">{t("Банк реквизитлари киритилмаган")}</span>
      </>
    );
  }
  return (
    <>
      <br />
      <span className="muted">
        {[
          user.bankName,
          user.bankAccount,
          user.bankMfo ? `${t("МФО")} ${user.bankMfo}` : null,
          user.taxId ? `${t("СТИР ёки ЖШШИР")} ${user.taxId}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </>
  );
}
