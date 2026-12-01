import { requireAdmin } from "@/lib/auth";
import { getLang } from "@/lib/i18n-server";
import { formatDateTime, formatUzs, translator } from "@/lib/i18n";
import { getUsdUzsRateInfo } from "@/lib/fx";
import { importCbuRate, saveUsdRate } from "@/lib/actions";
import { ErrorBox } from "../../ErrorBox";
import { SubmitButton } from "../../SubmitButton";

export default async function AdminSettings({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  await requireAdmin();
  const lang = await getLang();
  const t = translator(lang);
  const { error, ok } = await searchParams;
  const info = await getUsdUzsRateInfo();
  const sourceLabel =
    info.source === "cbu" ? t("Марказий банк") : info.source === "manual" ? t("қўлда киритилган") : t("сервер созламаси");

  return (
    <>
      <h1>{t("Созламалар")}</h1>
      {ok && <div className="alert ok">{t("Курс сақланди")}</div>}
      <ErrorBox error={error} />

      <h2>{t("USD/UZS курси")}</h2>
      <div className="card stack">
        <p style={{ margin: 0 }}>
          {t("Ҳозирги курс")}: <strong>1 USD = {formatUzs(info.rate, t)}</strong>
          <br />
          <span className="muted">
            {sourceLabel}
            {info.updatedAt ? ` · ${formatDateTime(info.updatedAt, lang)}` : ""}
          </span>
        </p>
        <p className="muted" style={{ margin: 0 }}>
          {t("Курс нарх ҳисоби ва тўловларда ишлатилади. Марказий банк курси ҳар 12 соатда автоматик янгиланади, лекин қўлда киритилган курсга тегилмайди.")}
        </p>
        <form action={importCbuRate}>
          <SubmitButton className="btn secondary" pendingLabel={t("Юкланмоқда…")}>
            {t("Марказий банк курсини юклаш")}
          </SubmitButton>
        </form>
        <form action={saveUsdRate} className="actions" style={{ alignItems: "flex-end" }}>
          <div>
            <label htmlFor="rate">{t("1 USD неча сўм")}</label>
            <input id="rate" name="rate" inputMode="decimal" defaultValue={info.rate} style={{ maxWidth: 200 }} required />
          </div>
          <SubmitButton pendingLabel={t("Сақланмоқда…")}>{t("Қўлда сақлаш")}</SubmitButton>
        </form>
      </div>
    </>
  );
}
