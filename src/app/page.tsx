import Link from "next/link";
import { getT } from "@/lib/i18n-server";

export default async function Home() {
  const t = await getT();
  return (
    <>
      <section className="hero">
        <h1>{t("Ўзбек товарларингизни Amazon'да сотинг — инглиз тили ва мураккаб ҳужжатларсиз")}</h1>
        <p className="muted">
          {t(
            "Сиз товарни ўзбек тилида жойлайсиз. Биз уни инглизчага ўгирамиз, Amazon талабларига мослаймиз, АҚШ омборига етказамиз ва сотувдан тушган пулни сизга тўлаймиз.",
          )}
        </p>
        <div className="actions" style={{ marginTop: 20 }}>
          <Link href="/register" className="btn">{t("Бошлаш")}</Link>
          <Link href="/calculator" className="btn secondary">{t("Қанча фойда оламан?")}</Link>
        </div>
      </section>

      <h2>{t("Қандай ишлайди")}</h2>
      <ol className="steps">
        <li><strong>{t("Рўйхатдан ўтинг")}</strong> — {t("телефон рақам ва корхона номи етарли.")}</li>
        <li><strong>{t("Товарни жойланг")}</strong> — {t("ўзбек тилида ном, тавсиф, сурат, нарх (сўмда).")}</li>
        <li><strong>{t("Биз тайёрлаймиз")}</strong> — {t("AI ёрдамида инглизча листинг, нарх ҳисоби, Amazon талабларини текшириш.")}</li>
        <li><strong>{t("Юборасиз")}</strong> — {t("товарни Тошкентдаги омборимизга топширасиз, биз АҚШга (Amazon FBA) жўнатамиз.")}</li>
        <li><strong>{t("Пул оласиз")}</strong> — {t("ҳар бир сотилган дона учун тўлов сўмда ҳисобингизга.")}</li>
      </ol>

      <div className="grid" style={{ marginTop: 28 }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>{t("Amazon ҳисоби шарт эмас")}</h3>
          <p className="muted">{t("Товар платформанинг сотувчи ҳисобидан жойланади. Сиз хорижий карта ёки компания очмайсиз.")}</p>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>{t("Шаффоф нарх")}</h3>
          <p className="muted">{t("Amazon комиссияси, етказиб бериш ва бизнинг улушимиз олдиндан кўрсатилади.")}</p>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>{t("Ҳолатни кузатинг")}</h3>
          <p className="muted">{t("Ҳар бир товар қайси босқичда эканини шахсий кабинетда кўрасиз.")}</p>
        </div>
      </div>
    </>
  );
}
