import { BINANCE_REST } from "./binance";
import { tiingoTicker } from "./history";
import { getJson, numberToDecimalText, ProviderHttpError } from "./http";
import { TIINGO_IEX } from "./intraday";
import type { FetchLike } from "./types";

/*
 * Hourly candles for the Analysis chart (decision 138).
 *  - Crypto: Binance 1-hour klines (public, no key), the last 1000 hours
 *    (about 41 days) in one call; the last candle is the current hour.
 *    GET /api/v3/klines?symbol=BTCUSDT&interval=1h&limit=1000
 *  - Stocks and ETFs: Tiingo IEX bars resampled to one hour (free plan),
 *    the last HOURLY_STOCK_DAYS days, market hours only. Volume counts IEX
 *    trades only and comes only when asked for in `columns`.
 *    GET https://api.tiingo.com/iex/<ticker>/prices?startDate=<day>&resampleFreq=1hour&columns=open,high,low,close,volume
 *    → [{ date: "2026-09-01T14:00:00.000Z", open, high, low, close, volume }, …] (UTC)
 * Prices stay exact decimal text; floats only draw the chart in the browser.
 */

/** One hour: start time (ISO, UTC) and exact decimal text. */
export interface HourBar {
  t: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
}

const HOURS = 1000;
export const HOURLY_STOCK_DAYS = 90;
const DAY_MS = 86_400_000;
const DECIMAL = /^\d+(\.\d+)?$/;

const trim = (text: string) => (text.includes(".") ? text.replace(/\.?0+$/, "") : text);

/** Binance klines → hourly bars, oldest first; rows with a broken field are skipped. */
export function parseBinanceHourly(body: unknown): HourBar[] {
  if (!Array.isArray(body)) return [];
  const bars: HourBar[] = [];
  for (const row of body) {
    if (!Array.isArray(row)) continue;
    const [openTime, open, high, low, close, volume] = row;
    const parts = [open, high, low, close, volume];
    if (typeof openTime !== "number" || !parts.every((p) => typeof p === "string" && DECIMAL.test(p))) continue;
    const [o, h, l, c, v] = (parts as string[]).map(trim);
    bars.push({ t: new Date(openTime).toISOString(), open: o, high: h, low: l, close: c, volume: v });
  }
  return bars;
}

/** Tiingo IEX hourly rows → bars, oldest first; rows with a missing or zero price are skipped. */
export function parseTiingoHourly(body: unknown): HourBar[] {
  if (!Array.isArray(body)) return [];
  const bars: HourBar[] = [];
  for (const row of body) {
    const { date, open, high, low, close, volume } = (row ?? {}) as Record<string, unknown>;
    if (typeof date !== "string" || Number.isNaN(Date.parse(date))) continue;
    const [o, h, l, c] = [open, high, low, close].map(numberToDecimalText);
    if (o === null || h === null || l === null || c === null || c === "0") continue;
    bars.push({
      t: new Date(date).toISOString(),
      open: o,
      high: h,
      low: l,
      close: c,
      volume: numberToDecimalText(volume ?? 0) ?? "0",
    });
  }
  return bars.sort((a, b) => a.t.localeCompare(b.t));
}

/** The last 1000 hours of a Binance pair; an unknown pair gives none. */
export async function binanceHourly(fetchImpl: FetchLike, pair: string): Promise<HourBar[]> {
  const url = `${BINANCE_REST}/api/v3/klines?symbol=${encodeURIComponent(pair)}&interval=1h&limit=${HOURS}`;
  try {
    return parseBinanceHourly(await getJson(fetchImpl, "binance", url));
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 400) return [];
    throw error;
  }
}

/** The last HOURLY_STOCK_DAYS days of hourly bars of a US stock or ETF; an unknown ticker gives none. */
export async function tiingoHourly(fetchImpl: FetchLike, apiKey: string, symbol: string, now: number): Promise<HourBar[]> {
  const startDay = new Date(now - HOURLY_STOCK_DAYS * DAY_MS).toISOString().slice(0, 10);
  const url = `${TIINGO_IEX}/${encodeURIComponent(tiingoTicker(symbol))}/prices?startDate=${startDay}&resampleFreq=1hour&columns=open,high,low,close,volume`;
  try {
    return parseTiingoHourly(await getJson(fetchImpl, "tiingo", url, { authorization: `Token ${apiKey}` }));
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 404) return [];
    throw error;
  }
}
