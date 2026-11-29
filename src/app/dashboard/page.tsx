import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { formatUzs } from "@/lib/i18n";
import { STATUS_LABELS } from "@/lib/status";

export default async function Dashboard() {
  const user = await requireUser();
  const t = await getT();
  const products = await db.product.findMany({ where: { ownerId: user.id }, orderBy: { createdAt: "desc" } });
  return (
    <>
      <div className="actions" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>{t("Менинг товарларим")}</h1>
          <p className="muted" style={{ margin: 0 }}>{user.company}</p>
        </div>
        <Link href="/dashboard/products/new" className="btn">+ {t("Янги товар")}</Link>
      </div>
      {products.length === 0 ? (
        <div className="card" style={{ marginTop: 20 }}>
          <p>{t("Ҳали товар жойламадингиз. Биринчи товарингизни қўшинг — биз уни Amazon учун тайёрлаймиз.")}</p>
        </div>
      ) : (
        <div className="card table-wrap" style={{ marginTop: 20 }}>
          <table>
            <thead>
              <tr>
                <th>{t("Товар")}</th>
                <th>{t("Миқдор")}</th>
                <th>{t("Таннарх")}</th>
                <th>{t("Ҳолат")}</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td><Link href={`/dashboard/products/${p.id}`}>{p.nameUz}</Link></td>
                  <td>{p.quantity}</td>
                  <td>{formatUzs(p.costUzs, t)}</td>
                  <td><span className={`badge ${p.status}`}>{t(STATUS_LABELS[p.status] ?? p.status)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
