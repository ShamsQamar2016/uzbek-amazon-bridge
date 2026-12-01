// Интерфейс тиллари: ўзбек (кирилл), ўзбек (лотин), рус.
// Асосий матнлар ўзбек кириллида ёзилади ва калит вазифасини ҳам бажаради.
// Лотинча вариант автоматик транслитерация қилинади, русча — ru.ts луғатидан.

import { cyrlToLatn } from "./translit";
import { RU } from "./i18n-ru";

export const LANGS = ["cyrl", "latn", "ru"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "cyrl";
export const LANG_COOKIE = "uab_lang";

export const LANG_NAMES: Record<Lang, string> = { cyrl: "Ўзб", latn: "Oʻzb", ru: "Рус" };
export const HTML_LANG: Record<Lang, string> = { cyrl: "uz-Cyrl", latn: "uz-Latn", ru: "ru" };
export const NUMBER_LOCALE = "ru-RU"; // 1 234 567 кўринишида

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && (LANGS as readonly string[]).includes(v);
}

export type T = (text: string) => string;

export function translator(lang: Lang): T {
  if (lang === "latn") return cyrlToLatn;
  if (lang === "ru") return (text) => RU[text] ?? text;
  return (text) => text;
}

/** Рақамни сўм кўринишида: «180 000 сўм» */
export function formatUzs(n: number, t: T) {
  return `${n.toLocaleString(NUMBER_LOCALE)} ${t("сўм")}`;
}

const DATE_LOCALE: Record<Lang, string> = { cyrl: "uz-Cyrl-UZ", latn: "uz-Latn-UZ", ru: "ru-RU" };
// Сервер Тошкент вақтида кўрсатсин (Render серверлари UTC'да)
const TZ = "Asia/Tashkent";

export function formatDate(d: Date, lang: Lang) {
  return d.toLocaleDateString(DATE_LOCALE[lang], { timeZone: TZ });
}

export function formatDateTime(d: Date, lang: Lang) {
  return d.toLocaleString(DATE_LOCALE[lang], { timeZone: TZ, dateStyle: "short", timeStyle: "short" });
}
