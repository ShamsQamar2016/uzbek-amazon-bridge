import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

const COOKIE = "uab_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 кун

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET камида 16 белгидан иборат бўлиши керак");
  if (s === "change-me-to-a-long-random-string") throw new Error(".env.example'даги намунавий SESSION_SECRET'ни алмаштиринг");
  return s;
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

// Cookie: userId.sessionVersion.exp.signature — парол алмашганда sessionVersion ошади
// ва эски cookie'лар яроқсиз бўлади.
// HTTPS'да secure. Production'да PUBLIC_BASE_URL берилмаган бўлса ҳам secure (хавфсиз томонга);
// фақат манзил аниқ http:// бўлса (IP орқали синов) secure'сиз.
function cookieSecure(): boolean {
  const base = process.env.PUBLIC_BASE_URL ?? "";
  if (base.startsWith("https://")) return true;
  if (base.startsWith("http://")) return false;
  return process.env.NODE_ENV === "production";
}

export async function createSession(userId: string, sessionVersion: number) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const payload = `${userId}.${sessionVersion}.${exp}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

async function readSession(): Promise<{ userId: string; version: number } | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 4) return null;
  const [userId, version, exp, sig] = parts;
  const expected = Buffer.from(sign(`${userId}.${version}.${exp}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  return { userId, version: Number(version) };
}

export async function currentUser() {
  const session = await readSession();
  if (!session) return null;
  const user = await db.user.findUnique({ where: { id: session.userId } });
  if (!user || user.sessionVersion !== session.version) return null;
  return user;
}

/** Паролни тиклаш кодлари учун HMAC калити. */
export function resetSecret(): string {
  return secret();
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/dashboard");
  return user;
}
