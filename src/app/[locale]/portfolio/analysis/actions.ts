"use server";

import { refresh } from "next/cache";
import { getActionUser } from "@/lib/auth";
import { parseWatchCandidate } from "@/lib/analysis/parse";
import { addWatched, removeWatched } from "@/lib/analysis/watchlist";
import { findOrCreateAsset } from "@/lib/portfolio/assets";
import { isUuid } from "@/lib/portfolio/parse";
import { createClient } from "@/lib/supabase/server";

/*
 * Server Actions of the Analysis tab's watchlist (decision 139). Each one
 * checks the session itself and validates its input again, because an
 * action can be called by a direct POST; Row Level Security is the last line.
 */

export type WatchResult = { ok: true; assetId: string } | { ok: false; error: "unauthorized" | "invalid" | "save_failed" };

/** Adds a search result to the watchlist, creating it in the shared catalogue if needed. */
export async function addToWatchlist(raw: unknown): Promise<WatchResult> {
  const user = await getActionUser();
  if (!user) return { ok: false, error: "unauthorized" };
  const candidate = parseWatchCandidate(raw);
  if (!candidate) return { ok: false, error: "invalid" };

  const supabase = await createClient();
  const assetId = await findOrCreateAsset(supabase, {
    symbol: candidate.symbol,
    name: candidate.name,
    asset_class: candidate.assetClass,
    provider_refs: candidate.providerRefs,
  });
  if (!assetId || !(await addWatched(user.id, assetId))) return { ok: false, error: "save_failed" };
  refresh();
  return { ok: true, assetId };
}

/** Takes an asset off the watchlist; the asset stays in the catalogue. */
export async function removeFromWatchlist(assetId: string): Promise<void> {
  const user = await getActionUser();
  if (!user || !isUuid(assetId)) return;
  await removeWatched(user.id, assetId);
  refresh();
}
