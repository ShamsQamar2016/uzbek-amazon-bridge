import { Calculator } from "./Calculator";

export default function CalculatorPage() {
  const rate = Number(process.env.USD_UZS_RATE || 12700);
  return (
    <>
      <h1>Нарх калькулятори</h1>
      <p className="muted">
        Товарингиз Amazon'да қанчага сотилишини ва сизга қанча тушишини ҳисоблайди. Ҳисоб тахминий:
        аниқ FBA тўлови товар ўлчами ва категориясига боғлиқ, якуний нархни мутахассисимиз тасдиқлайди.
      </p>
      <Calculator defaultRate={rate} />
    </>
  );
}
