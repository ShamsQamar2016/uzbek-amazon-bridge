import { timingSafeEqual } from "node:crypto";
import { syncOrders } from "@/lib/sales";
import { spApiConfig } from "@/lib/amazon/spapi";

export const dynamic = "force-dynamic";

// Буюртмаларни мунтазам синхронлаш учун (docker-compose'даги cron хизмати чақиради).
// Ҳимоя: `Authorization: Bearer <CRON_SECRET>`.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return new Response("Unauthorized", { status: 401 });
  }
  // MOCK режимда автоматик синов буюртмалари яратмаймиз
  if (!spApiConfig()) return Response.json({ skipped: "SP-API not configured" });
  try {
    return Response.json(await syncOrders());
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 });
  }
}
