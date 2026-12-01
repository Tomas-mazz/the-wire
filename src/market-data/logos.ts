import { COINGECKO_API } from "./coingecko";
import { FINNHUB_API } from "./finnhub";
import { getJson, ProviderHttpError } from "./http";
import type { FetchLike } from "./types";

/*
 * Asset logos for the allocation list (decision 127). Checked 2026-12-01:
 *  - CoinGecko GET /coins/markets?vs_currency=usd&ids=bitcoin,solana
 *    → [{ id: "bitcoin", image: "https://coin-images.coingecko.com/…/bitcoin.png", … }]
 *    Up to 250 ids per request.
 *  - Finnhub GET /stock/profile2?symbol=NVDA
 *    → { ticker: "NVDA", logo: "https://static2.finnhub.io/…/942959144056.png", … }
 *    An unknown symbol answers {} (no logo).
 * Only https URLs are kept, so a logo can never load over plain http.
 */

const MARKETS_PAGE = 250;

function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

/** CoinGecko markets → image URL per coin id. */
export function parseCoinImages(body: unknown): Map<string, string> {
  const images = new Map<string, string>();
  if (!Array.isArray(body)) return images;
  for (const coin of body) {
    const { id, image } = (coin ?? {}) as Record<string, unknown>;
    const url = httpsUrl(image);
    if (typeof id === "string" && url) images.set(id, url);
  }
  return images;
}

/** Logos of CoinGecko coins by id, 250 per request. Coins without an image are left out. */
export async function coinLogos(
  fetchImpl: FetchLike,
  apiKey: string | undefined,
  ids: readonly string[],
): Promise<Map<string, string>> {
  const images = new Map<string, string>();
  const unique = [...new Set(ids)];
  for (let i = 0; i < unique.length; i += MARKETS_PAGE) {
    const page = unique.slice(i, i + MARKETS_PAGE);
    const url = `${COINGECKO_API}/coins/markets?vs_currency=usd&ids=${page.map(encodeURIComponent).join(",")}&per_page=${MARKETS_PAGE}`;
    const body = await getJson(fetchImpl, "coingecko", url, apiKey ? { "x-cg-demo-api-key": apiKey } : {});
    for (const [id, image] of parseCoinImages(body)) images.set(id, image);
  }
  return images;
}

/** Finnhub company profile → logo URL, or null when it has none. */
export function parseStockLogo(body: unknown): string | null {
  return httpsUrl((body as { logo?: unknown } | null)?.logo);
}

/** Logo of a US stock or ETF, or null when Finnhub has none. */
export async function stockLogo(fetchImpl: FetchLike, apiKey: string, symbol: string): Promise<string | null> {
  const url = `${FINNHUB_API}/stock/profile2?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(apiKey)}`;
  try {
    return parseStockLogo(await getJson(fetchImpl, "finnhub", url));
  } catch (error) {
    // Some ETFs and funds are outside the free plan (403): no logo, not a failure.
    if (error instanceof ProviderHttpError && error.status === 403) return null;
    throw error;
  }
}
