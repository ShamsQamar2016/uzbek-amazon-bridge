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

/** Курсни Марказий банкдан ҳар 12 соатда янгилайди (админ қўлда киритган бўлса тегмайди). */
export function startRateScheduler() {
  const tick = async () => {
    try {
      const { getUsdUzsRateInfo, fetchCbuUsdRate, setUsdUzsRate } = await import("./fx");
      const info = await getUsdUzsRateInfo();
      if (info.source === "manual") return;
      const rate = await fetchCbuUsdRate();
      await setUsdUzsRate(rate, "cbu");
      console.log(`[fx] CBU USD rate: ${rate}`);
    } catch (err) {
      console.error("[fx] auto update failed:", err);
    }
  };
  setTimeout(tick, 60_000);
  setInterval(tick, 12 * 3600_000).unref();
}
