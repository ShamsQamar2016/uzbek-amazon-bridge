import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { formatUzs } from "@/lib/i18n";
import { STATUS_LABELS } from "@/lib/status";
import { spApiConfig } from "@/lib/amazon/spapi";
import { aiConfigured } from "@/lib/ai";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const t = await getT();
  const { status } = await searchParams;
  const [products, counts] = await Promise.all([
    db.product.findMany({
      where: status ? { status } : undefined,
      include: { owner: true },
      orderBy: { createdAt: "desc" },
    }),
    db.product.groupBy({ by: ["status"], _count: true }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;

  return (
    <>
      <h1>{t("Товарлар")}</h1>
      {!spApiConfig() && (
        <div className="alert warn">
          {t("Amazon SP-API созланмаган — MOCK режим. Листинглар Amazon'га юборилмайди.")}
        </div>
      )}
      {!aiConfigured() && <div className="alert warn">{t("ANTHROPIC_API_KEY йўқ — AI таржима ўчирилган.")}</div>}

      <div className="actions" style={{ marginBottom: 16 }}>
        <Link href="/admin" className={`btn ${status ? "secondary" : ""}`}>{t("Ҳаммаси")}</Link>
        {Object.keys(STATUS_LABELS).map((s) => (
          <Link key={s} href={`/admin?status=${s}`} className={`btn ${status === s ? "" : "secondary"}`}>
            {t(STATUS_LABELS[s])} ({countOf(s)})
          </Link>
        ))}
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Товар")}</th>
              <th>{t("Ишлаб чиқарувчи")}</th>
              <th>{t("Таннарх")}</th>
              <th>{t("Нарх")}</th>
              <th>{t("Ҳолат")}</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link href={`/admin/products/${p.id}`}>{p.nameUz}</Link>
                  <br />
                  <span className="muted">{t(p.category)}</span>
                </td>
                <td>
                  {p.owner.company}
                  <br />
                  <span className="muted">{p.owner.phone}</span>
                </td>
                <td>{formatUzs(p.costUzs, t)}</td>
                <td>{p.priceUsd ? `$${p.priceUsd.toFixed(2)}` : "—"}</td>
                <td>
                  <span className={`badge ${p.status}`}>{t(STATUS_LABELS[p.status] ?? p.status)}</span>
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">{t("Товарлар йўқ")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
