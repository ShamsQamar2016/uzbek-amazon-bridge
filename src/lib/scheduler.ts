import { syncOrders } from "./sales";
import { spApiConfig } from "./amazon/spapi";

// Илова ичида буюртмаларни мунтазам синхронлаш. Алоҳида cron хизмати керак эмас:
// VPS (docker compose) ва Render'да бир хил ишлайди.

let running = false;

export function startOrderSyncScheduler(minutes: number) {
  const tick = async () => {
    if (running || !spApiConfig()) return; // MOCK режимда автоматик синов буюртмалари яратилмайди
    running = true;
    try {
      const r = await syncOrders();
      console.log(`[order-sync] orders=${r.orders} items=${r.items} unmatched=${r.unmatchedSkus.length}`);
    } catch (err) {
      console.error("[order-sync] failed:", err);
    } finally {
      running = false;
    }
  };
  setTimeout(tick, 30_000); // ишга тушгандан 30 сония кейин биринчи марта
  setInterval(tick, minutes * 60_000).unref();
  console.log(`[order-sync] every ${minutes} min`);
}
