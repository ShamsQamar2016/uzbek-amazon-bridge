import { getLang } from "@/lib/i18n-server";
import { translator } from "@/lib/i18n";
import { Calculator } from "./Calculator";
import { getUsdUzsRate } from "@/lib/fx";

export default async function CalculatorPage() {
  const rate = await getUsdUzsRate();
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
      <Calculator defaultRate={rate} lang={lang} />
    </>
  );
}
