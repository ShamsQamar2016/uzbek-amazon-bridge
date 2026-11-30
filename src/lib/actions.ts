"use server";

import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "./db";
import { createSession, destroySession, requireAdmin, requireUser, resetSecret } from "./auth";
import { RESET, generateCode, hashCode, resetSmsText, verifyCode } from "./reset-code";
import { sendSms, smsConfigured } from "./sms";
import { aiConfigured, draftListing } from "./ai";
import { putListing } from "./amazon/spapi";
import { calculatePricing } from "./pricing";
import { parseJsonArray } from "./status";
import { IMAGE_TYPES, uploadDir } from "./uploads";
import { syncOrders, unpaidEarningItemsWhere } from "./sales";
import { isLang, LANG_COOKIE } from "./i18n";
import { cookies } from "next/headers";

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

export async function login(form: FormData) {
  const phone = normalizePhone(str(form, "phone"));
  const user = await db.user.findUnique({ where: { phone } });
  if (!user || !(await bcrypt.compare(str(form, "password"), user.passwordHash))) {
    fail("/login", "Телефон ёки парол нотўғри");
  }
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

async function saveImages(files: File[]): Promise<string[]> {
  const dir = uploadDir();
  await mkdir(dir, { recursive: true });
  const urls: string[] = [];
  for (const file of files.slice(0, 9)) {
    if (!file.size) continue;
    const ext = IMAGE_TYPES[file.type];
    if (!ext) continue;
    if (file.size > 10 * 1024 * 1024) continue;
    const name = `${Date.now()}-${randomBytes(6).toString("hex")}${ext}`;
    await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
    urls.push(`/uploads/${name}`);
  }
  return urls;
}

export async function createProduct(form: FormData) {
  const user = await requireUser();
  const back = "/dashboard/products/new";
  const nameUz = str(form, "nameUz");
  const descriptionUz = str(form, "descriptionUz");
  const costUzs = num(form, "costUzs");
  const quantity = num(form, "quantity");
  const weightKg = num(form, "weightKg");
  if (!nameUz || !descriptionUz) fail(back, "Товар номи ва тавсифини киритинг");
  if (!costUzs || costUzs <= 0) fail(back, "Таннархни сўмда киритинг");
  if (!quantity || quantity <= 0) fail(back, "Миқдорни киритинг");
  if (!weightKg || weightKg <= 0) fail(back, "Оғирликни киритинг");
  const gtin = str(form, "gtin").replace(/\D/g, "");
  if (gtin && ![12, 13].includes(gtin.length)) fail(back, "Штрих-код 12 (UPC) ёки 13 (EAN) рақамдан иборат бўлиши керак");

  const images = await saveImages(form.getAll("images").filter((f): f is File => f instanceof File));
  if (images.length === 0) fail(back, "Камида битта сурат юкланг (JPG, PNG ёки WEBP)");

  const product = await db.product.create({
    data: {
      ownerId: user.id,
      nameUz,
      descriptionUz,
      category: str(form, "category") || "Бошқа",
      brand: str(form, "brand") || null,
      materials: str(form, "materials") || null,
      costUzs: Math.round(costUzs!),
      quantity: Math.round(quantity!),
      weightKg: weightKg!,
      lengthCm: num(form, "lengthCm"),
      widthCm: num(form, "widthCm"),
      heightCm: num(form, "heightCm"),
      gtin: gtin || null,
      images: JSON.stringify(images),
    },
  });
  redirect(`/dashboard/products/${product.id}`);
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
  const rate = Number(process.env.USD_UZS_RATE || 12700);
  const pricing = calculatePricing({ costUzs: p.costUzs, weightKg: p.weightKg, usdUzsRate: rate });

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

  const base = process.env.PUBLIC_BASE_URL?.replace(/\/$/, "");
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
  const rate = Number(process.env.USD_UZS_RATE || 12700);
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
