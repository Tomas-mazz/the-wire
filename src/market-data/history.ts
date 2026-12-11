import Decimal from "decimal.js";
import { BINANCE_REST } from "./binance";
import { getJson, numberToDecimalText, ProviderHttpError } from "./http";
import type { FetchLike } from "./types";

/*
 * Daily closing prices for the performance chart (decision 113).
 *  - Crypto: Binance klines (public, no key), one candle per UTC day.
 *    GET /api/v3/klines?symbol=BTCUSDT&interval=1d&startTime=<ms>&limit=1000
 *    → [[openTime, open, high, low, close, volume, closeTime, …], …]
 *    (open/high/low/close in USDT, volume in coins; decision 136)
 *  - Stocks and ETFs: Tiingo end-of-day prices (free account, personal use only).
 *    GET https://api.tiingo.com/tiingo/daily/<ticker>/prices?startDate=2026-01-01
 *    with "Authorization: Token <key>"
 *    → [{ date: "2026-11-10T00:00:00.000Z", open, high, low, close: 348.51, volume, splitFactor: 1, … }]
 *    Free plan: 50 requests per hour, 1000 per day, 500 symbols per month.
 * Finnhub's free plan has no history (its candle endpoint answers 403).
 */

export const TIINGO_API = "https://api.tiingo.com/tiingo/daily";

/**
 * One day of prices as exact decimal text, on a UTC day ("2026-11-20").
 * `close` is always there; open, high, low and volume draw the candles on the
 * asset page (decision 136) and are missing on rows saved before they were kept.
 */
export interface HistoryClose {
  day: string;
  close: string;
  open?: string;
  high?: string;
  low?: string;
  volume?: string;
}

const DECIMAL = /^\d+(\.\d+)?$/;
/** "91000.50000000" → "91000.5"; anything that isn't a plain decimal → null. */
function trimDecimal(text: unknown): string | null {
  if (typeof text !== "string" || !DECIMAL.test(text)) return null;
  return text.includes(".") ? text.replace(/\.?0+$/, "") : text;
}

const KLINE_LIMIT = 1000;
const DAY_MS = 86_400_000;

/** Binance klines → closes of finished days only (today's candle is still moving). */
export function parseKlines(body: unknown, now: number): HistoryClose[] {
  if (!Array.isArray(body)) return [];
  const closes: HistoryClose[] = [];
  for (const row of body) {
    if (!Array.isArray(row)) continue;
    const [openTime, open, high, low, close, volume, closeTime] = row;
    const text = trimDecimal(close);
    if (typeof openTime !== "number" || typeof closeTime !== "number" || text === null) continue;
    if (closeTime >= now) continue;
    const day: HistoryClose = { day: new Date(openTime).toISOString().slice(0, 10), close: text };
    const [o, h, l, v] = [open, high, low, volume].map(trimDecimal);
    // A candle is kept whole or not at all, so the chart never mixes in half a bar.
    if (o !== null && h !== null && l !== null && v !== null) Object.assign(day, { open: o, high: h, low: l, volume: v });
    closes.push(day);
  }
  return closes;
}

/** Daily closes of a Binance pair from `startDay`, page by page (1000 days each). */
export async function binanceDailyCloses(
  fetchImpl: FetchLike,
  pair: string,
  startDay: string,
  now: number,
): Promise<HistoryClose[]> {
  const closes: HistoryClose[] = [];
  let start = Date.parse(`${startDay}T00:00:00Z`);
  while (start < now) {
    const url = `${BINANCE_REST}/api/v3/klines?symbol=${encodeURIComponent(pair)}&interval=1d&startTime=${start}&limit=${KLINE_LIMIT}`;
    let body: unknown;
    try {
      body = await getJson(fetchImpl, "binance", url);
    } catch (error) {
      // 400 "Invalid symbol": Binance doesn't list this coin.
      if (error instanceof ProviderHttpError && error.status === 400) return [];
      throw error;
    }
    const page = parseKlines(body, now);
    closes.push(...page);
    if (!Array.isArray(body) || body.length < KLINE_LIMIT || page.length === 0) break;
    start = Date.parse(`${page[page.length - 1].day}T00:00:00Z`) + DAY_MS;
  }
  return closes;
}

/** Tiingo writes share classes with a dash: "BRK.B" → "BRK-B". */
export function tiingoTicker(symbol: string): string {
  return symbol.trim().toUpperCase().replaceAll(".", "-");
}

/**
 * Tiingo rows → split-adjusted prices. Trades are entered with today's
 * split-adjusted numbers (decision 63), so each raw price is divided by every
 * split that came after it, and the volume (a number of shares) multiplied:
 *
 *   adjusted(d) = price(d) / Π splitFactor(later days)     (open, high, low, close)
 *   volume'(d)  = volume(d) × Π splitFactor(later days)
 *
 * (Tiingo's adjClose also takes dividends out, which would not match the
 * prices the user paid.) `split` is true when a split happened after the
 * first row, so closes saved before this range need fetching again.
 */
export function parseTiingo(body: unknown): {
  closes: HistoryClose[];
  split: boolean;
} {
  if (!Array.isArray(body)) return { closes: [], split: false };
  type Ohlcv = { open: Decimal; high: Decimal; low: Decimal; volume: Decimal };
  const rows: { day: string; close: Decimal; factor: Decimal; candle: Ohlcv | null }[] = [];
  for (const row of body) {
    const { date, open, high, low, close, volume, splitFactor } = (row ?? {}) as Record<string, unknown>;
    const closeText = numberToDecimalText(close);
    const factorText = numberToDecimalText(splitFactor ?? 1);
    if (typeof date !== "string" || closeText === null || factorText === null || factorText === "0") continue;
    const parts = [open, high, low, volume].map(numberToDecimalText);
    rows.push({
      day: date.slice(0, 10),
      close: new Decimal(closeText),
      factor: new Decimal(factorText),
      candle: parts.every((p) => p !== null)
        ? { open: new Decimal(parts[0]!), high: new Decimal(parts[1]!), low: new Decimal(parts[2]!), volume: new Decimal(parts[3]!) }
        : null,
    });
  }
  rows.sort((a, b) => a.day.localeCompare(b.day));

  let later = new Decimal(1);
  const closes: HistoryClose[] = new Array(rows.length);
  for (let i = rows.length - 1; i >= 0; i--) {
    const { day, close, candle } = rows[i];
    closes[i] = { day, close: close.div(later).toFixed() };
    if (candle) {
      Object.assign(closes[i], {
        open: candle.open.div(later).toFixed(),
        high: candle.high.div(later).toFixed(),
        low: candle.low.div(later).toFixed(),
        volume: candle.volume.times(later).toFixed(),
      });
    }
    later = later.times(rows[i].factor);
  }
  const split = rows.slice(1).some((r) => !r.factor.eq(1));
  return { closes, split };
}

/** Daily closes of a US stock or ETF from `startDay`; an unknown ticker gives none. */
export async function tiingoDailyCloses(
  fetchImpl: FetchLike,
  apiKey: string,
  symbol: string,
  startDay: string,
): Promise<{ closes: HistoryClose[]; split: boolean }> {
  const url = `${TIINGO_API}/${encodeURIComponent(tiingoTicker(symbol))}/prices?startDate=${startDay}&format=json`;
  try {
    return parseTiingo(
      await getJson(fetchImpl, "tiingo", url, {
        authorization: `Token ${apiKey}`,
      }),
    );
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 404) return { closes: [], split: false };
    throw error;
  }
}
