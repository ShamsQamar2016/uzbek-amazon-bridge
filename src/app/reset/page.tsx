import Link from "next/link";
import { redirect } from "next/navigation";
import { requestPasswordReset, resetPassword } from "@/lib/actions";
import { getT } from "@/lib/i18n-server";
import { ErrorBox } from "../ErrorBox";
import { NewPasswordFields } from "../PasswordField";
import { SubmitButton } from "../SubmitButton";

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ phone?: string; error?: string }>;
}) {
  const { phone, error } = await searchParams;
  if (!phone || !/^\+998\d{9}$/.test(phone)) redirect("/forgot");
  const t = await getT();

  return (
    <div className="narrow">
      <h1>{t("Янги парол")}</h1>
      <p className="muted">
        {t("Агар бу рақам рўйхатдан ўтган бўлса, унга SMS орқали 6 хонали код юборилди. Код 10 дақиқа амал қилади.")}{" "}
        <strong>{phone}</strong>
      </p>
      <ErrorBox error={error} />
      <form action={resetPassword} className="card stack">
        <input type="hidden" name="phone" value={phone} />
        <div>
          <label htmlFor="code">{t("SMS код")}</label>
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            placeholder="000000"
            required
            className="code-input"
          />
        </div>
        <NewPasswordFields
          labels={{ show: t("Паролни кўрсатиш"), hide: t("Паролни яшириш") }}
          passwordLabel={t("Янги парол")}
          confirmLabel={t("Паролни такрорланг")}
          minHint={t("камида 8 белги")}
          mismatchText={t("Пароллар бир хил эмас")}
        />
        <SubmitButton pendingLabel={t("Сақланмоқда…")}>{t("Паролни сақлаш")}</SubmitButton>
      </form>
      <form action={requestPasswordReset} className="actions" style={{ marginTop: 12, alignItems: "center" }}>
        <input type="hidden" name="phone" value={phone} />
        <span className="muted">{t("Код келмадими?")}</span>
        <SubmitButton className="btn-link" pendingLabel={t("Юборилмоқда…")}>{t("Қайта юбориш")}</SubmitButton>
      </form>
      <p className="muted">
        <Link href="/forgot">{t("Бошқа рақам киритиш")}</Link>
      </p>
    </div>
  );
}
