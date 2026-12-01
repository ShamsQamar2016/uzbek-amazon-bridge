// Next.js сервер ишга тушганда бир марта чақирилади.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV === "production" && process.env.CBU_AUTO_RATE !== "0") {
    const { startRateScheduler } = await import("./lib/scheduler");
    startRateScheduler();
  }
  const minutes = Number(process.env.ORDER_SYNC_INTERVAL_MINUTES || 0);
  if (minutes > 0) {
    const { startOrderSyncScheduler } = await import("./lib/scheduler");
    startOrderSyncScheduler(minutes);
  }
}
