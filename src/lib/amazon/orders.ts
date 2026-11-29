import "server-only";
import { type SpApiConfig, sleep, spApiGet } from "./spapi";

// Orders API v0: https://developer-docs.amazon.com/sp-api/docs/orders-api-v0-reference

interface Money {
  CurrencyCode?: string;
  Amount?: string;
}

export interface AmazonOrder {
  AmazonOrderId: string;
  PurchaseDate: string;
  LastUpdateDate: string;
  OrderStatus: string;
  OrderTotal?: Money;
}

export interface AmazonOrderItem {
  OrderItemId: string;
  SellerSKU?: string;
  QuantityOrdered: number;
  ItemPrice?: Money;
}

/** Берилган вақтдан кейин ўзгарган буюртмалар (саҳифалаб). */
export async function fetchOrdersUpdatedSince(cfg: SpApiConfig, since: Date): Promise<AmazonOrder[]> {
  const orders: AmazonOrder[] = [];
  let nextToken: string | undefined;
  do {
    const query: Record<string, string> = nextToken
      ? { MarketplaceIds: cfg.marketplaceId, NextToken: nextToken }
      : { MarketplaceIds: cfg.marketplaceId, LastUpdatedAfter: since.toISOString() };
    const res = await spApiGet<{ payload: { Orders: AmazonOrder[]; NextToken?: string } }>(
      cfg,
      "/orders/v0/orders",
      query,
    );
    orders.push(...res.payload.Orders);
    nextToken = res.payload.NextToken;
    if (nextToken) await sleep(1000);
  } while (nextToken);
  return orders;
}

export async function fetchOrderItems(cfg: SpApiConfig, amazonOrderId: string): Promise<AmazonOrderItem[]> {
  const items: AmazonOrderItem[] = [];
  let nextToken: string | undefined;
  do {
    const res = await spApiGet<{ payload: { OrderItems: AmazonOrderItem[]; NextToken?: string } }>(
      cfg,
      `/orders/v0/orders/${encodeURIComponent(amazonOrderId)}/orderItems`,
      nextToken ? { NextToken: nextToken } : {},
    );
    items.push(...res.payload.OrderItems);
    nextToken = res.payload.NextToken;
  } while (nextToken);
  return items;
}
