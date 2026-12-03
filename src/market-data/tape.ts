import type { PriceAsset, Quote } from "./types";

/*
 * The market tape at the bottom of the portfolio pages (decision 130): a
 * fixed list of large US companies and the largest cryptocurrencies (no
 * stablecoins, whose price barely moves). It is the same for everyone and
 * has nothing to do with what the user holds. Change the list here.
 */

export const TAPE_STOCKS = [
  "AAPL",
  "MSFT",
  "NVDA",
  "AMZN",
  "GOOGL",
  "META",
  "TSLA",
  "AVGO",
  "BRK.B",
  "JPM",
  "V",
  "LLY",
  "WMT",
  "NFLX",
  "COST",
] as const;

export const TAPE_CRYPTO = ["BTC", "ETH", "XRP", "BNB", "SOL", "DOGE", "ADA", "TRX", "LINK", "AVAX"] as const;

/** One tape entry, as the browser receives it. */
export interface TapeQuote {
  symbol: string;
  kind: "stock" | "crypto";
  price: string;
  dayChangePct: string | null;
}

/** The tape's entries as provider assets; the id carries the kind so stocks and coins never mix. */
export function tapeAssets(): PriceAsset[] {
  return [
    ...TAPE_STOCKS.map((symbol): PriceAsset => ({ id: `stock:${symbol}`, symbol, assetClass: "stock", providerRefs: {} })),
    ...TAPE_CRYPTO.map((symbol): PriceAsset => ({ id: `crypto:${symbol}`, symbol, assetClass: "crypto", providerRefs: {} })),
  ];
}

/** Quotes → tape entries in the list's order: stocks and coins taking turns, so both show early. */
export function toTape(quotes: readonly Quote[]): TapeQuote[] {
  const byId = new Map(quotes.map((q) => [q.assetId, q]));
  const pick = (kind: TapeQuote["kind"], symbol: string): TapeQuote[] => {
    const q = byId.get(`${kind}:${symbol}`);
    return q ? [{ symbol, kind, price: q.price, dayChangePct: q.dayChangePct }] : [];
  };
  const out: TapeQuote[] = [];
  const longest = Math.max(TAPE_STOCKS.length, TAPE_CRYPTO.length);
  for (let i = 0; i < longest; i++) {
    if (i < TAPE_STOCKS.length) out.push(...pick("stock", TAPE_STOCKS[i]));
    if (i < TAPE_CRYPTO.length) out.push(...pick("crypto", TAPE_CRYPTO[i]));
  }
  return out;
}
