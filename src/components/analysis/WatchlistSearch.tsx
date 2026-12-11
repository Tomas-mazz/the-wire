"use client";

import { useEffect, useState, useTransition } from "react";
import { Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { addToWatchlist } from "@/app/[locale]/portfolio/analysis/actions";
import { useRouter } from "@/i18n/navigation";
import type { AssetCandidate } from "@/market-data/search";
import { input, secondaryButton } from "@/components/portfolio/styles";

/**
 * "Add asset" on the Analysis tab (decision 139): searches Finnhub (US
 * stocks and ETFs) and CoinGecko (crypto) through /api/assets/search, the
 * same search as the transaction form, and adds the picked result to the
 * watchlist. Results the user already holds or watches are left out.
 */
export default function WatchlistSearch({ known }: { known: string[] }) {
  const t = useTranslations("Portfolio.analysis");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ query: string; items: AssetCandidate[] }>({ query: "", items: [] });
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Ask the providers 350 ms after the user stops typing.
  const q = query.trim();
  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/assets/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (response.ok) {
          const body = (await response.json()) as { results: AssetCandidate[] };
          setResults({ query: q, items: body.results });
        }
      } catch {
        // Aborted or offline: keep the last results.
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  const taken = new Set(known);
  const shown = results.query === q ? results.items.filter((c) => !taken.has(`${c.assetClass}|${c.symbol}`)) : [];

  function pick(candidate: AssetCandidate) {
    setError(null);
    startTransition(async () => {
      const result = await addToWatchlist(candidate);
      if (!result.ok) {
        setError(t(`errors.${result.error}`));
        return;
      }
      setOpen(false);
      setQuery("");
      router.push(`/portfolio/analysis?asset=${result.assetId}`);
    });
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={secondaryButton}>
        <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
        {t("add")}
      </button>
    );
  }

  return (
    <div className="w-full space-y-2 sm:w-96">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className={`${input} pl-9`}
          />
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t("close")}
          className="rounded-lg p-2 text-muted hover:text-fg"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {q.length >= 2 && (
        <ul className="max-h-72 overflow-y-auto rounded-xl border border-line bg-surface p-1" aria-busy={searching}>
          {shown.map((c) => (
            <li key={`${c.assetClass}|${c.symbol}`}>
              <button
                type="button"
                disabled={pending}
                onClick={() => pick(c)}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-hover disabled:opacity-50"
              >
                <span className="font-mono font-semibold text-accent">{c.symbol}</span>
                <span className="min-w-0 flex-1 truncate text-body">{c.name}</span>
                <span className="text-xs text-muted">{t(`classes.${c.assetClass}`)}</span>
              </button>
            </li>
          ))}
          {!searching && results.query === q && shown.length === 0 && (
            <li className="px-3 py-2 text-sm text-muted">{t("noResults")}</li>
          )}
          {searching && <li className="px-3 py-2 text-sm text-muted">{t("searching")}</li>}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-down">
          {error}
        </p>
      )}
    </div>
  );
}
