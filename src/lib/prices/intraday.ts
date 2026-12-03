import "server-only";
import { binanceSymbol, type PriceAsset } from "@/market-data";
import { mapLimited, retryTransient } from "@/market-data/http";
import { binanceIntraday, intradayMaxAgeMs, tiingoIntraday, type IntradayPoint } from "@/market-data/intraday";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type { IntradayPoint };

/*
 * Today's prices for the "Top" cards (decision 129), cached in
 * `intraday_prices` and shared by every user:
 *  1. read what is saved;
 *  2. ask the provider again only for assets whose saved points are older
 *     than intradayMaxAgeMs (crypto 15 min; stocks 30 min while the market
 *     may be open, 6 h otherwise);
 *  3. save the fresh points with the secret-key client.
 * Until the migration runs (on merge to `main`) the table doesn't exist and
 * the points are kept in this server's memory. A provider failure never
 * breaks the cards: that asset just has no line, or keeps its old one.
 */

interface Saved {
  points: IntradayPoint[];
  fetchedAt: number;
}

const memory = new Map<string, Saved>();

function isPoints(value: unknown): value is IntradayPoint[] {
  return (
    Array.isArray(value) &&
    value.every((p) => typeof p?.t === "string" && typeof p?.close === "string" && /^\d+(\.\d+)?$/.test(p.close))
  );
}

async function fetchPoints(asset: PriceAsset, now: number): Promise<{ points: IntradayPoint[]; source: string } | null> {
  if (asset.assetClass === "crypto") {
    const pair = binanceSymbol(asset);
    if (!pair) return null;
    return { points: await retryTransient(() => binanceIntraday(fetch, pair)), source: "binance" };
  }
  const key = process.env.TIINGO_API_KEY;
  if (!key) return null;
  return { points: await retryTransient(() => tiingoIntraday(fetch, key, asset.symbol, now)), source: "tiingo" };
}

/** Today's points per asset id (oldest first); assets without data are left out. */
export async function getIntraday(assets: readonly PriceAsset[]): Promise<Record<string, IntradayPoint[]>> {
  if (assets.length === 0) return {};
  const now = Date.now();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("intraday_prices")
    .select("asset_id, points, fetched_at")
    .in(
      "asset_id",
      assets.map((a) => a.id),
    );
  const useMemory = Boolean(error);
  if (error) console.warn(`[intraday] intraday_prices table missing, using memory: ${error.message}`);

  const saved = new Map<string, Saved>();
  if (useMemory) {
    for (const a of assets) {
      const kept = memory.get(a.id);
      if (kept) saved.set(a.id, kept);
    }
  } else {
    for (const row of data ?? []) {
      if (isPoints(row.points)) saved.set(row.asset_id, { points: row.points, fetchedAt: Date.parse(row.fetched_at) });
    }
  }

  const due = assets.filter((a) => {
    const s = saved.get(a.id);
    return !s || now - s.fetchedAt >= intradayMaxAgeMs(a.assetClass, now);
  });
  // Three at a time, like the daily history: bursts hit the free plans' limits.
  const fetched = await mapLimited(due, 3, async (asset) => {
    try {
      return { asset, result: await fetchPoints(asset, now) };
    } catch (err) {
      console.warn(`[intraday] ${asset.symbol}: ${err instanceof Error ? err.message : String(err)}`);
      return { asset, result: null };
    }
  });

  const fresh = fetched.filter(
    (f): f is { asset: PriceAsset; result: { points: IntradayPoint[]; source: string } } => f.result !== null,
  );
  for (const { asset, result } of fresh) {
    const entry = { points: result.points, fetchedAt: now };
    saved.set(asset.id, entry);
    if (useMemory) memory.set(asset.id, entry);
  }

  if (!useMemory && fresh.length > 0) {
    const admin = getAdminClient();
    if (admin) {
      const { error: saveError } = await admin.from("intraday_prices").upsert(
        fresh.map(({ asset, result }) => ({
          asset_id: asset.id,
          points: result.points,
          source: result.source,
          fetched_at: new Date(now).toISOString(),
        })),
        { onConflict: "asset_id" },
      );
      if (saveError) console.warn(`[intraday] could not save: ${saveError.message}`);
    }
  }

  const result: Record<string, IntradayPoint[]> = {};
  for (const [id, s] of saved) if (s.points.length > 0) result[id] = s.points;
  return result;
}
