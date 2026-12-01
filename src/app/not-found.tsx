import Link from "next/link";
import { getT } from "@/lib/i18n-server";

export default async function NotFound() {
  const t = await getT();
  return (
    <div className="narrow">
      <h1>404</h1>
      <p>{t("Саҳифа топилмади.")}</p>
      <p>
        <Link href="/">{t("Бош саҳифага қайтиш")}</Link>
      </p>
    </div>
  );
}
