import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { currentUser } from "@/lib/auth";
import { logout, setLanguage } from "@/lib/actions";
import { getLang } from "@/lib/i18n-server";
import { HTML_LANG, LANGS, LANG_NAMES, translator } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = translator(await getLang());
  const title = `UzBridge — ${t("Ўзбек товарлари Amazon'да")}`;
  const description = t("Ўзбекистонда ишлаб чиқарилган товарларни Amazon'га осон чиқариш платформаси");
  const base = process.env.PUBLIC_BASE_URL;
  return {
    metadataBase: base ? new URL(base) : undefined,
    title,
    description,
    openGraph: { title, description, siteName: "UzBridge", type: "website" },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, lang] = await Promise.all([currentUser(), getLang()]);
  const t = translator(lang);
  return (
    <html lang={HTML_LANG[lang]}>
      <body>
        <header className="site">
          <div className="container">
            <Link href="/" className="logo">UzBridge</Link>
            <nav>
              <Link href="/calculator">{t("Нарх калькулятори")}</Link>
              {user ? (
                <>
                  {user.role === "ADMIN" && <Link href="/admin">{t("Админ")}</Link>}
                  <Link href="/dashboard">{t("Менинг товарларим")}</Link>
                  <Link href="/dashboard/sales">{t("Сотувлар")}</Link>
                  <Link href="/dashboard/profile">{t("Профил")}</Link>
                  <form action={logout}>
                    <button className="btn-link" type="submit">{t("Чиқиш")}</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login">{t("Кириш")}</Link>
                  <Link href="/register" className="btn">{t("Рўйхатдан ўтиш")}</Link>
                </>
              )}
              <form action={setLanguage} className="lang-switch" aria-label={t("Тил")}>
                {LANGS.map((l) => (
                  <button
                    key={l}
                    type="submit"
                    name="lang"
                    value={l}
                    aria-pressed={l === lang}
                    className={l === lang ? "active" : ""}
                  >
                    {LANG_NAMES[l]}
                  </button>
                ))}
              </form>
            </nav>
          </div>
        </header>
        <main className="container">{children}</main>
        <footer className="site">
          <div className="container">
            <span className="muted">© {new Date().getFullYear()} UzBridge</span>
            <nav>
              <Link href="/calculator">{t("Нарх калькулятори")}</Link>
              <Link href="/privacy">{t("Махфийлик сиёсати")}</Link>
              <Link href="/terms">{t("Фойдаланиш шартлари")}</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
