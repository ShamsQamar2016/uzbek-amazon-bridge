import Link from "next/link";

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>Ўзбек товарларингизни Amazon'да сотинг — инглиз тили ва мураккаб ҳужжатларсиз</h1>
        <p className="muted">
          Сиз товарни ўзбек тилида жойлайсиз. Биз уни инглизчага ўгирамиз, Amazon талабларига мослаймиз,
          АҚШ омборига етказамиз ва сотувдан тушган пулни сизга тўлаймиз.
        </p>
        <div className="actions" style={{ marginTop: 20 }}>
          <Link href="/register" className="btn">Бошлаш</Link>
          <Link href="/calculator" className="btn secondary">Қанча фойда оламан?</Link>
        </div>
      </section>

      <h2>Қандай ишлайди</h2>
      <ol className="steps">
        <li><strong>Рўйхатдан ўтинг</strong> — телефон рақам ва корхона номи етарли.</li>
        <li><strong>Товарни жойланг</strong> — ўзбек тилида ном, тавсиф, сурат, нарх (сўмда).</li>
        <li><strong>Биз тайёрлаймиз</strong> — AI ёрдамида инглизча листинг, нарх ҳисоби, Amazon талабларини текшириш.</li>
        <li><strong>Юборасиз</strong> — товарни Тошкентдаги омборимизга топширасиз, биз АҚШга (Amazon FBA) жўнатамиз.</li>
        <li><strong>Пул оласиз</strong> — ҳар бир сотилган дона учун тўлов сўмда ҳисобингизга.</li>
      </ol>

      <div className="grid" style={{ marginTop: 28 }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Amazon ҳисоби шарт эмас</h3>
          <p className="muted">Товар платформанинг сотувчи ҳисобидан жойланади. Сиз хорижий карта ёки компания очмайсиз.</p>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Шаффоф нарх</h3>
          <p className="muted">Amazon комиссияси, етказиб бериш ва бизнинг улушимиз олдиндан кўрсатилади.</p>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Ҳолатни кузатинг</h3>
          <p className="muted">Ҳар бир товар қайси босқичда эканини шахсий кабинетда кўрасиз.</p>
        </div>
      </div>
    </>
  );
}
