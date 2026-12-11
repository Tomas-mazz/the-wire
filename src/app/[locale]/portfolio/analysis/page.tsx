import { Suspense } from "react";
import { after, connection } from "next/server";
import { ArrowRight, X } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import WatchlistSearch from "@/components/analysis/WatchlistSearch";
import AssetChart, { type ChartTrade } from "@/components/portfolio/AssetChart";
import AssetLogo from "@/components/portfolio/AssetLogo";
import { brandColors } from "@/components/portfolio/brandColors";
import { holdingsFrom } from "@/components/portfolio/HoldingsTable";
import { AnalysisSkeleton } from "@/components/portfolio/Skeletons";
import { card } from "@/components/portfolio/styles";
import { utcDay } from "@/domain";
import { Link } from "@/i18n/navigation";
import { getWatchlist } from "@/lib/analysis/watchlist";
import { requireUser } from "@/lib/auth";
import { getTimeZone, getTransactions, type Asset } from "@/lib/portfolio/data";
import { fillLogos, getLogos } from "@/lib/prices/logos";
import { getPriceAssets, getPricesForUser } from "@/lib/prices/service";
import { removeFromWatchlist } from "./actions";

/**
 * Analysis tab (decisions 137–139): pick one of your holdings or an asset
 * on your watchlist and study its chart. `?asset=<id>` says which one; the
 * default is the first holding. Charts are for learning, never advice.
 */
export default async function AnalysisPage({ searchParams }: PageProps<"/[locale]/portfolio/analysis">) {
  return (
    <Suspense fallback={<AnalysisSkeleton />}>
      {searchParams.then((params) => (
        <Analysis requested={typeof params.asset === "string" ? params.asset : null} />
      ))}
    </Suspense>
  );
}

const chip = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs transition-colors";

function AssetChip({ asset, active }: { asset: Asset; active: boolean }) {
  return (
    <Link
      href={`/portfolio/analysis?asset=${asset.id}`}
      aria-current={active ? "page" : undefined}
      className={`${chip} ${
        active ? "border-accent bg-accent font-semibold text-accent-ink" : "border-line-strong text-body hover:border-accent"
      }`}
    >
      {asset.symbol}
    </Link>
  );
}

async function Analysis({ requested }: { requested: string | null }) {
  const locale = await getLocale();
  const user = await requireUser(locale);
  const t = await getTranslations("Portfolio");
  await connection(); // prices are request-time data

  const [transactions, watchlist, timeZone] = await Promise.all([
    getTransactions(user.id, {}, 10_000),
    getWatchlist(user.id),
    getTimeZone(user.id),
  ]);
  const { rows } = holdingsFrom(transactions);
  const held = rows
    .filter((r) => r.asset.assetClass !== "cash" && !r.holding.quantity.isZero())
    .sort((a, b) => a.asset.symbol.localeCompare(b.asset.symbol));
  const heldIds = new Set(held.map((r) => r.asset.id));
  const watched = watchlist.filter((a) => !heldIds.has(a.id));
  const choices = [...held.map((r) => r.asset), ...watched];
  const selected = choices.find((a) => a.id === requested) ?? choices[0] ?? null;
  const known = choices.map((a) => `${a.assetClass}|${a.symbol}`);

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 className="text-2xl font-bold text-fg">{t("analysis.title")}</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">{t("analysis.intro")}</p>
      </div>
      <WatchlistSearch known={known} />
    </div>
  );

  if (!selected) {
    return (
      <div className="space-y-6">
        {header}
        <p className={card}>{t("analysis.empty")}</p>
      </div>
    );
  }

  const [priceAssets, { logos, missing }] = await Promise.all([getPriceAssets([selected.id]), getLogos([selected.id])]);
  if (missing.length > 0) after(() => fillLogos(missing));
  const price = priceAssets.length > 0 ? ((await getPricesForUser(priceAssets).catch(() => []))[0] ?? null) : null;
  const holding = held.find((r) => r.asset.id === selected.id)?.holding ?? null;
  const trades: ChartTrade[] = transactions
    .filter((tx) => tx.assetId === selected.id && (tx.type === "buy" || tx.type === "sell"))
    .map((tx) => ({ day: utcDay(tx.executedAt), type: tx.type as ChartTrade["type"] }));
  const [color] = brandColors([selected]);

  return (
    <div className="space-y-6">
      {header}

      <nav aria-label={t("analysis.pickLabel")} className="space-y-3">
        {held.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 shrink-0 text-xs font-medium tracking-wide text-muted uppercase">
              {t("analysis.yours")}
            </span>
            {held.map((r) => (
              <AssetChip key={r.asset.id} asset={r.asset} active={r.asset.id === selected.id} />
            ))}
          </div>
        )}
        {watched.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 shrink-0 text-xs font-medium tracking-wide text-muted uppercase">
              {t("analysis.watching")}
            </span>
            {watched.map((a) => (
              <span key={a.id} className="inline-flex items-center gap-0.5">
                <AssetChip asset={a} active={a.id === selected.id} />
                <form action={removeFromWatchlist.bind(null, a.id)}>
                  <button
                    type="submit"
                    aria-label={t("analysis.remove", { symbol: a.symbol })}
                    title={t("analysis.remove", { symbol: a.symbol })}
                    className="rounded-full p-1 text-muted hover:text-down"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </form>
              </span>
            ))}
          </div>
        )}
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AssetLogo url={logos[selected.id] ?? null} label={selected.symbol} color={color} size="md" />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-fg">{selected.name}</p>
            <p className="font-mono text-sm text-muted">
              {selected.symbol} · {t(`assetClasses.${selected.assetClass}`)}
            </p>
          </div>
        </div>
        {holding && (
          <Link
            href={`/portfolio/assets/${selected.id}`}
            className="inline-flex items-center gap-1 text-sm text-accent underline-offset-4 hover:underline"
          >
            {t("analysis.position")}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>

      <AssetChart
        key={selected.id}
        assetId={selected.id}
        symbol={selected.symbol}
        price={price?.price ?? null}
        avgCost={holding?.avgCost?.toFixed() ?? null}
        trades={trades}
        timeZone={timeZone ?? "UTC"}
      />
      <p className="text-xs text-muted">{t("analysis.disclaimer")}</p>
    </div>
  );
}
