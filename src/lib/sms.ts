import "server-only";

// SMS юбориш. ESKIZ_EMAIL ва ESKIZ_PASSWORD берилса — Eskiz.uz орқали,
// акс ҳолда синов режими: SMS юборилмайди (код админ панелида кўринади).
//
// Eskiz API: https://notify.eskiz.uz/api
//   POST /auth/login           (email, password) -> { data: { token } }, токен 30 кун амал қилади
//   POST /message/sms/send     (mobile_phone, message, from) Bearer токен билан
// Муҳим: Eskiz фақат кабинетда тасдиқланган шаблон матнларини юборади.

const BASE = "https://notify.eskiz.uz/api";

export function smsConfigured(): boolean {
  return Boolean(process.env.ESKIZ_EMAIL && process.env.ESKIZ_PASSWORD);
}

let token: { value: string; expiresAt: number } | null = null;

async function eskizToken(force = false): Promise<string> {
  if (!force && token && token.expiresAt > Date.now()) return token.value;
  const body = new FormData();
  body.set("email", process.env.ESKIZ_EMAIL!);
  body.set("password", process.env.ESKIZ_PASSWORD!);
  const res = await fetch(`${BASE}/auth/login`, { method: "POST", body });
  const json = (await res.json().catch(() => ({}))) as { data?: { token?: string }; message?: string };
  if (!res.ok || !json.data?.token) throw new Error(`Eskiz login: HTTP ${res.status} ${json.message ?? ""}`);
  token = { value: json.data.token, expiresAt: Date.now() + 25 * 24 * 3600 * 1000 };
  return token.value;
}

/** phone: +998XXXXXXXXX */
export async function sendSms(phone: string, text: string): Promise<void> {
  if (!smsConfigured()) {
    console.log(`[sms:mock] ${phone}: ${text.replace(/\d{6}/, "******")}`);
    return;
  }
  const send = async (t: string) => {
    const body = new FormData();
    body.set("mobile_phone", phone.replace(/\D/g, ""));
    body.set("message", text);
    body.set("from", process.env.ESKIZ_FROM || "4546");
    return fetch(`${BASE}/message/sms/send`, { method: "POST", headers: { authorization: `Bearer ${t}` }, body });
  };
  let res = await send(await eskizToken());
  if (res.status === 401) res = await send(await eskizToken(true)); // токен муддати ўтган бўлса
  if (!res.ok) throw new Error(`Eskiz send: HTTP ${res.status} ${await res.text()}`);
}
