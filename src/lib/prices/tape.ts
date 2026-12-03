import "server-only";
import { createProviders, fetchQuotes } from "@/market-data";
import { tapeAssets, toTape, type TapeQuote } from "@/market-data/tape";

export type { TapeQuote };

/*
 * Prices for the market tape (decision 130), kept in this server's memory for
 * a minute: 15 stocks are 15 Finnhub calls (free plan: 60 a minute, shared
 * with the portfolio's own prices) and the coins are one Binance call. Calls
 * that arrive while a refresh is running wait for it instead of starting
 * another. If the providers fail, the last good tape is served.
 */

const MAX_AGE_MS = 60_000;

let cached: { quotes: TapeQuote[]; at: number } | null = null;
let running: Promise<TapeQuote[]> | null = null;

async function refresh(): Promise<TapeQuote[]> {
  const { quotes, failures } = await fetchQuotes(
    tapeAssets(),
    createProviders({
      coingeckoApiKey: process.env.COINGECKO_API_KEY,
      finnhubApiKey: process.env.FINNHUB_API_KEY,
    }),
  );
  for (const failure of failures) console.warn(`[tape] ${failure.provider} failed: ${failure.message}`);
  const tape = toTape(quotes);
  // Keep the old tape if this round got nothing (all providers down).
  if (tape.length > 0 || !cached) cached = { quotes: tape, at: Date.now() };
  return cached.quotes;
}

export async function getTape(): Promise<TapeQuote[]> {
  if (cached && Date.now() - cached.at < MAX_AGE_MS) return cached.quotes;
  running ??= refresh().finally(() => {
    running = null;
  });
  return running;
}
