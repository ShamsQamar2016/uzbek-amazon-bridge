import "server-only";
import { db } from "./db";
import { spApiConfig, sleep } from "./amazon/spapi";
import { fetchOrderItems, fetchOrdersUpdatedSince } from "./amazon/orders";
import { EARNING_ORDER_STATUSES, payoutForSale } from "./pricing";
import { getDutySettings, productDutyUsd } from "./duties-server";
import { getUsdUzsRate } from "./fx";

const SYNC_KEY = "orders.lastUpdatedAfter";

export interface SyncResult {
  mock: boolean;
  orders: number;
  items: number;
  unmatchedSkus: string[];
}

/**
 * Amazon'дан буюртмаларни олиб базага ёзади. Ҳар бир қаторни SKU орқали товарга боғлайди
 * ва ишлаб чиқарувчи улушини ҳисоблайди. Тўловга киритилган қаторлар қайта ҳисобланмайди.
 */
export async function syncOrders(): Promise<SyncResult> {
  const cfg = spApiConfig();
  if (!cfg) return createMockOrder();

  const state = await db.syncState.findUnique({ where: { key: SYNC_KEY } });
  // Биринчи марта: охирги 30 кун
  const since = state ? new Date(state.value) : new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const startedAt = new Date(Date.now() - 2 * 60 * 1000); // Amazon LastUpdatedAfter ҳозирдан 2 дақиқа олдин бўлиши керак

  const orders = await fetchOrdersUpdatedSince(cfg, since);
  const [rate, duties] = await Promise.all([getUsdUzsRate(), getDutySettings()]);
  const unmatched = new Set<string>();
  let itemCount = 0;

  for (const o of orders) {
    const order = await db.order.upsert({
      where: { amazonOrderId: o.AmazonOrderId },
      create: {
        amazonOrderId: o.AmazonOrderId,
        purchaseDate: new Date(o.PurchaseDate),
        status: o.OrderStatus,
        totalUsd: o.OrderTotal?.Amount ? Number(o.OrderTotal.Amount) : null,
      },
      update: {
        status: o.OrderStatus,
        totalUsd: o.OrderTotal?.Amount ? Number(o.OrderTotal.Amount) : null,
      },
    });

    // Pending буюртмаларда нарх ҳали йўқ — кейинги синхронлашда оламиз
    if (o.OrderStatus === "Pending") continue;

    const items = await fetchOrderItems(cfg, o.AmazonOrderId);
    await sleep(500); // getOrderItems rate limit
    for (const it of items) {
      const sku = it.SellerSKU ?? "";
      const product = sku ? await db.product.findUnique({ where: { sku } }) : null;
      if (!product) unmatched.add(sku || it.OrderItemId);
      const price = Number(it.ItemPrice?.Amount ?? 0);
      const payoutUsd = product
        ? payoutForSale({
            itemPriceUsd: price,
            quantity: it.QuantityOrdered,
            weightKg: product.weightKg,
            dutyPerUnitUsd: productDutyUsd(product, rate, duties),
          })
        : null;

      const existing = await db.orderItem.findUnique({ where: { amazonItemId: it.OrderItemId } });
      if (existing?.payoutId) continue; // тўланган қаторни ўзгартирмаймиз
      await db.orderItem.upsert({
        where: { amazonItemId: it.OrderItemId },
        create: {
          orderId: order.id,
          amazonItemId: it.OrderItemId,
          sku,
          productId: product?.id,
          quantity: it.QuantityOrdered,
          itemPriceUsd: price,
          payoutUsd,
        },
        update: { productId: product?.id, quantity: it.QuantityOrdered, itemPriceUsd: price, payoutUsd },
      });
      itemCount++;
    }
  }

  await db.syncState.upsert({
    where: { key: SYNC_KEY },
    create: { key: SYNC_KEY, value: startedAt.toISOString() },
    update: { value: startedAt.toISOString() },
  });
  return { mock: false, orders: orders.length, items: itemCount, unmatchedSkus: [...unmatched] };
}

/** SP-API йўқ пайтда: сотувдаги тасодифий товар учун синов буюртмаси (MOCK- белгиси билан). */
async function createMockOrder(): Promise<SyncResult> {
  const listed = await db.product.findMany({ where: { status: "LISTED", priceUsd: { not: null } } });
  if (listed.length === 0) return { mock: true, orders: 0, items: 0, unmatchedSkus: [] };
  const p = listed[Math.floor(Math.random() * listed.length)];
  const qty = 1 + Math.floor(Math.random() * 3);
  const price = Math.round(p.priceUsd! * qty * 100) / 100;
  const id = `MOCK-${Date.now()}`;
  await db.order.create({
    data: {
      amazonOrderId: id,
      purchaseDate: new Date(),
      status: "Shipped",
      totalUsd: price,
      mock: true,
      items: {
        create: {
          amazonItemId: `${id}-1`,
          sku: p.sku ?? "",
          productId: p.id,
          quantity: qty,
          itemPriceUsd: price,
          payoutUsd: payoutForSale({
            itemPriceUsd: price,
            quantity: qty,
            weightKg: p.weightKg,
            dutyPerUnitUsd: productDutyUsd(p, await getUsdUzsRate(), await getDutySettings()),
          }),
        },
      },
    },
  });
  return { mock: true, orders: 1, items: 1, unmatchedSkus: [] };
}

/** Ҳали тўланмаган, тўловга тайёр сотувлар (Shipped ҳолатда). */
export function unpaidEarningItemsWhere(producerId?: string) {
  return {
    payoutId: null,
    payoutUsd: { gt: 0 },
    order: { status: { in: EARNING_ORDER_STATUSES } },
    ...(producerId ? { product: { ownerId: producerId } } : { productId: { not: null } }),
  };
}
