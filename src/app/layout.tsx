import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { currentUser } from "@/lib/auth";
import { logout } from "@/lib/actions";

export const metadata: Metadata = {
  title: "UzBridge — Ўзбек товарлари Amazon'да",
  description: "Ўзбекистонда ишлаб чиқарилган товарларни Amazon'га осон чиқариш платформаси",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="uz-Cyrl">
      <body>
        <header className="site">
          <div className="container">
            <Link href="/" className="logo">UzBridge</Link>
            <nav>
              <Link href="/calculator">Нарх калькулятори</Link>
              {user ? (
                <>
                  {user.role === "ADMIN" && <Link href="/admin">Админ</Link>}
                  <Link href="/dashboard">Менинг товарларим</Link>
                  <form action={logout}>
                    <button className="btn-link" type="submit">Чиқиш</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login">Кириш</Link>
                  <Link href="/register" className="btn">Рўйхатдан ўтиш</Link>
                </>
              )}
            </nav>
          </div>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
