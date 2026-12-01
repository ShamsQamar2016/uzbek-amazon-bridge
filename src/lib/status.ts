export const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Қоралама",
  SUBMITTED: "Юборилди",
  IN_REVIEW: "Кўриб чиқилмоқда",
  APPROVED: "Тасдиқланди",
  LISTED: "Amazon'да сотувда",
  REJECTED: "Рад этилди",
};

export const CATEGORIES = [
  "Тўқимачилик ва кийим",
  "Уй-рўзғор ва ошхона",
  "Сопол ва кулолчилик",
  "Гилам ва сўзана",
  "Қуруқ мевалар ва ёнғоқ",
  "Зираворлар ва чой",
  "Косметика ва совун",
  "Заргарлик ва безаклар",
  "Ёғоч буюмлар",
  "Бошқа",
];

/** Озиқ-овқат категориялари: FDA майдонлари автоматик очилади. */
export const FOOD_CATEGORIES = ["Қуруқ мевалар ва ёнғоқ", "Зираворлар ва чой"];

export function parseJsonArray(s: string | null | undefined): string[] {
  if (!s) return [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
