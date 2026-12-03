import type { NextRequest } from "next/server";
import { getActionUser } from "@/lib/auth";
import { getIntraday } from "@/lib/prices/intraday";
import { getPriceAssets } from "@/lib/prices/service";

/**
 * GET /api/intraday?ids=<asset id>,<asset id>
 *
 * Today's prices for the small charts of the "Top" cards (decision 129).
 * The page asks once on load and then every 5 minutes; the server cache
 * decides when a provider is really called. Signed-in users only.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_IDS = 100;

export async function GET(request: NextRequest) {
  const user = await getActionUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  const ids = (request.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean);
  if (ids.length > MAX_IDS || !ids.every((id) => UUID.test(id))) {
    return Response.json({ error: "invalid ids" }, { status: 400 });
  }

  try {
    const points = await getIntraday(await getPriceAssets(ids));
    return Response.json({ points }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[intraday]", error);
    return Response.json({ error: "intraday unavailable" }, { status: 503 });
  }
}
