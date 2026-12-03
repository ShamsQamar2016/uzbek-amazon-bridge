import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const t = await getT();
  return (
    <>
      <nav className="subnav" aria-label={t("Админ панели")}>
        <Link href="/admin">{t("Товарлар")}</Link>
        <Link href="/admin/orders">{t("Буюртмалар")}</Link>
        <Link href="/admin/shipments">{t("Юклар")}</Link>
        <Link href="/admin/payouts">{t("Тўловлар")}</Link>
        <Link href="/admin/sms">SMS</Link>
        <Link href="/admin/settings">{t("Созламалар")}</Link>
      </nav>
      {children}
    </>
  );
}
