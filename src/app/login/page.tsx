import Link from "next/link";
import { login } from "@/lib/actions";
import { getT } from "@/lib/i18n-server";
import { ErrorBox } from "../ErrorBox";
import { PasswordField } from "../PasswordField";
import { SubmitButton } from "../SubmitButton";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const t = await getT();
  return (
    <div className="narrow">
      <h1>{t("Кириш")}</h1>
      <ErrorBox error={error} />
      <form action={login} className="card stack">
        <div>
          <label htmlFor="phone">{t("Телефон рақам")}</label>
          <input id="phone" name="phone" type="tel" placeholder="+998 90 123 45 67" required />
        </div>
        <div>
          <label htmlFor="password">{t("Парол")}</label>
          <PasswordField
            id="password"
            name="password"
            autoComplete="current-password"
            labels={{ show: t("Паролни кўрсатиш"), hide: t("Паролни яшириш") }}
          />
        </div>
        <SubmitButton pendingLabel={t("Кутилмоқда…")}>{t("Кириш")}</SubmitButton>
      </form>
      <p>
        <Link href="/forgot">{t("Паролни унутдингизми?")}</Link>
      </p>
      <p className="muted">
        {t("Ҳисобингиз йўқми?")} <Link href="/register">{t("Рўйхатдан ўтинг")}</Link>
      </p>
    </div>
  );
}
