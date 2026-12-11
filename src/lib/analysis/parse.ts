import { ASSET_CLASSES, parseProviderRefs, type UserAssetClass } from "@/lib/portfolio/parse";

/**
 * An asset picked in the Analysis tab's search (decision 139), as the
 * browser sends it: a search result from /api/assets/search. Everything is
 * checked again here, because a Server Action can be called with any data.
 */
export interface WatchCandidate {
  symbol: string;
  name: string;
  assetClass: UserAssetClass;
  providerRefs: Record<string, string>;
}

const SYMBOL = /^[A-Z0-9.\-]{1,20}$/;

/** A valid candidate, or null. Provider ids that look wrong are dropped, not fatal. */
export function parseWatchCandidate(raw: unknown): WatchCandidate | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { symbol, name, assetClass, providerRefs } = raw as Record<string, unknown>;
  if (typeof symbol !== "string" || typeof name !== "string" || typeof assetClass !== "string") return null;
  const cleanSymbol = symbol.trim().toUpperCase();
  const cleanName = name.trim();
  if (!SYMBOL.test(cleanSymbol) || cleanName.length === 0 || cleanName.length > 120) return null;
  if (!(ASSET_CLASSES as readonly string[]).includes(assetClass)) return null;
  return {
    symbol: cleanSymbol,
    name: cleanName,
    assetClass: assetClass as UserAssetClass,
    providerRefs: parseProviderRefs(JSON.stringify(providerRefs ?? {})),
  };
}
