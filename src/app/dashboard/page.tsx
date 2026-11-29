import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { STATUS_LABELS } from "@/lib/status";

export default async function Dashboard() {
  const user = await requireUser();
  const products = await db.product.findMany({ where: { ownerId: user.id }, orderBy: { createdAt: "desc" } });
  return (
    <>
      <div className="actions" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>Менинг товарларим</h1>
          <p className="muted" style={{ margin: 0 }}>{user.company}</p>
        </div>
        <Link href="/dashboard/products/new" className="btn">+ Янги товар</Link>
      </div>
      {products.length === 0 ? (
        <div className="card" style={{ marginTop: 20 }}>
          <p>Ҳали товар жойламадингиз. Биринчи товарингизни қўшинг — биз уни Amazon учун тайёрлаймиз.</p>
        </div>
      ) : (
        <div className="card table-wrap" style={{ marginTop: 20 }}>
          <table>
            <thead>
              <tr><th>Товар</th><th>Миқдор</th><th>Таннарх</th><th>Ҳолат</th></tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td><Link href={`/dashboard/products/${p.id}`}>{p.nameUz}</Link></td>
                  <td>{p.quantity}</td>
                  <td>{p.costUzs.toLocaleString("ru-RU")} сўм</td>
                  <td><span className={`badge ${p.status}`}>{STATUS_LABELS[p.status] ?? p.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
