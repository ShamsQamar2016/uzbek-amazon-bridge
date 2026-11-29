"use server";

import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "./db";
import { createSession, destroySession, requireAdmin, requireUser } from "./auth";
import { aiConfigured, draftListing } from "./ai";
import { putListing } from "./amazon/spapi";
import { calculatePricing } from "./pricing";
import { parseJsonArray } from "./status";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => {
  const v = str(f, k).replace(/\s/g, "").replace(",", ".");
  return v === "" ? null : Number(v);
};
const fail = (to: string, msg: string): never => redirect(`${to}?error=${encodeURIComponent(msg)}`);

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
  await createSession(user.id);
  redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
}

export async function login(form: FormData) {
  const phone = normalizePhone(str(form, "phone"));
  const user = await db.user.findUnique({ where: { phone } });
  if (!user || !(await bcrypt.compare(str(form, "password"), user.passwordHash))) {
    fail("/login", "Телефон ёки парол нотўғри");
  }
  await createSession(user!.id);
  redirect(user!.role === "ADMIN" ? "/admin" : "/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

// ---------- Ишлаб чиқарувчи ----------

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

async function saveImages(files: File[]): Promise<string[]> {
  const dir = path.join(process.cwd(), "public", "uploads");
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
