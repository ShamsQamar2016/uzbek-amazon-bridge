"use client";

import { useEffect } from "react";
import { DEFAULT_LANG, LANG_COOKIE, isLang, translator } from "@/lib/i18n";

function currentLang() {
  if (typeof document === "undefined") return DEFAULT_LANG;
  const m = document.cookie.match(new RegExp(`(?:^|; )${LANG_COOKIE}=([^;]*)`));
  return m && isLang(m[1]) ? m[1] : DEFAULT_LANG;
}

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const t = translator(currentLang());
  return (
    <div className="narrow">
      <h1>{t("Хатолик юз берди")}</h1>
      <p className="muted">{t("Кутилмаган хато. Саҳифани қайта юклаб кўринг.")}</p>
      {error.digest && <p className="muted">ID: {error.digest}</p>}
      <button className="btn" type="button" onClick={reset}>
        {t("Қайта уриниш")}
      </button>
    </div>
  );
}
