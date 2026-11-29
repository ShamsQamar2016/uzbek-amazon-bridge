// Ўзбек кирилл ёзувидан лотин ёзувига (1995 йилги расмий алифбо) ўгириш.
// Ҳарфма-ҳарф қоидалар + «е» ва «ц» учун контекст қоидалари.

const MAP: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", ғ: "gʻ", д: "d", ё: "yo", ж: "j", з: "z", и: "i",
  й: "y", к: "k", қ: "q", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s",
  т: "t", у: "u", ў: "oʻ", ф: "f", х: "x", ҳ: "h", ч: "ch", ш: "sh", ъ: "ʼ", ь: "",
  э: "e", ю: "yu", я: "ya", ы: "i", щ: "sh",
};
const VOWELS = new Set("аеёиоуўэюяaeiou".split(""));
const isLetter = (c: string | undefined) => !!c && /\p{L}/u.test(c);
const isUpper = (c: string | undefined) => !!c && c !== c.toLowerCase() && c === c.toUpperCase();

export function cyrlToLatn(text: string): string {
  let out = "";
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const lower = ch.toLowerCase();
    const prev = chars[i - 1]?.toLowerCase();
    let lat: string;
    if (lower === "е") {
      // сўз бошида ёки унли / ъ / ь дан кейин — "ye"
      lat = !isLetter(prev) || VOWELS.has(prev!) || prev === "ъ" || prev === "ь" ? "ye" : "e";
    } else if (lower === "ц") {
      // сўз бошида ва ундошдан кейин "s", унлидан кейин "ts"
      lat = prev && VOWELS.has(prev) ? "ts" : "s";
    } else if (lower in MAP) {
      lat = MAP[lower];
    } else {
      out += ch;
      continue;
    }
    if (ch !== lower && lat) {
      // Катта ҳарф: кейинги ҳарф ҳам катта бўлса (АҚШ) — ҳаммаси катта, акс ҳолда биринчиси
      const nextUpper = isUpper(chars[i + 1]) || (isUpper(chars[i - 1]) && !isLetter(chars[i + 1]));
      lat = nextUpper ? lat.toUpperCase() : lat[0].toUpperCase() + lat.slice(1);
    }
    out += lat;
  }
  return out;
}
