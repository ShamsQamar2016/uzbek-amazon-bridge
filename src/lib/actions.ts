"use server";

import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "./db";
import { createSession, destroySession, requireAdmin, requireUser, resetSecret } from "./auth";
import { RESET, generateCode, hashCode, resetSmsText, verifyCode } from "./reset-code";
import { sendSms, smsConfigured } from "./sms";
import { aiConfigured, draftListing } from "./ai";
import { putListing, spApiConfig } from "./amazon/spapi";
import { calculatePricing } from "./pricing";
import { CATEGORIES, parseJsonArray } from "./status";
import { SHIPMENT_FLOW, normalizeFnsku } from "./shipments";
import { SAFE_NAME, uploadDir } from "./uploads";
import { detectImageType } from "./image-check";
import { loginByIp, loginByPhone } from "./rate-limit";
import { syncOrders, unpaidEarningItemsWhere } from "./sales";
import { isLang, LANG_COOKIE } from "./i18n";
import { cookies, headers } from "next/headers";
import { getUsdUzsRate, fetchCbuUsdRate, setUsdUzsRate } from "./fx";
import { getDutySettings, saveDutySettings } from "./duties-server";
import { dutyParams, type DutySettings } from "./duties";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => {
  const v = str(f, k).replace(/\s/g, "").replace(",", ".");
  return v === "" ? null : Number(v);
};
const fail = (to: string, msg: string): never =>
  redirect(`${to}${to.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);

function normalizePhone(p: string) {
  const digits = p.replace(/\D/g, "");
  return digits.length === 9 ? `+998${digits}` : `+${digits}`;
}

// ---------- Авторизация ----------

export async function register(form: FormData) {
  const phone = normalizePhone(str(form, "phone"));
  const name = str(form, "name");
  const company = str(form, "company");
  const password = str(form, "password");
  if (!/^\+998\d{9}$/.test(phone)) fail("/register", "Телефон рақам нотўғри (+998 XX XXX XX XX)");
  if (!name || !company) fail("/register", "Исм ва корхона номини киритинг");
  if (password.length < 8) fail("/register", "Парол камида 8 белгидан иборат бўлсин");
  if (password !== str(form, "passwordConfirm")) fail("/register", "Пароллар бир хил эмас");
  if (await db.user.findUnique({ where: { phone } })) fail("/register", "Бу рақам аллақачон рўйхатдан ўтган");

  const adminPhone = process.env.ADMIN_PHONE ? normalizePhone(process.env.ADMIN_PHONE) : null;
  const user = await db.user.create({
    data: {
      phone,
      name,
      company,
      city: str(form, "city") || null,
      passwordHash: await bcrypt.hash(password, 10),
      role: phone === adminPhone ? "ADMIN" : "PRODUCER",
    },
  });
  await createSession(user.id, user.sessionVersion);
  redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
}

// Рақам йўқ бўлганда ҳам bcrypt ишлайди — жавоб вақтидан рақам борлигини билиб бўлмасин
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

export async function login(form: FormData) {
  const phone = normalizePhone(str(form, "phone"));
  const ip = await clientIp();
  if (loginByPhone.blocked(phone) || loginByIp.blocked(ip)) {
    fail("/login", "Жуда кўп нотўғри уриниш. 15 дақиқадан кейин қайта уриниб кўринг");
  }
  const user = await db.user.findUnique({ where: { phone } });
  const ok = await bcrypt.compare(str(form, "password"), user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    loginByPhone.fail(phone);
    loginByIp.fail(ip);
    fail("/login", "Телефон ёки парол нотўғри");
  }
  loginByPhone.reset(phone);
  await createSession(user!.id, user!.sessionVersion);
  redirect(user!.role === "ADMIN" ? "/admin" : "/dashboard");
}

// ---------- Паролни тиклаш (SMS код) ----------

export async function requestPasswordReset(form: FormData) {
  const phone = normalizePhone(str(form, "phone"));
  if (!/^\+998\d{9}$/.test(phone)) fail("/forgot", "Телефон рақам нотўғри (+998 XX XXX XX XX)");
  const next = `/reset?phone=${encodeURIComponent(phone)}`;

  const user = await db.user.findUnique({ where: { phone } });
  // Рақам рўйхатдан ўтмаган бўлса ҳам бир хил саҳифага ўтамиз — бегоналар рақамлар базасини текшира олмасин
  if (!user) redirect(next);

  const hourAgo = new Date(Date.now() - 3600_000);
  const recent = await db.passwordReset.findMany({
    where: { userId: user!.id, createdAt: { gte: hourAgo } },
    orderBy: { createdAt: "desc" },
  });
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < RESET.resendCooldownSeconds * 1000) {
    fail(next, "Код яқинда юборилди. Бир дақиқадан кейин қайта уриниб кўринг");
  }
  if (recent.length >= RESET.maxPerHour) fail(next, "Кодлар сони чегарасига етилди. Бир соатдан кейин уриниб кўринг");

  const code = generateCode();
  const reset = await db.passwordReset.create({
    data: {
      userId: user!.id,
      codeHash: hashCode(code, resetSecret()),
      expiresAt: new Date(Date.now() + RESET.codeTtlMinutes * 60_000),
      mockCode: smsConfigured() ? null : code,
    },
  });
  if (!smsConfigured() && user!.role === "ADMIN") {
    // Синов режимида админ ўз кодини кўрадиган бошқа жой йўқ — сервер журналига ёзамиз (Render → Logs)
    console.log(`[sms:mock] admin password reset code for ${phone}: ${code}`);
  }
  try {
    await sendSms(phone, resetSmsText(code));
  } catch (err) {
    console.error("[sms] send failed:", err);
    await db.passwordReset.delete({ where: { id: reset.id } });
    fail("/forgot", "SMS юборилмади. Кейинроқ уриниб кўринг");
  }
  redirect(next);
}

export async function resetPassword(form: FormData) {
  const phone = normalizePhone(str(form, "phone"));
  const back = `/reset?phone=${encodeURIComponent(phone)}`;
  const code = str(form, "code").replace(/\D/g, "");
  const password = str(form, "password");
  if (password.length < 8) fail(back, "Парол камида 8 белгидан иборат бўлсин");
  if (password !== str(form, "passwordConfirm")) fail(back, "Пароллар бир хил эмас");

  const user = await db.user.findUnique({ where: { phone } });
  const reset = user
    ? await db.passwordReset.findFirst({
        where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
      })
    : null;
  if (!user || !reset) fail(back, "Код нотўғри ёки муддати ўтган. Янги код сўранг");
  if (reset!.attempts >= RESET.maxAttempts) fail(back, "Уринишлар сони тугади. Янги код сўранг");

  if (!verifyCode(code, reset!.codeHash, resetSecret())) {
    await db.passwordReset.update({ where: { id: reset!.id }, data: { attempts: { increment: 1 } } });
    fail(back, "Код нотўғри");
  }

  const [updated] = await db.$transaction([
    db.user.update({
      where: { id: user!.id },
      data: { passwordHash: await bcrypt.hash(password, 10), sessionVersion: { increment: 1 } },
    }),
    db.passwordReset.updateMany({ where: { userId: user!.id, usedAt: null }, data: { usedAt: new Date() } }),
  ]);
  await createSession(updated.id, updated.sessionVersion);
  redirect(updated.role === "ADMIN" ? "/admin" : "/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

// ---------- Ишлаб чиқарувчи ----------

async function saveImages(files: File[], limit = 9): Promise<string[]> {
  const dir = uploadDir();
  await mkdir(dir, { recursive: true });
  const urls: string[] = [];
  for (const file of files.slice(0, Math.max(0, limit))) {
    if (!file.size || file.size > 10 * 1024 * 1024) continue;
    const data = Buffer.from(await file.arrayBuffer());
    const ext = detectImageType(data); // браузер айтган турга эмас, файлнинг ўзига қараймиз
    if (!ext) continue;
    const name = `${Date.now()}-${randomBytes(6).toString("hex")}${ext}`;
    await writeFile(path.join(dir, name), data);
    urls.push(`/uploads/${name}`);
  }
  return urls;
}

/** Ишлаб чиқарувчи таҳрирлай оладиган ҳолатлар (кўриб чиқиш бошлангач — йўқ). */
const EDITABLE_STATUSES = ["DRAFT", "SUBMITTED", "REJECTED"];

/** Формадаги товар майдонлари. submit=false (қоралама) бўлса фақат ном мажбурий. */
function readProductFields(form: FormData, back: string, submit: boolean) {
  const nameUz = str(form, "nameUz");
  const descriptionUz = str(form, "descriptionUz");
  const costUzs = num(form, "costUzs");
  const quantity = num(form, "quantity");
  const weightKg = num(form, "weightKg");
  if (!nameUz) fail(back, "Товар номини киритинг");
  if (submit) {
    if (!descriptionUz) fail(back, "Товар номи ва тавсифини киритинг");
    if (!costUzs || costUzs <= 0) fail(back, "Таннархни сўмда киритинг");
    if (!quantity || quantity <= 0) fail(back, "Миқдорни киритинг");
    if (!weightKg || weightKg <= 0) fail(back, "Оғирликни киритинг");
  }
  for (const v of [costUzs, quantity, weightKg, num(form, "lengthCm"), num(form, "widthCm"), num(form, "heightCm")]) {
    if (v != null && !(Number.isFinite(v) && v >= 0)) fail(back, "Рақамлар нотўғри киритилган");
  }
  const gtin = str(form, "gtin").replace(/\D/g, "");
  if (gtin && ![12, 13].includes(gtin.length)) fail(back, "Штрих-код 12 (UPC) ёки 13 (EAN) рақамдан иборат бўлиши керак");

  const expiryRaw = str(form, "expiryDate");
  let expiryDate: Date | null = null;
  if (expiryRaw) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryRaw)) fail(back, "Яроқлилик муддати нотўғри");
    expiryDate = new Date(`${expiryRaw}T12:00:00.000Z`); // кун чегарасида силжимаслиги учун
    if (Number.isNaN(expiryDate.getTime())) fail(back, "Яроқлилик муддати нотўғри");
  }
  const country = str(form, "countryOfOrigin").toUpperCase() || "UZ";
  if (!/^[A-Z]{2}$/.test(country)) fail(back, "Келиб чиқиш мамлакати 2 ҳарфли код бўлсин (масалан UZ)");

  return {
    nameUz,
    descriptionUz,
    category: str(form, "category") || "Бошқа",
    brand: str(form, "brand") || null,
    materials: str(form, "materials") || null,
    costUzs: Math.round(costUzs ?? 0),
    quantity: Math.round(quantity ?? 0),
    weightKg: weightKg ?? 0,
    lengthCm: num(form, "lengthCm"),
    widthCm: num(form, "widthCm"),
    heightCm: num(form, "heightCm"),
    gtin: gtin || null,
    lotNumber: str(form, "lotNumber") || null,
    expiryDate,
    countryOfOrigin: country,
    allergens: str(form, "allergens") || null,
    containsSulfites: form.get("containsSulfites") === "1",
  };
}

async function removeUploads(urls: string[]) {
  for (const u of urls) {
    const name = u.replace(/^\/uploads\//, "");
    if (SAFE_NAME.test(name)) await unlink(path.join(uploadDir(), name)).catch(() => {});
  }
}

async function saveProduct(form: FormData, submit: boolean) {
  const user = await requireUser();
  const id = str(form, "id") || null;
  const back = id ? `/dashboard/products/${id}/edit` : "/dashboard/products/new";

  const existing = id ? await db.product.findUnique({ where: { id } }) : null;
  if (id && (!existing || existing.ownerId !== user.id)) fail("/dashboard", "Товар топилмади");
  if (existing && !EDITABLE_STATUSES.includes(existing.status)) fail(back, "Бу босқичда товарни таҳрирлаб бўлмайди");

  const fields = readProductFields(form, back, submit);

  const current = parseJsonArray(existing?.images);
  const removed = new Set(form.getAll("removeImage").map(String));
  const kept = current.filter((u) => !removed.has(u));
  const added = await saveImages(
    form.getAll("images").filter((f): f is File => f instanceof File),
    9 - kept.length,
  );
  const images = [...kept, ...added];
  if (submit && images.length === 0) {
    await removeUploads(added);
    fail(back, "Камида битта сурат юкланг (JPG, PNG ёки WEBP)");
  }

  const data = { ...fields, images: JSON.stringify(images), status: submit ? "SUBMITTED" : "DRAFT" };
  const product = existing
    ? await db.product.update({ where: { id: existing.id }, data })
    : await db.product.create({ data: { ...data, ownerId: user.id } });
  await removeUploads(current.filter((u) => removed.has(u)));
  revalidatePath("/dashboard");
  redirect(`/dashboard/products/${product.id}`);
}

export async function submitProduct(form: FormData) {
  await saveProduct(form, true);
}

export async function saveProductDraft(form: FormData) {
  await saveProduct(form, false);
}

// ---------- Профил ----------

export async function updateProfile(form: FormData) {
  const user = await requireUser();
  const back = "/dashboard/profile";
  const name = str(form, "name");
  const company = str(form, "company");
  if (!name || !company) fail(back, "Исм ва корхона номини киритинг");
  const digits = (k: string) => str(form, k).replace(/\s/g, "");
  const bankAccount = digits("bankAccount");
  const bankMfo = digits("bankMfo");
  const taxId = digits("taxId");
  const fdaRegistration = digits("fdaRegistration");
  if (bankAccount && !/^\d{20}$/.test(bankAccount)) fail(back, "Ҳисоб рақами 20 та рақамдан иборат бўлиши керак");
  if (bankMfo && !/^\d{5}$/.test(bankMfo)) fail(back, "МФО 5 та рақамдан иборат бўлиши керак");
  if (taxId && !/^(\d{9}|\d{14})$/.test(taxId)) fail(back, "СТИР 9 та, ЖШШИР 14 та рақамдан иборат бўлиши керак");
  if (fdaRegistration && !/^\d{8,12}$/.test(fdaRegistration)) fail(back, "FDA рўйхат рақами нотўғри");
  await db.user.update({
    where: { id: user.id },
    data: {
      name,
      company,
      city: str(form, "city") || null,
      bankName: str(form, "bankName") || null,
      bankAccount: bankAccount || null,
      bankMfo: bankMfo || null,
      taxId: taxId || null,
      fdaRegistration: fdaRegistration || null,
    },
  });
  revalidatePath(back);
  redirect(`${back}?ok=1`);
}

// ---------- Админ ----------

export async function generateListing(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  const back = `/admin/products/${id}`;
  if (!aiConfigured()) fail(back, "ANTHROPIC_API_KEY созланмаган");
  const p = await db.product.findUniqueOrThrow({ where: { id } });

  let draft;
  try {
    draft = await draftListing(p);
  } catch (err) {
    fail(back, err instanceof Error ? err.message : String(err));
  }
  const rate = await getUsdUzsRate();
  const pricing = calculatePricing({
    costUzs: p.costUzs,
    weightKg: p.weightKg,
    usdUzsRate: rate,
    ...dutyParams(await getDutySettings(), p.category),
  });

  await db.product.update({
    where: { id },
    data: {
      status: p.status === "SUBMITTED" ? "IN_REVIEW" : p.status,
      titleEn: draft!.title,
      bulletsEn: JSON.stringify(draft!.bullets),
      descriptionEn: draft!.description,
      keywordsEn: draft!.keywords,
      productType: p.productType || draft!.productType,
      priceUsd: p.priceUsd ?? pricing.recommendedPriceUsd,
      adminNote: draft!.complianceNotes.length
        ? `Текширинг:\n- ${draft!.complianceNotes.join("\n- ")}`
        : p.adminNote,
    },
  });
  revalidatePath(back);
  redirect(back);
}

export async function saveListing(form: FormData) {
  await persistListing(form);
}
export async function approveListing(form: FormData) {
  await persistListing(form, "APPROVED");
}
export async function rejectListing(form: FormData) {
  await persistListing(form, "REJECTED");
}

async function persistListing(form: FormData, status?: "APPROVED" | "REJECTED") {
  await requireAdmin();
  const id = str(form, "id");
  const back = `/admin/products/${id}`;
  const bullets = str(form, "bulletsEn")
    .split("\n")
    .map((b) => b.trim())
    .filter(Boolean);
  const sku = str(form, "sku") || null;
  if (sku && (await db.product.findFirst({ where: { sku, NOT: { id } } }))) fail(back, "Бу SKU бошқа товарда бор");
  const fnskuRaw = str(form, "fnsku");
  const fnsku = fnskuRaw ? normalizeFnsku(fnskuRaw) : null;
  if (fnskuRaw && !fnsku) fail(back, "FNSKU 10 та лотин ҳарфи ва рақамдан иборат бўлиши керак (масалан X001ABCDEF)");

  await db.product.update({
    where: { id },
    data: {
      titleEn: str(form, "titleEn") || null,
      bulletsEn: JSON.stringify(bullets),
      descriptionEn: str(form, "descriptionEn") || null,
      keywordsEn: str(form, "keywordsEn") || null,
      productType: str(form, "productType") || null,
      priceUsd: num(form, "priceUsd"),
      sku,
      fnsku,
      adminNote: str(form, "adminNote") || null,
      ...(status && { status }),
    },
  });
  revalidatePath(back);
  redirect(back);
}

export async function publishListing(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  const preview = str(form, "mode") === "preview";
  const back = `/admin/products/${id}`;
  const p = await db.product.findUniqueOrThrow({ where: { id } });
  if (!p.titleEn || !p.descriptionEn || !p.productType || !p.priceUsd || !p.sku) {
    fail(back, "Аввал инглизча сарлавҳа, тавсиф, product type, нарх ва SKU'ни сақланг");
  }
  if (!preview && p.status !== "APPROVED" && p.status !== "LISTED") {
    fail(back, "Amazon'га юборишдан олдин товарни тасдиқланг");
  }

  const base = (process.env.PUBLIC_BASE_URL ?? "").replace(/\/$/, "");
  // Amazon суратларни шу манзилдан юклаб олади: ҳақиқий режимда https шарт, акс ҳолда листинг суратсиз кетади
  if (spApiConfig() && !base.startsWith("https://")) {
    fail(back, "PUBLIC_BASE_URL https:// билан бошланиши керак (Amazon суратларни шу манзилдан олади)");
  }
  const result = await putListing(
    {
      sku: p.sku!,
      productType: p.productType!,
      title: p.titleEn!,
      bullets: parseJsonArray(p.bulletsEn),
      description: p.descriptionEn!,
      keywords: p.keywordsEn,
      brand: p.brand,
      priceUsd: p.priceUsd!,
      quantity: p.quantity,
      gtin: p.gtin,
      weightKg: p.weightKg,
      imageUrls: base ? parseJsonArray(p.images).map((u) => `${base}${u}`) : [],
      countryOfOrigin: p.countryOfOrigin,
    },
    { preview },
  );

  const accepted = !preview && result.status === "ACCEPTED";
  await db.product.update({
    where: { id },
    data: {
      amazonStatus: preview ? `PREVIEW:${result.status}` : result.status,
      amazonResponse: JSON.stringify({ mock: result.mock, issues: result.issues }, null, 2),
      ...(accepted && { status: "LISTED", listedAt: new Date() }),
    },
  });
  revalidatePath(back);
  redirect(back);
}

// ---------- Буюртмалар ва тўловлар ----------

export async function syncOrdersAction() {
  await requireAdmin();
  let msg: string;
  try {
    const r = await syncOrders();
    msg = `${r.mock ? "MOCK: " : ""}${r.orders} / ${r.items}`;
    if (r.unmatchedSkus.length) msg += ` | SKU?: ${r.unmatchedSkus.join(", ")}`;
  } catch (err) {
    fail("/admin/orders", err instanceof Error ? err.message : String(err));
  }
  revalidatePath("/admin/orders");
  redirect(`/admin/orders?synced=${encodeURIComponent(msg!)}`);
}

export async function createPayout(form: FormData) {
  await requireAdmin();
  const producerId = str(form, "producerId");
  const rate = await getUsdUzsRate();
  await db.$transaction(async (tx) => {
    const items = await tx.orderItem.findMany({ where: unpaidEarningItemsWhere(producerId) });
    if (items.length === 0) return;
    const amountUsd = Math.round(items.reduce((sum, i) => sum + (i.payoutUsd ?? 0), 0) * 100) / 100;
    await tx.payout.create({
      data: {
        producerId,
        amountUsd,
        usdUzsRate: rate,
        amountUzs: Math.round(amountUsd * rate),
        items: { connect: items.map((i) => ({ id: i.id })) },
      },
    });
  });
  revalidatePath("/admin/payouts");
  redirect("/admin/payouts");
}

export async function markPayoutPaid(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  const reference = str(form, "reference");
  if (!reference) fail("/admin/payouts", "Тўлов топшириқномаси рақамини киритинг");
  await db.payout.update({
    where: { id, status: "PENDING" },
    data: { status: "PAID", reference, paidAt: new Date() },
  });
  revalidatePath("/admin/payouts");
  redirect("/admin/payouts");
}

export async function cancelPayout(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  await db.$transaction([
    db.orderItem.updateMany({ where: { payoutId: id }, data: { payoutId: null } }),
    db.payout.delete({ where: { id, status: "PENDING" } }),
  ]);
  revalidatePath("/admin/payouts");
  redirect("/admin/payouts");
}

// ---------- Тил ----------

export async function setLanguage(form: FormData) {
  const lang = str(form, "lang");
  if (isLang(lang)) {
    (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
  revalidatePath("/", "layout");
}

// ---------- Созламалар: USD/UZS курси ----------

export async function saveUsdRate(form: FormData) {
  await requireAdmin();
  const rate = num(form, "rate");
  if (!rate || rate < 1000 || rate > 100000) fail("/admin/settings", "Курс нотўғри");
  await setUsdUzsRate(rate!, "manual");
  revalidatePath("/", "layout");
  redirect("/admin/settings?ok=1");
}

export async function importCbuRate() {
  await requireAdmin();
  let rate: number;
  try {
    rate = await fetchCbuUsdRate();
  } catch (err) {
    console.error("[fx] CBU:", err);
    fail("/admin/settings", "Марказий банк курсини юклаб бўлмади. Кейинроқ уриниб кўринг ёки қўлда киритинг");
  }
  await setUsdUzsRate(rate!, "cbu");
  revalidatePath("/", "layout");
  redirect("/admin/settings?ok=1");
}

// ---------- Созламалар: АҚШ бож ставкалари ----------

export async function saveDuties(form: FormData) {
  await requireAdmin();
  const back = "/admin/settings";
  const pct = (k: string) => {
    const v = num(form, k) ?? 0;
    if (!Number.isFinite(v) || v < 0 || v > 100) fail(back, "Бож ставкаси 0–100% оралиғида бўлсин");
    return v;
  };
  const settings: DutySettings = { additionalPct: pct("additionalPct"), rules: {} };
  CATEGORIES.forEach((c, i) => {
    const perKg = num(form, `perKg_${i}`) ?? 0;
    if (!Number.isFinite(perKg) || perKg < 0 || perKg > 100) fail(back, "Бож ставкаси 0–100% оралиғида бўлсин");
    settings.rules[c] = {
      hts: str(form, `hts_${i}`).slice(0, 20),
      ratePct: pct(`rate_${i}`),
      perKgUsd: perKg,
      verified: form.get(`verified_${i}`) === "1",
    };
  });
  await saveDutySettings(settings);
  revalidatePath("/", "layout");
  redirect(`${back}?ok=duties`);
}

// ---------- Юклар ----------

const shipmentBack = (id: string) => `/admin/shipments/${id}`;

async function preparingShipment(id: string) {
  const sh = await db.shipment.findUnique({ where: { id } });
  if (!sh) fail("/admin/shipments", "Юк топилмади");
  if (sh!.status !== "PREPARING") fail(shipmentBack(id), "Юк жўнатилган: таркибини ўзгартириб бўлмайди");
  return sh!;
}

export async function createShipment(form: FormData) {
  await requireAdmin();
  const name = str(form, "name");
  if (!name) fail("/admin/shipments", "Юк номини киритинг");
  const sh = await db.shipment.create({
    data: { name, carrier: str(form, "carrier") || null, destination: str(form, "destination") || null },
  });
  redirect(shipmentBack(sh.id));
}

export async function updateShipment(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  const name = str(form, "name");
  if (!name) fail(shipmentBack(id), "Юк номини киритинг");
  await db.shipment.update({
    where: { id },
    data: {
      name,
      carrier: str(form, "carrier") || null,
      trackingNumber: str(form, "trackingNumber") || null,
      destination: str(form, "destination") || null,
      amazonShipmentId: str(form, "amazonShipmentId") || null,
      notes: str(form, "notes") || null,
    },
  });
  revalidatePath(shipmentBack(id));
  redirect(`${shipmentBack(id)}?ok=1`);
}

export async function addShipmentItem(form: FormData) {
  await requireAdmin();
  const id = str(form, "shipmentId");
  await preparingShipment(id);
  const productId = str(form, "productId");
  const quantity = Math.round(num(form, "quantity") ?? 0);
  if (!productId || quantity <= 0) fail(shipmentBack(id), "Товар ва миқдорни танланг");
  const product = await db.product.findUnique({ where: { id: productId } });
  if (!product || !["APPROVED", "LISTED"].includes(product.status)) {
    fail(shipmentBack(id), "Юкка фақат тасдиқланган товар қўшилади");
  }
  await db.shipmentItem.upsert({
    where: { shipmentId_productId: { shipmentId: id, productId } },
    create: { shipmentId: id, productId, quantity },
    update: { quantity: { increment: quantity } },
  });
  revalidatePath(shipmentBack(id));
  redirect(shipmentBack(id));
}

export async function removeShipmentItem(form: FormData) {
  await requireAdmin();
  const id = str(form, "shipmentId");
  await preparingShipment(id);
  await db.shipmentItem.deleteMany({ where: { id: str(form, "itemId"), shipmentId: id } });
  revalidatePath(shipmentBack(id));
  redirect(shipmentBack(id));
}

export async function deleteShipment(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  await preparingShipment(id);
  await db.shipment.delete({ where: { id } });
  revalidatePath("/admin/shipments");
  redirect("/admin/shipments");
}

export async function setShipmentStatus(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  const status = str(form, "status");
  const sh = await db.shipment.findUnique({ where: { id }, include: { items: { include: { product: true } } } });
  if (!sh) fail("/admin/shipments", "Юк топилмади");
  const from = SHIPMENT_FLOW.indexOf(sh!.status as (typeof SHIPMENT_FLOW)[number]);
  const to = SHIPMENT_FLOW.indexOf(status as (typeof SHIPMENT_FLOW)[number]);
  if (to < 0 || Math.abs(to - from) !== 1) fail(shipmentBack(id), "Ҳолатни фақат бир қадам ўзгартириш мумкин");

  if (sh!.status === "PREPARING" && to > from) {
    if (sh!.items.length === 0) fail(shipmentBack(id), "Юк бўш: аввал товар қўшинг");
    const missing = sh!.items.filter((i) => !i.product.fnsku).map((i) => i.product.nameUz);
    // Amazon ёрлиқлари Тошкентда ёпиштирилади: FNSKU'сиз товар жўнатилмайди
    if (missing.length) fail(shipmentBack(id), "FNSKU йўқ товарлар бор (Amazon ёрлиғисиз жўнатиб бўлмайди)");
  }

  const now = new Date();
  await db.shipment.update({
    where: { id },
    data: {
      status,
      // олдинга: босқич санаси қўйилади; орқага: бекор қилинган босқич санаси тозаланади
      ...(status === "IN_TRANSIT" && to > from && { shippedAt: now }),
      ...(status === "AT_PREP_CENTER" && to > from && { arrivedAt: now }),
      ...(status === "RECEIVED" && { receivedAt: now }),
      ...(status === "PREPARING" && { shippedAt: null }),
      ...(status === "IN_TRANSIT" && to < from && { arrivedAt: null }),
      ...(status === "SENT_TO_AMAZON" && to < from && { receivedAt: null }),
    },
  });
  revalidatePath(shipmentBack(id));
  redirect(shipmentBack(id));
}
