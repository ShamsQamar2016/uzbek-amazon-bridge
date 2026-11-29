import { getLang } from "@/lib/i18n-server";
import { translator } from "@/lib/i18n";
import { Calculator } from "./Calculator";

export default async function CalculatorPage() {
  const rate = Number(process.env.USD_UZS_RATE || 12700);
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
