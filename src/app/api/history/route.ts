import type { NextRequest } from "next/server";
import { dayRange, utcDay, valueSeries } from "@/domain";
import { weeklyCandles, type DayCandle } from "@/domain/candles";
import { isWatched } from "@/lib/analysis/watchlist";
import { getActionUser } from "@/lib/auth";
import { getTransactions, toLedger } from "@/lib/portfolio/data";
import { isSection, SECTION_CLASSES } from "@/lib/portfolio/sections";
import { getDailyCandles, getDailyCloses } from "@/lib/prices/history";
import { getHourlyCandles } from "@/lib/prices/hourly";
import { getPriceAssets } from "@/lib/prices/service";

/**
 * Data for the performance chart (decisions 113–115). Signed-in users only,
 * so strangers can't spend the providers' free limits.
 *
 * GET /api/history?section=overview|crypto|stocks
 *   → { points: [{ day, value, flow }], missing: ["XYZ"] }
 *   The section's value at the end of every UTC day since its first
 *   transaction, plus each day's money in/out (domain/history.ts).
 *   `missing` lists held assets without any price history.
 *
 * GET /api/history?asset=<asset id>[&span=long]
 *   → { closes: [{ day, close, open?, high?, low?, volume? }] }
 *   The asset's daily prices since the user's first transaction in it, or
 *   from today for an asset on the user's watchlist (decision 139). With
 *   span=long (the asset page, decision 136) at least the last LONG_DAYS
 *   days, so the candles and indicators have history from before the first
 *   buy. open/high/low/volume come when the provider and the cache have them.
 *
 * GET /api/history?asset=<asset id>&tf=1w   (decision 138)
 *   → { closes: [{ day, open, high, low, close, volume }] }
 *   Weekly candles (weeks start on Monday, UTC) built from the same daily
 *   candles as span=long; days without a full candle are left out.
 *
 * GET /api/history?asset=<asset id>&tf=1h   (decision 138)
 *   → { bars: [{ t, open, high, low, close, volume }] }
 *   Hourly candles, `t` the hour's start (ISO, UTC): about 41 days for
 *   crypto (Binance), 90 days of market hours for stocks (Tiingo IEX).
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRICED = ["stock", "etf", "crypto"];
const LONG_DAYS = 730;

export async function GET(request: NextRequest) {
  const user = await getActionUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const section = params.get("section");
  const assetId = params.get("asset");
  const byAsset = assetId !== null && UUID.test(assetId);
  if (!isSection(section) && !byAsset) return Response.json({ error: "invalid request" }, { status: 400 });

  const headers = { "Cache-Control": "no-store" };
  try {
    const all = await getTransactions(user.id, byAsset ? { assetId } : {}, 10_000);
    const classes = byAsset ? PRICED : SECTION_CLASSES[section as keyof typeof SECTION_CLASSES];
    const transactions = all.filter((tx) => classes.includes(tx.asset.assetClass));
    const today = utcDay(new Date().toISOString());

    if (byAsset) {
      // Only assets the user trades or watches, so strangers' ids can't spend the providers' limits.
      if (transactions.length === 0 && !(await isWatched(user.id, assetId))) {
        return Response.json({ closes: [] }, { headers });
      }
      const firstDay = transactions.map((tx) => utcDay(tx.executedAt)).sort()[0] ?? today;
      const assets = await getPriceAssets([assetId]);
      const tf = params.get("tf");
      if (tf === "1h") {
        return Response.json({ bars: assets.length ? await getHourlyCandles(assets[0]) : [] }, { headers });
      }
      if (assets.length === 0) return Response.json({ closes: [] }, { headers });
      const longStart = utcDay(new Date(Date.now() - LONG_DAYS * 86_400_000).toISOString());
      const long = params.get("span") === "long" || tf === "1w";
      const fromDay = long && longStart < firstDay ? longStart : firstDay;
      const closes = await getDailyCandles(assets[0], fromDay);
      if (tf === "1w") {
        const full = closes.filter((c): c is DayCandle =>
          [c.open, c.high, c.low, c.volume].every((v) => v !== undefined),
        );
        return Response.json({ closes: weeklyCandles(full) }, { headers });
      }
      return Response.json({ closes }, { headers });
    }

    if (transactions.length === 0) return Response.json({ points: [], missing: [] }, { headers });
    const firstDay = transactions.map((tx) => utcDay(tx.executedAt)).sort()[0];
    const assets = await getPriceAssets([...new Set(transactions.map((tx) => tx.assetId))]);
    const closes = await getDailyCloses(assets, firstDay);

    const points = valueSeries(transactions.map(toLedger), closes, dayRange(firstDay, today));
    const symbols = new Map(transactions.map((tx) => [tx.assetId, tx.asset.symbol]));
    const missing = (points.at(-1)?.missing ?? []).map((id) => symbols.get(id) ?? "?");
    return Response.json(
      {
        points: points.map((p) => ({ day: p.day, value: p.value.toDecimalPlaces(8).toFixed(), flow: p.flow.toFixed() })),
        missing,
      },
      { headers },
    );
  } catch (error) {
    console.error("[history]", error);
    return Response.json({ error: "history unavailable" }, { status: 503 });
  }
}
