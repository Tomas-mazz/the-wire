import "server-only";
import { coinLogos, stockLogo } from "@/market-data/logos";
import { mapLimited, retryTransient } from "@/market-data/http";
import { searchCoins } from "@/market-data/search";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/*
 * Logos for the allocation list (decision 127), saved in `assets.logo_url`
 * and shared by every user. The page renders right away with the logos it
 * has (an initial stands in for the rest); the missing ones are looked up
 * after the response (`after()` in HoldingsTable), so the next view has them.
 * Until the migration is applied (when merged to `main`) the column doesn't
 * exist: logos are then looked up during the render and kept in this
 * server's memory (on `globalThis`, which survives dev reloads; an
 * `after()` lookup could land in a module copy the next render never reads).
 */

export interface LogoAsset {
  id: string;
  symbol: string;
  assetClass: string;
  providerRefs: Record<string, string>;
}

/** Most assets looked up per page view, to stay inside the free plans' limits. */
const MAX_LOOKUPS = 20;

/** Fallback while the column doesn't exist: asset id → url, or "" for none. */
const memory: Map<string, string> = ((globalThis as { __wireLogos?: Map<string, string> }).__wireLogos ??= new Map());

/* eslint-disable @typescript-eslint/no-explicit-any -- rows from the untyped Supabase client */
function toLogoAsset(row: any): LogoAsset {
  const refs: Record<string, string> = {};
  for (const [key, value] of Object.entries(row.provider_refs ?? {})) {
    if (typeof value === "string") refs[key] = value;
  }
  return { id: row.id, symbol: row.symbol, assetClass: row.asset_class, providerRefs: refs };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * The known logos of these assets (asset id → https URL) and the assets not
 * looked up yet. Never throws: without logos the list shows initials.
 */
export async function getLogos(
  assetIds: readonly string[],
): Promise<{ logos: Record<string, string>; missing: LogoAsset[] }> {
  const logos: Record<string, string> = {};
  if (assetIds.length === 0) return { logos, missing: [] };
  const supabase = await createClient();
  const ids = [...new Set(assetIds)];

  const { data, error } = await supabase
    .from("assets")
    .select("id, symbol, asset_class, provider_refs, logo_url")
    .in("id", ids);
  if (!error) {
    const missing: LogoAsset[] = [];
    for (const row of data) {
      if (row.logo_url === null) missing.push(toLogoAsset(row));
      else if (row.logo_url) logos[row.id] = row.logo_url;
    }
    return { logos, missing };
  }

  // No logo_url column yet: use the memory fallback.
  const { data: rows, error: plainError } = await supabase
    .from("assets")
    .select("id, symbol, asset_class, provider_refs")
    .in("id", ids);
  if (plainError) {
    console.warn(`[logos] could not read assets: ${plainError.message}`);
    return { logos, missing: [] };
  }
  const missing: LogoAsset[] = [];
  for (const row of rows) {
    const known = memory.get(row.id);
    if (known === undefined) missing.push(toLogoAsset(row));
    else if (known) logos[row.id] = known;
  }
  if (missing.length > 0) {
    try {
      Object.assign(logos, await fillLogos(missing));
    } catch (error) {
      console.warn(`[logos] lookup failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { logos, missing: [] };
}

/** A CoinGecko id for coins added without one: the biggest coin with exactly that symbol. */
async function coingeckoId(asset: LogoAsset, apiKey: string | undefined): Promise<string | null> {
  if (asset.providerRefs.coingecko) return asset.providerRefs.coingecko;
  const found = await retryTransient(() => searchCoins(asset.symbol, { coingeckoApiKey: apiKey }));
  return found.find((c) => c.symbol === asset.symbol)?.providerRefs.coingecko ?? null;
}

/**
 * Finds logos for assets not looked up yet and saves them ("" when there is
 * none, so they aren't asked again; network failures are not saved, so they
 * are retried). Returns the logos found. Safe inside `after()`: it uses only
 * the secret-key client and the providers, never the request's cookies.
 */
export async function fillLogos(assets: readonly LogoAsset[]): Promise<Record<string, string>> {
  const batch = assets.slice(0, MAX_LOOKUPS);
  const found = new Map<string, string>(batch.map((a) => [a.id, ""]));
  const failed = new Set<string>();
  const coingeckoKey = process.env.COINGECKO_API_KEY;
  const finnhubKey = process.env.FINNHUB_API_KEY;

  const coinIds = new Map<string, string>(); // coingecko id → asset id
  await mapLimited(
    batch.filter((a) => a.assetClass === "crypto"),
    2,
    async (asset) => {
      try {
        const id = await coingeckoId(asset, coingeckoKey);
        if (id) coinIds.set(id, asset.id);
      } catch {
        failed.add(asset.id);
      }
    },
  );
  if (coinIds.size > 0) {
    try {
      const images = await retryTransient(() => coinLogos(fetch, coingeckoKey, [...coinIds.keys()]));
      for (const [coinId, url] of images) found.set(coinIds.get(coinId)!, url);
    } catch (error) {
      console.warn(`[logos] CoinGecko failed: ${error instanceof Error ? error.message : String(error)}`);
      for (const assetId of coinIds.values()) failed.add(assetId);
    }
  }

  await mapLimited(
    batch.filter((a) => a.assetClass === "stock" || a.assetClass === "etf"),
    3,
    async (asset) => {
      if (!finnhubKey) {
        failed.add(asset.id);
        return;
      }
      try {
        const url = await retryTransient(() => stockLogo(fetch, finnhubKey, asset.symbol));
        if (url) found.set(asset.id, url);
      } catch {
        failed.add(asset.id);
      }
    },
  );

  const results = [...found].filter(([id]) => !failed.has(id));
  const admin = getAdminClient();
  let saved = false;
  if (admin && results.length > 0) {
    const errors = await mapLimited(results, 5, async ([id, url]) => {
      const { error } = await admin.from("assets").update({ logo_url: url }).eq("id", id);
      return error;
    });
    const firstError = errors.find(Boolean);
    saved = !firstError;
    if (firstError) console.warn(`[logos] could not save logos, using memory: ${firstError.message}`);
  }
  if (!saved) for (const [id, url] of results) memory.set(id, url);
  return Object.fromEntries(results.filter(([, url]) => url));
}
