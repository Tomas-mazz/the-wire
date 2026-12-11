import "server-only";
import type { Asset } from "@/lib/portfolio/data";
import { createClient } from "@/lib/supabase/server";

/*
 * The user's watchlist (decision 139): assets charted in the Analysis tab
 * without holding them. Row Level Security limits every query to the
 * user's own rows. Until the migration is applied (it runs when merged to
 * `main`) the table doesn't exist: the list is then kept in this server's
 * memory, so the tab can be tried locally (it is lost on restart).
 */

// On globalThis: Next.js loads this module once for pages and actions and
// again for route handlers, and both must see the same list.
const store = globalThis as typeof globalThis & { __theWireWatchlist?: Map<string, string[]> };
const memory = (store.__theWireWatchlist ??= new Map<string, string[]>());

/** PostgREST "table not in the schema cache" or Postgres "undefined table". */
function isMissingTable(error: { code?: string }): boolean {
  return error.code === "PGRST205" || error.code === "42P01";
}

/* eslint-disable @typescript-eslint/no-explicit-any -- rows from the untyped Supabase client */
const toAsset = (row: any): Asset => ({ id: row.id, symbol: row.symbol, name: row.name, assetClass: row.asset_class });
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Watched assets, oldest first. Never throws: on failure the list is empty. */
export async function getWatchlist(userId: string): Promise<Asset[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("watchlist")
    .select("created_at, asset:assets(id, symbol, name, asset_class)")
    .eq("user_id", userId)
    .order("created_at");
  if (!error) return data.map((row) => toAsset(row.asset));

  if (!isMissingTable(error)) {
    console.warn(`[watchlist] could not read: ${error.message}`);
    return [];
  }
  const ids = memory.get(userId) ?? [];
  if (ids.length === 0) return [];
  const assets = await supabase.from("assets").select("id, symbol, name, asset_class").in("id", ids);
  const byId = new Map((assets.data ?? []).map((row) => [row.id, toAsset(row)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** True when this asset is on the user's watchlist. */
export async function isWatched(userId: string, assetId: string): Promise<boolean> {
  return (await getWatchlist(userId)).some((a) => a.id === assetId);
}

/** Adds an asset (already in the catalogue); adding it twice is fine. */
export async function addWatched(userId: string, assetId: string): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("watchlist")
    .upsert({ user_id: userId, asset_id: assetId }, { onConflict: "user_id,asset_id", ignoreDuplicates: true });
  if (!error) return true;
  if (!isMissingTable(error)) {
    console.error(`[watchlist] could not add: ${error.message}`);
    return false;
  }
  const ids = memory.get(userId) ?? [];
  if (!ids.includes(assetId)) memory.set(userId, [...ids, assetId]);
  return true;
}

/** Removes an asset; removing one that isn't there is fine. */
export async function removeWatched(userId: string, assetId: string): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.from("watchlist").delete().eq("user_id", userId).eq("asset_id", assetId);
  if (!error) return true;
  if (!isMissingTable(error)) {
    console.error(`[watchlist] could not remove: ${error.message}`);
    return false;
  }
  memory.set(
    userId,
    (memory.get(userId) ?? []).filter((id) => id !== assetId),
  );
  return true;
}
