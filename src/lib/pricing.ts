// Amazon'да сотиш нархини ва ишлаб чиқарувчига тушадиган пулни ҳисоблаш.
// Барча қийматлар тахминий: аниқ FBA тўловлари товар ўлчами ва категориясига боғлиқ.

export interface PricingInput {
  costUzs: number; // бир дона таннарх, сўм
  weightKg: number; // бир дона оғирлиги
  usdUzsRate: number; // 1 USD = ? сўм
  shippingUsdPerKg?: number; // Тошкент -> АҚШ омбори (FBA) гача юк ташиш
  fbaFeeUsd?: number; // Amazon FBA (сақлаш + етказиш) тўлови, бир донага
  referralRate?: number; // Amazon комиссияси (кўпчилик категорияларда 15%)
  platformRate?: number; // бизнинг платформа комиссияси
  producerMarkupRate?: number; // ишлаб чиқарувчининг таннархдан устама фойдаси
  dutyRate?: number; // АҚШ божи (асосий + қўшимча), божхона қийматидан улуш, масалан 0.112
  dutyPerKgUsd?: number; // оғирликка қараб бож (масалан қуруқ ўрик: 1 кг учун $0.018)
}

export interface PricingResult {
  costUsd: number;
  shippingUsd: number;
  fbaFeeUsd: number;
  dutyUsd: number; // АҚШ божи, бир донага
  recommendedPriceUsd: number; // .99 билан тугайдиган тавсия нарх
  amazonReferralUsd: number;
  platformFeeUsd: number;
  producerPayoutUsd: number; // ишлаб чиқарувчига тўланадиган сумма (бир дона)
  producerPayoutUzs: number;
  producerProfitUzs: number; // тўлов минус таннарх
}

export const DEFAULTS = {
  shippingUsdPerKg: 8,
  fbaFeeUsd: 4.5,
  referralRate: 0.15,
  platformRate: 0.1,
  producerMarkupRate: 0.3,
} as const;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Бир дона учун бож: қийматдан фоиз + оғирликдан. */
export function dutyForUnit(customsValueUsd: number, weightKg: number, dutyRate = 0, dutyPerKgUsd = 0): number {
  return Math.max(0, customsValueUsd * dutyRate + weightKg * dutyPerKgUsd);
}

export function calculatePricing(input: PricingInput): PricingResult {
  const shippingUsdPerKg = input.shippingUsdPerKg ?? DEFAULTS.shippingUsdPerKg;
  const fbaFeeUsd = input.fbaFeeUsd ?? DEFAULTS.fbaFeeUsd;
  const referralRate = input.referralRate ?? DEFAULTS.referralRate;
  const platformRate = input.platformRate ?? DEFAULTS.platformRate;
  const markup = input.producerMarkupRate ?? DEFAULTS.producerMarkupRate;

  if (input.usdUzsRate <= 0) throw new Error("usdUzsRate must be positive");
  const feeShare = referralRate + platformRate;
  if (feeShare >= 1) throw new Error("referralRate + platformRate must be < 1");

  const costUsd = input.costUzs / input.usdUzsRate;
  const shippingUsd = input.weightKg * shippingUsdPerKg;
  const wantedPayout = costUsd * (1 + markup);
  // Божхона қиймати — ишлаб чиқарувчидан олинадиган нарх (тахминан wantedPayout)
  const dutyUsd = dutyForUnit(wantedPayout, input.weightKg, input.dutyRate, input.dutyPerKgUsd);

  // price * (1 - feeShare) - shipping - fba - duty = wantedPayout
  const raw = (wantedPayout + shippingUsd + fbaFeeUsd + dutyUsd) / (1 - feeShare);
  const recommendedPriceUsd = Math.max(0.99, Math.ceil(raw) - 0.01);

  const amazonReferralUsd = recommendedPriceUsd * referralRate;
  const platformFeeUsd = recommendedPriceUsd * platformRate;
  const producerPayoutUsd =
    recommendedPriceUsd - amazonReferralUsd - platformFeeUsd - shippingUsd - fbaFeeUsd - dutyUsd;

  return {
    costUsd: round2(costUsd),
    shippingUsd: round2(shippingUsd),
    fbaFeeUsd: round2(fbaFeeUsd),
    dutyUsd: round2(dutyUsd),
    recommendedPriceUsd: round2(recommendedPriceUsd),
    amazonReferralUsd: round2(amazonReferralUsd),
    platformFeeUsd: round2(platformFeeUsd),
    producerPayoutUsd: round2(producerPayoutUsd),
    producerPayoutUzs: Math.round(producerPayoutUsd * input.usdUzsRate),
    producerProfitUzs: Math.round(producerPayoutUsd * input.usdUzsRate - input.costUzs),
  };
}

export interface SaleInput {
  itemPriceUsd: number; // буюртма қатори учун жами сумма
  quantity: number;
  weightKg: number; // бир дона оғирлиги
  shippingUsdPerKg?: number;
  fbaFeeUsd?: number;
  referralRate?: number;
  platformRate?: number;
  dutyPerUnitUsd?: number; // calculatePricing().dutyUsd
}

/** Сотилган товар учун ишлаб чиқарувчига тегишли сумма (USD). Манфий бўлса 0. */
export function payoutForSale(s: SaleInput): number {
  const shipping = s.weightKg * (s.shippingUsdPerKg ?? DEFAULTS.shippingUsdPerKg) * s.quantity;
  const fba = (s.fbaFeeUsd ?? DEFAULTS.fbaFeeUsd) * s.quantity;
  const duty = (s.dutyPerUnitUsd ?? 0) * s.quantity;
  const fees = s.itemPriceUsd * ((s.referralRate ?? DEFAULTS.referralRate) + (s.platformRate ?? DEFAULTS.platformRate));
  return Math.max(0, round2(s.itemPriceUsd - fees - shipping - fba - duty));
}

/** Amazon буюртма ҳолатларидан қайсилари учун ишлаб чиқарувчига пул ҳисобланади. */
export const EARNING_ORDER_STATUSES = ["Shipped"];
