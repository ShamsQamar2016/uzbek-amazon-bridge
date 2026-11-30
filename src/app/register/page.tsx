import Link from "next/link";
import { register } from "@/lib/actions";
import { getT } from "@/lib/i18n-server";
import { ErrorBox } from "../ErrorBox";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const t = await getT();
  return (
    <div className="narrow">
      <h1>{t("Рўйхатдан ўтиш")}</h1>
      <ErrorBox error={error} />
      <form action={register} className="card stack">
        <div>
          <label htmlFor="name">{t("Исм-фамилия")}</label>
          <input id="name" name="name" required />
        </div>
        <div>
          <label htmlFor="company">{t("Корхона ёки бренд номи")}</label>
          <input id="company" name="company" required />
        </div>
        <div>
          <label htmlFor="city">{t("Шаҳар / вилоят")}</label>
          <input id="city" name="city" placeholder={t("Масалан: Марғилон")} />
        </div>
        <div>
          <label htmlFor="phone">{t("Телефон рақам")}</label>
          <input id="phone" name="phone" type="tel" placeholder="+998 90 123 45 67" required />
        </div>
        <div>
          <label htmlFor="password">
            {t("Парол")} <span className="hint">({t("камида 8 белги")})</span>
          </label>
          <input id="password" name="password" type="password" minLength={8} required />
        </div>
        <button className="btn" type="submit">{t("Рўйхатдан ўтиш")}</button>
      </form>
      <p className="muted">
        {t("Ҳисобингиз борми?")} <Link href="/login">{t("Кириш")}</Link>
      </p>
    </div>
  );
}
