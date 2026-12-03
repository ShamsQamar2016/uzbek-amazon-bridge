import { requireAdmin } from "@/lib/auth";
import { getLang } from "@/lib/i18n-server";
import { formatDateTime, formatUzs, translator } from "@/lib/i18n";
import { getUsdUzsRateInfo } from "@/lib/fx";
import { importCbuRate, saveDuties, saveUsdRate } from "@/lib/actions";
import { getDutySettings } from "@/lib/duties-server";
import { CATEGORIES } from "@/lib/status";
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
  const [info, duties] = await Promise.all([getUsdUzsRateInfo(), getDutySettings()]);
  const sourceLabel =
    info.source === "cbu" ? t("Марказий банк") : info.source === "manual" ? t("қўлда киритилган") : t("сервер созламаси");

  return (
    <>
      <h1>{t("Созламалар")}</h1>
      {ok && <div className="alert ok">{ok === "duties" ? t("Бож ставкалари сақланди") : t("Курс сақланди")}</div>}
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

      <h2>{t("АҚШ бож ставкалари")}</h2>
      <form action={saveDuties} className="card stack">
        <p className="muted" style={{ margin: 0 }}>
          {t("Бож божхона қийматидан (ишлаб чиқарувчига тўланадиган нархдан) ҳисобланади ва нарх калькуляторига, тавсия нархга ҳамда ишлаб чиқарувчи улушига қўшилади. Якуний HTS код ва ставкани бож брокери тасдиқлайди.")}
        </p>
        <div style={{ maxWidth: 320 }}>
          <label htmlFor="additionalPct">{t("Ўзбекистонга қўшимча бож (Section 301), %")}</label>
          <input id="additionalPct" name="additionalPct" inputMode="decimal" defaultValue={duties.additionalPct} />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("Категория")}</th>
                <th>HTS</th>
                <th>{t("Асосий бож, %")}</th>
                <th>{t("$ / кг")}</th>
                <th>{t("Текширилган")}</th>
              </tr>
            </thead>
            <tbody>
              {CATEGORIES.map((c, i) => {
                const r = duties.rules[c];
                return (
                  <tr key={c}>
                    <td>{t(c)}</td>
                    <td>
                      <input name={`hts_${i}`} defaultValue={r?.hts ?? ""} aria-label={`HTS: ${t(c)}`} style={{ minWidth: 110 }} />
                    </td>
                    <td>
                      <input name={`rate_${i}`} inputMode="decimal" defaultValue={r?.ratePct ?? 0} aria-label={`${t("Асосий бож, %")}: ${t(c)}`} style={{ width: 90 }} />
                    </td>
                    <td>
                      <input name={`perKg_${i}`} inputMode="decimal" defaultValue={r?.perKgUsd ?? 0} aria-label={`${t("$ / кг")}: ${t(c)}`} style={{ width: 90 }} />
                    </td>
                    <td>
                      <input type="checkbox" name={`verified_${i}`} value="1" defaultChecked={r?.verified} aria-label={`${t("Текширилган")}: ${t(c)}`} style={{ width: "auto" }} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <SubmitButton pendingLabel={t("Сақланмоқда…")}>{t("Бож ставкаларини сақлаш")}</SubmitButton>
      </form>
    </>
  );
}
