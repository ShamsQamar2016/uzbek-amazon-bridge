// Next.js сервер ишга тушганда бир марта чақирилади.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const minutes = Number(process.env.ORDER_SYNC_INTERVAL_MINUTES || 0);
  if (minutes > 0) {
    const { startOrderSyncScheduler } = await import("./lib/scheduler");
    startOrderSyncScheduler(minutes);
  }
}
