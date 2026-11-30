import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

// Паролни тиклаш коди: 6 рақам, базада фақат HMAC сақланади.

export const RESET = {
  codeTtlMinutes: 10, // код амал қилиш муддати
  maxAttempts: 5, // битта кодга нотўғри уринишлар
  resendCooldownSeconds: 60, // қайта юбориш оралиғи
  maxPerHour: 5, // бир рақамга соатига кодлар
} as const;

export function generateCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashCode(code: string, secret: string): string {
  return createHmac("sha256", secret).update(`pwreset:${code}`).digest("hex");
}

export function verifyCode(code: string, hash: string, secret: string): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  const a = Buffer.from(hashCode(code, secret), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** SMS матни. Eskiz'да шу матн шаблон сифатида тасдиқланган бўлиши керак ({code} ўрнига рақам). */
export function resetSmsText(code: string): string {
  return `UzBridge: parolni tiklash kodi ${code}. Kod 10 daqiqa amal qiladi. Uni hech kimga bermang.`;
}
