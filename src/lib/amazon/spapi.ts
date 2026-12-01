import "server-only";

// Amazon Selling Partner API (SP-API) мижози.
// Агрегатор моделида платформанинг ўзи битта Amazon сотувчи ҳисобига эга бўлади,
// ва ишлаб чиқарувчилар товарларини шу ҳисобдан жойлайди.
//
// Ҳужжатлар:
//  - LWA токен: https://developer-docs.amazon.com/sp-api/docs/connecting-to-the-selling-partner-api
//  - Listings Items API 2021-08-01: https://developer-docs.amazon.com/sp-api/docs/listings-items-api-v2021-08-01-reference
//
// Созламалар бўлмаса MOCK режимда ишлайди: Amazon'га ҳеч нарса юборилмайди.

export interface SpApiConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  sellerId: string;
  marketplaceId: string;
  endpoint: string;
}

export function spApiConfig(): SpApiConfig | null {
  const e = process.env;
  if (!e.SPAPI_CLIENT_ID || !e.SPAPI_CLIENT_SECRET || !e.SPAPI_REFRESH_TOKEN || !e.SPAPI_SELLER_ID) {
    return null;
  }
  return {
    clientId: e.SPAPI_CLIENT_ID,
    clientSecret: e.SPAPI_CLIENT_SECRET,
    refreshToken: e.SPAPI_REFRESH_TOKEN,
    sellerId: e.SPAPI_SELLER_ID,
    marketplaceId: e.SPAPI_MARKETPLACE_ID || "ATVPDKIKX0DER", // amazon.com
    endpoint: (e.SPAPI_ENDPOINT || "https://sellingpartnerapi-na.amazon.com").replace(/\/$/, ""),
  };
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function accessToken(cfg: SpApiConfig): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const res = await fetch("https://api.amazon.com/auth/o2/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: cfg.refreshToken,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
    }),
  });
  if (!res.ok) throw new Error(`LWA token error ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return json.access_token;
}

/** SP-API'га GET сўров (JSON). Хато бўлса Error ташлайди. */
export async function spApiGet<T>(cfg: SpApiConfig, path: string, query: Record<string, string>): Promise<T> {
  const url = new URL(cfg.endpoint + path);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { "x-amz-access-token": await accessToken(cfg) } });
    if (res.status === 429 && attempt < 4) {
      await sleep(2000 * 2 ** attempt); // rate limit: кутиб қайта уриниш
      continue;
    }
    if (!res.ok) throw new Error(`SP-API ${path}: HTTP ${res.status} ${await res.text()}`);
    return (await res.json()) as T;
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface ListingInput {
  sku: string;
  productType: string;
  title: string;
  bullets: string[];
  description: string;
  keywords?: string | null;
  brand?: string | null;
  priceUsd: number;
  quantity: number;
  gtin?: string | null;
  weightKg?: number | null;
  imageUrls?: string[]; // Amazon'га очиқ (public) HTTPS манзиллар керак
  countryOfOrigin?: string;
}

/** Listings Items API учун `attributes` объектини қуради. */
export function buildAttributes(l: ListingInput, marketplaceId: string) {
  const m = { marketplace_id: marketplaceId };
  const text = (value: string) => [{ value, language_tag: "en_US", ...m }];

  const attributes: Record<string, unknown> = {
    item_name: text(l.title),
    brand: text(l.brand || "Generic"),
    bullet_point: l.bullets.map((b) => ({ value: b, language_tag: "en_US", ...m })),
    product_description: text(l.description),
    country_of_origin: [{ value: l.countryOfOrigin || "UZ", ...m }],
    condition_type: [{ value: "new_new", ...m }],
    purchasable_offer: [
      { currency: "USD", our_price: [{ schedule: [{ value_with_tax: l.priceUsd }] }], ...m },
    ],
    fulfillment_availability: [{ fulfillment_channel_code: "DEFAULT", quantity: l.quantity }],
  };
  if (l.keywords) attributes.generic_keyword = text(l.keywords);
  if (l.weightKg) attributes.item_weight = [{ value: l.weightKg, unit: "kilograms", ...m }];
  if (l.gtin) {
    const type = l.gtin.length === 12 ? "upc" : "ean";
    attributes.externally_assigned_product_identifier = [{ type, value: l.gtin, ...m }];
  } else {
    // Штрих-коди йўқ товарлар учун Amazon'дан GTIN exemption олиш керак (Brand Registry орқали).
    attributes.supplier_declared_has_product_identifier_exemption = [{ value: true, ...m }];
  }
  const [main, ...others] = l.imageUrls ?? [];
  if (main) attributes.main_product_image_locator = [{ media_location: main, ...m }];
  others.slice(0, 8).forEach((url, i) => {
    attributes[`other_product_image_locator_${i + 1}`] = [{ media_location: url, ...m }];
  });
  return attributes;
}

export interface SpApiResult {
  mock: boolean;
  status: string; // ACCEPTED | INVALID | VALID (preview) | ERROR
  issues: { code?: string; message: string; severity?: string }[];
  raw: unknown;
}

/**
 * Листингни Amazon'га юборади (PUT /listings/2021-08-01/items/{sellerId}/{sku}).
 * `preview: true` бўлса, VALIDATION_PREVIEW режимида фақат текширади, сақламайди.
 */
export async function putListing(l: ListingInput, opts: { preview?: boolean } = {}): Promise<SpApiResult> {
  const cfg = spApiConfig();
  const body = {
    productType: l.productType,
    requirements: "LISTING",
    attributes: buildAttributes(l, cfg?.marketplaceId ?? "ATVPDKIKX0DER"),
  };

  if (!cfg) {
    return {
      mock: true,
      status: opts.preview ? "VALID" : "ACCEPTED",
      issues: [{ message: "MOCK режим: SP-API созламалари йўқ, Amazon'га ҳеч нарса юборилмади." }],
      raw: body,
    };
  }

  const url = new URL(
    `${cfg.endpoint}/listings/2021-08-01/items/${encodeURIComponent(cfg.sellerId)}/${encodeURIComponent(l.sku)}`,
  );
  url.searchParams.set("marketplaceIds", cfg.marketplaceId);
  url.searchParams.set("issueLocale", "en_US");
  if (opts.preview) url.searchParams.set("mode", "VALIDATION_PREVIEW");

  try {
    const res = await fetch(url, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        "x-amz-access-token": await accessToken(cfg),
      },
      body: JSON.stringify(body),
    });
    const raw = (await res.json().catch(() => ({}))) as {
      status?: string;
      issues?: SpApiResult["issues"];
      errors?: SpApiResult["issues"];
    };
    if (!res.ok) {
      return { mock: false, status: "ERROR", issues: raw.errors ?? [{ message: `HTTP ${res.status}` }], raw };
    }
    return { mock: false, status: raw.status ?? "UNKNOWN", issues: raw.issues ?? [], raw };
  } catch (err) {
    return { mock: false, status: "ERROR", issues: [{ message: String(err) }], raw: null };
  }
}
