import { getActionUser } from "@/lib/auth";
import { getTape } from "@/lib/prices/tape";

/**
 * GET /api/market-tape
 *
 * Prices of the market tape at the bottom of the portfolio pages (decision
 * 130). The page asks every minute. Signed-in users only, so strangers can't
 * spend our provider limits.
 */
export async function GET() {
  const user = await getActionUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    return Response.json({ quotes: await getTape() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[tape]", error);
    return Response.json({ error: "tape unavailable" }, { status: 503 });
  }
}
