import { BINANCE_REST } from "./binance";
import { tiingoTicker } from "./history";
import { getJson, numberToDecimalText, ProviderHttpError } from "./http";
import type { FetchLike, PriceAssetClass } from "./types";

/*
 * Today's prices for the small charts of the "Top" cards.
 *  - Crypto: Binance 15-minute klines (public, no key), the last 24 hours, so
 *    the line covers the same window as the 24 h change beside it.
 *    GET /api/v3/klines?symbol=BTCUSDT&interval=15m&limit=96
 *  - Stocks and ETFs: Tiingo IEX intraday bars (free plan included).
 *    GET https://api.tiingo.com/iex/<ticker>/prices?startDate=<day>&resampleFreq=15min&columns=close
 *    with "Authorization: Token <key>"
 *    → [{ date: "2026-11-30T14:30:00.000Z", close: 356.68 }, …] (UTC)
 *    Asking for today before the market opens gives [], so the last few days
 *    are asked and only the last session is kept. A US session (9:30–16:00
 *    New York) always falls inside one UTC day.
 * Prices stay exact decimal text; floats only draw the line in the browser.
 */

export const TIINGO_IEX = "https://api.tiingo.com/iex";

/** One price of the day: ISO time (UTC) and exact decimal text. */
export interface IntradayPoint {
  t: string;
  close: string;
}

const CANDLES = 96; // 24 h of 15-minute candles
const LOOKBACK_DAYS = 6; // enough to reach the last session over a long weekend
const DAY_MS = 86_400_000;
const MINUTE = 60_000;

/** Binance klines → the close of each candle (the last one is the current price). */
export function parseBinanceIntraday(body: unknown): IntradayPoint[] {
  if (!Array.isArray(body)) return [];
  const points: IntradayPoint[] = [];
  for (const row of body) {
    if (!Array.isArray(row)) continue;
    const [openTime, , , , close] = row;
    if (typeof openTime !== "number" || typeof close !== "string" || !/^\d+(\.\d+)?$/.test(close)) continue;
    const text = close.includes(".") ? close.replace(/\.?0+$/, "") : close;
    points.push({ t: new Date(openTime).toISOString(), close: text });
  }
  return points;
}

/** Tiingo IEX bars → the bars of the last session (the latest UTC day), oldest first. */
export function parseTiingoIntraday(body: unknown): IntradayPoint[] {
  if (!Array.isArray(body)) return [];
  const points: IntradayPoint[] = [];
  for (const row of body) {
    const { date, close } = (row ?? {}) as Record<string, unknown>;
    const text = numberToDecimalText(close);
    if (typeof date !== "string" || Number.isNaN(Date.parse(date)) || text === null || text === "0") continue;
    points.push({ t: new Date(date).toISOString(), close: text });
  }
  points.sort((a, b) => a.t.localeCompare(b.t));
  const lastDay = points.at(-1)?.t.slice(0, 10);
  return points.filter((p) => p.t.slice(0, 10) === lastDay);
}

/** The last 24 hours of a Binance pair; an unknown pair gives none. */
export async function binanceIntraday(fetchImpl: FetchLike, pair: string): Promise<IntradayPoint[]> {
  const url = `${BINANCE_REST}/api/v3/klines?symbol=${encodeURIComponent(pair)}&interval=15m&limit=${CANDLES}`;
  try {
    return parseBinanceIntraday(await getJson(fetchImpl, "binance", url));
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 400) return [];
    throw error;
  }
}

/** The last session of a US stock or ETF; an unknown ticker gives none. */
export async function tiingoIntraday(
  fetchImpl: FetchLike,
  apiKey: string,
  symbol: string,
  now: number,
): Promise<IntradayPoint[]> {
  const startDay = new Date(now - LOOKBACK_DAYS * DAY_MS).toISOString().slice(0, 10);
  const url = `${TIINGO_IEX}/${encodeURIComponent(tiingoTicker(symbol))}/prices?startDate=${startDay}&resampleFreq=15min&columns=close`;
  try {
    return parseTiingoIntraday(await getJson(fetchImpl, "tiingo", url, { authorization: `Token ${apiKey}` }));
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 404) return [];
    throw error;
  }
}

/**
 * True while the US market may be trading: Monday to Friday, 13:00–21:30 UTC.
 * That window covers 9:30–16:00 New York in both summer and winter time, plus
 * a margin for the last bars to arrive. Holidays count as open (one wasted
 * call every half hour at most).
 */
export function usMarketMaybeOpen(now: number): boolean {
  const date = new Date(now);
  const day = date.getUTCDay();
  if (day === 0 || day === 6) return false;
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes();
  return minutes >= 13 * 60 && minutes <= 21 * 60 + 30;
}

/**
 * How long saved day prices are good for. Crypto trades all day: 15 minutes.
 * Stocks: 30 minutes while the market may be open, otherwise 6 hours (the
 * last session doesn't change). Tiingo's free plan allows 50 calls an hour,
 * shared with the daily history, so stocks are asked sparingly; the live
 * price is added at the end of the line in the browser.
 */
export function intradayMaxAgeMs(assetClass: PriceAssetClass, now: number): number {
  if (assetClass === "crypto") return 15 * MINUTE;
  return usMarketMaybeOpen(now) ? 30 * MINUTE : 6 * 60 * MINUTE;
}
