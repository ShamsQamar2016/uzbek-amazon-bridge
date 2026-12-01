import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { STATUS_LABELS } from "@/lib/status";
import { ErrorBox } from "../../../../ErrorBox";
import { ProductForm } from "../../ProductForm";

const EDITABLE = ["DRAFT", "SUBMITTED", "REJECTED"];

export default async function EditProduct({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const t = await getT();
  const { id } = await params;
  const { error } = await searchParams;
  const p = await db.product.findUnique({ where: { id } });
  if (!p || p.ownerId !== user.id) notFound();

  return (
    <>
      <p>
        <Link href={`/dashboard/products/${p.id}`}>← {p.nameUz}</Link>
      </p>
      <h1>{t("Товарни таҳрирлаш")}</h1>
      <p>
        <span className={`badge ${p.status}`}>{t(STATUS_LABELS[p.status] ?? p.status)}</span>
      </p>
      {p.status === "REJECTED" && p.adminNote && <div className="alert error">{p.adminNote}</div>}
      <ErrorBox error={error} />
      {EDITABLE.includes(p.status) ? (
        <ProductForm t={t} product={p} />
      ) : (
        <div className="alert warn">{t("Бу босқичда товарни таҳрирлаб бўлмайди")}</div>
      )}
    </>
  );
}
