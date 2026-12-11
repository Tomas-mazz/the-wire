import "server-only";
import { binanceSymbol, type PriceAsset } from "@/market-data";
import { binanceHourly, tiingoHourly, type HourBar } from "@/market-data/hourly";
import { retryTransient } from "@/market-data/http";
import { intradayMaxAgeMs } from "@/market-data/intraday";

export type { HourBar };

/*
 * Hourly candles for the Analysis chart (decision 138), kept in this server's
 * memory only: they change every hour, only the chart reads them, and one
 * provider call gives the whole window. Saved bars are reused for
 * intradayMaxAgeMs (crypto 15 min; stocks 30 min while the market may be
 * open, 6 h otherwise), which keeps Tiingo's free 50 calls an hour safe.
 * On globalThis so the dev server's separate module copies share it.
 */

interface Kept {
  bars: HourBar[];
  at: number;
}

const store = globalThis as typeof globalThis & { __theWireHourly?: Map<string, Kept> };
const memory = (store.__theWireHourly ??= new Map<string, Kept>());

/** One asset's hourly bars, oldest first; none when there is no provider or key. */
export async function getHourlyCandles(asset: PriceAsset): Promise<HourBar[]> {
  const now = Date.now();
  const kept = memory.get(asset.id);
  if (kept && now - kept.at < intradayMaxAgeMs(asset.assetClass, now)) return kept.bars;

  try {
    let bars: HourBar[] = [];
    if (asset.assetClass === "crypto") {
      const pair = binanceSymbol(asset);
      if (pair) bars = await retryTransient(() => binanceHourly(fetch, pair));
    } else {
      const key = process.env.TIINGO_API_KEY;
      if (key) bars = await retryTransient(() => tiingoHourly(fetch, key, asset.symbol, now));
    }
    memory.set(asset.id, { bars, at: now });
    return bars;
  } catch (error) {
    console.warn(`[hourly] ${asset.symbol}: ${error instanceof Error ? error.message : String(error)}`);
    return kept?.bars ?? []; // an old answer beats none
  }
}
