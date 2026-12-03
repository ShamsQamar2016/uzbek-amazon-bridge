import { getLang } from "@/lib/i18n-server";
import { translator } from "@/lib/i18n";
import { Calculator } from "./Calculator";
import { getUsdUzsRate } from "@/lib/fx";
import { getDutySettings } from "@/lib/duties-server";
import { dutyParams, dutyRule } from "@/lib/duties";
import { CATEGORIES } from "@/lib/status";

export default async function CalculatorPage() {
  const [rate, duties] = await Promise.all([getUsdUzsRate(), getDutySettings()]);
  const categories = CATEGORIES.map((c) => ({
    name: c,
    hts: dutyRule(duties, c).hts,
    ...dutyParams(duties, c),
  }));
  const lang = await getLang();
  const t = translator(lang);
  return (
    <>
      <h1>{t("Нарх калькулятори")}</h1>
      <p className="muted">
        {t(
          "Товарингиз Amazon'да қанчага сотилишини ва сизга қанча тушишини ҳисоблайди. Ҳисоб тахминий: аниқ FBA тўлови товар ўлчами ва категориясига боғлиқ, якуний нархни мутахассисимиз тасдиқлайди.",
        )}
      </p>
      <Calculator defaultRate={rate} lang={lang} categories={categories} />
    </>
  );
}
