import Link from "next/link";
import { requestPasswordReset } from "@/lib/actions";
import { getT } from "@/lib/i18n-server";
import { ErrorBox } from "../ErrorBox";
import { SubmitButton } from "../SubmitButton";

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const t = await getT();
  return (
    <div className="narrow">
      <h1>{t("Паролни тиклаш")}</h1>
      <p className="muted">
        {t("Рўйхатдан ўтган телефон рақамингизни киритинг. Унга 6 хонали код юборамиз.")}
      </p>
      <ErrorBox error={error} />
      <form action={requestPasswordReset} className="card stack">
        <div>
          <label htmlFor="phone">{t("Телефон рақам")}</label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="+998 90 123 45 67" required />
        </div>
        <SubmitButton pendingLabel={t("Юборилмоқда…")}>{t("Код юбориш")}</SubmitButton>
      </form>
      <p className="muted">
        <Link href="/login">← {t("Киришга қайтиш")}</Link>
      </p>
    </div>
  );
}
