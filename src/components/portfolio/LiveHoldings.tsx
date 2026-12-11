"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { allocation, dayChange, Dec, summarize, toDec, valuePosition, type Position } from "@/domain";
import { isStale } from "@/market-data/freshness";
import { Link } from "@/i18n/navigation";
import { formatAge, formatPercent, formatQuantity, formatUsd } from "@/lib/format";
import { buildSummary, type SummaryItem } from "@/lib/portfolio/summary";
import type { PriceSnapshot } from "@/lib/prices/types";
import AllocationDonut from "./AllocationDonut";
import ManualPriceEditor from "./ManualPriceEditor";
import PerformanceChart from "./PerformanceChart";
import Private from "./Private";
import ShareSummary from "./ShareSummary";
import SummaryCards, { type DashboardInfo, type Mode, type ValuedRow } from "./SummaryCards";
import TopMovers from "./TopMovers";
import { useLivePrices } from "./useLivePrices";
import { tdNumber, th } from "./styles";

/** One holding as plain text, so it can travel from the server to the browser. */
export interface LiveHoldingRow {
  assetId: string;
  symbol: string;
  name: string;
  assetClass: "stock" | "etf" | "crypto";
  quantity: string;
  costBasis: string;
  avgCost: string | null;
  realized: string;
  income: string;
  fees: string;
  invested: string;
  /** Logo for the allocation list, or null to show the initial (decision 127). */
  logoUrl?: string | null;
}

interface Props {
  rows: LiveHoldingRow[];
  initialPrices: PriceSnapshot[];
  /** Binance pair per crypto asset id, for the live stream. */
  livePairs: Record<string, string>;
  /** Server time of the first render, so server and browser agree on "stale". */
  renderedAt: number;
  /** Set on the section pages: shows the summary cards and the donut. */
  dashboard?: DashboardInfo;
  /** Title shown between the donut and the table. */
  heading?: React.ReactNode;
}

function toPosition(row: LiveHoldingRow): Position {
  return {
    quantity: toDec(row.quantity),
    costBasis: toDec(row.costBasis),
    avgCost: row.avgCost === null ? null : toDec(row.avgCost),
    realized: toDec(row.realized),
    income: toDec(row.income),
    fees: toDec(row.fees),
    invested: toDec(row.invested),
  };
}

/** Signed money or percent: "+"/"−" plus an arrow, never color alone (STYLE.md). */
function Signed({ value, children }: { value: Dec; children: React.ReactNode }) {
  if (value.isZero()) return <span className="text-muted">{children}</span>;
  const up = value.isPositive();
  return (
    <span className={up ? "text-up" : "text-down"}>
      {up ? "▲ +" : "▼ −"}
      {children}
    </span>
  );
}

/**
 * Holdings with live prices (useLivePrices). In a section (Overview, Crypto,
 * Stocks) the summary cards and the allocation donut sit above the table
 * and move with the same prices (M6).
 * All math goes through src/domain with decimal.js; rounding happens only
 * in the formatters.
 */
export default function LiveHoldings({ rows, initialPrices, livePairs, renderedAt, dashboard, heading }: Props) {
  const t = useTranslations("Portfolio");
  const locale = useLocale();
  const pricedIds = useMemo(() => rows.map((r) => r.assetId), [rows]);
  const { prices, setPrices, now, live } = useLivePrices(pricedIds, initialPrices, livePairs, renderedAt);
  const [editing, setEditing] = useState<string | null>(null);
  // "Now / Total" of the P/L cards; the section summary follows it (decisions 93 and 109: Total first).
  const [mode, setMode] = useState<Mode>("total");
  // Holding picked in the allocation list for the chart (decision 116); null = the section's total.
  const [chartAsset, setChartAsset] = useState<string | null>(null);

  /** After saving or removing a manual price. */
  function applyManual(assetId: string, price: PriceSnapshot | null) {
    setEditing(null);
    setPrices((current) => {
      const next = { ...current };
      if (price) next[assetId] = price;
      else if (next[assetId]?.source === "manual") delete next[assetId];
      return next;
    });
  }

  const valued = rows.map((row) => {
    const price = prices[row.assetId] ?? null;
    return { row, price, position: valuePosition(toPosition(row), price?.price ?? null) };
  });
  const open = valued.filter((v) => !v.position.quantity.isZero());
  const chartRow = open.find((v) => v.row.assetId === chartAsset) ?? null;
  const shares = allocation(valued.map((v) => v.position));
  const totals = summarize(valued.map((v) => v.position));
  const sorted = valued
    .map((v, i) => ({ ...v, share: shares[i] }))
    .sort(
      (a, b) =>
        Number(b.position.quantity.isZero() ? 0 : 1) - Number(a.position.quantity.isZero() ? 0 : 1) ||
        (b.position.marketValue ?? b.position.costBasis).comparedTo(a.position.marketValue ?? a.position.costBasis) ||
        a.row.symbol.localeCompare(b.row.symbol),
    );

  // "Copy summary" texts (decision 101).
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(now);
  const dayLine = (items: ValuedRow[]) => {
    const day = dayChange(
      items.map((v) => ({
        quantity: v.position.quantity,
        lastPrice: v.position.lastPrice,
        dayChangePct: v.price?.dayChangePct ?? null,
      })),
    );
    return { label: t("share.today"), pct: day.counted > 0 ? day.changePct : null, amount: day.change };
  };
  const sectionSummary = (withAmounts: boolean) =>
    buildSummary({
      title: t(`share.title.${dashboard?.section ?? "overview"}`),
      date,
      lines: [
        mode === "now"
          ? { label: t("share.now"), pct: totals.unrealizedPct, amount: totals.unrealized }
          : { label: t("share.total"), pct: totals.totalPnlPct, amount: totals.totalPnl },
        dayLine(open),
      ],
      items: sorted
        .filter((v) => !v.position.quantity.isZero())
        .map((v): SummaryItem => ({ symbol: v.row.symbol, pct: v.position.unrealizedPct, amount: v.position.unrealized })),
      withAmounts,
      locale,
      footer: "The Wire",
    });
  const assetSummary = (v: ValuedRow) => (withAmounts: boolean) =>
    buildSummary({
      title: `${v.row.symbol} · ${v.row.name}`,
      date,
      lines: [{ label: t("share.now"), pct: v.position.unrealizedPct, amount: v.position.unrealized }, dayLine([v])],
      items: [],
      withAmounts,
      locale,
      footer: "The Wire",
    });

  return (
    <div className="space-y-3">
      {dashboard && (
        <div className="mb-10 space-y-3">
          {open.some((v) => v.position.unrealizedPct !== null) && (
            <div className="flex justify-end">
              <ShareSummary variant="button" label={t("share.sectionButton")} build={sectionSummary} />
            </div>
          )}
          <SummaryCards info={dashboard} valued={valued} totals={totals} mode={mode} onModeChange={setMode} />
          {/* Chart on the left, allocation on the right, a bit smaller (decision 116). */}
          <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
            <PerformanceChart
              section={dashboard.section}
              selected={chartRow ? { assetId: chartRow.row.assetId, symbol: chartRow.row.symbol } : null}
              onShowTotal={() => setChartAsset(null)}
              liveTotal={open.length > 0 ? totals.marketValue : null}
              livePrice={chartRow?.position.lastPrice ?? null}
            />
            <AllocationDonut
              selected={chartRow ? chartAsset : null}
              onSelect={setChartAsset}
              slices={open
                .filter((v) => v.position.marketValue !== null)
                .map((v) => ({
                  assetId: v.row.assetId,
                  symbol: v.row.symbol,
                  name: v.row.name,
                  assetClass: v.row.assetClass,
                  value: v.position.marketValue!,
                  price: v.position.lastPrice,
                  dayChangePct: v.price?.dayChangePct ?? null,
                  logoUrl: v.row.logoUrl ?? null,
                  quantity: v.position.quantity,
                }))}
            />
          </div>
          {/* Today's best and worst first, below the chart (decision 128). */}
          <TopMovers
            section={dashboard.section}
            items={open.map((v) => ({
              assetId: v.row.assetId,
              symbol: v.row.symbol,
              name: v.row.name,
              assetClass: v.row.assetClass,
              logoUrl: v.row.logoUrl ?? null,
              price: v.position.lastPrice,
              dayChangePct: v.price?.dayChangePct ?? null,
              quantity: v.position.quantity,
            }))}
          />
        </div>
      )}
      {heading}
      <p className="flex items-center gap-2 text-xs text-muted" aria-live="polite">
        {live ? (
          <>
            <span className="size-2 rounded-full bg-up shadow-[0_0_8px_var(--color-up)]" aria-hidden="true" />
            {t("overview.live")}
          </>
        ) : (
          t("overview.polling")
        )}
      </p>

      <div className="relative overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-line bg-surface">
            <tr>
              <th scope="col" className={th}>{t("holdings.asset")}</th>
              <th scope="col" className={`${th} text-right`}>{t("holdings.quantity")}</th>
              <th scope="col" className={`${th} text-right`}>{t("holdings.avgCost")}</th>
              <th scope="col" className={`${th} text-right`}>{t("holdings.price")}</th>
              <th scope="col" className={`${th} text-right`}>{t("holdings.value")}</th>
              <th scope="col" className={`${th} text-right`}>{t("holdings.unrealized")}</th>
              <th scope="col" className={`${th} text-right`}>{t("holdings.allocation")}</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((item) => {
              const { row, price, position, share } = item;
              const closed = position.quantity.isZero();
              const manual = price?.source === "manual";
              // A manual price is the user's own figure, so it is never "out of date".
              const stale = price !== null && !manual && isStale(price.asOf, now);
              const linkButton = "text-xs text-accent underline-offset-4 hover:underline";
              return (
                <tr key={row.assetId} className={`border-b border-line last:border-0 ${closed ? "opacity-60" : ""}`}>
                  <th scope="row" className="px-3 py-3 text-left font-normal">
                    {/* Symbol and name open the asset page (decision 135). */}
                    <Link href={`/portfolio/assets/${row.assetId}`} className="group/asset">
                      <span className="font-mono font-semibold text-accent group-hover/asset:underline">{row.symbol}</span>
                      <span className="ml-2 text-muted group-hover/asset:text-fg">{row.name}</span>
                    </Link>
                    <span className="ml-2 text-xs text-muted">
                      · {t(`assetClasses.${row.assetClass}`)}
                      {closed && ` · ${t("holdings.closed")}`}
                    </span>
                    {!closed && position.unrealizedPct && (
                      <ShareSummary
                        variant="icon"
                        label={t("share.assetLabel", { symbol: row.symbol })}
                        build={assetSummary(item)}
                      />
                    )}
                  </th>
                  <td className={tdNumber}>
                    <Private>{formatQuantity(position.quantity, locale)}</Private>
                  </td>
                  <td className={tdNumber}>{position.avgCost ? formatUsd(position.avgCost, locale) : "—"}</td>
                  <td className={tdNumber}>
                    {editing === row.assetId ? (
                      <ManualPriceEditor
                        assetId={row.assetId}
                        symbol={row.symbol}
                        current={manual ? price!.price : null}
                        onDone={(p) => applyManual(row.assetId, p)}
                        onCancel={() => setEditing(null)}
                      />
                    ) : price ? (
                      <>
                        <span className={stale ? "text-muted" : undefined}>{formatUsd(price.price, locale)}</span>
                        <span className="block text-xs">
                          {manual ? (
                            <span className="text-muted" title={t("holdings.manualHint")}>
                              ✎ {t("holdings.manual", { age: formatAge(price.asOf, now, locale) })} ·{" "}
                              <button type="button" onClick={() => setEditing(row.assetId)} className={linkButton}>
                                {t("holdings.editPrice")}
                              </button>
                            </span>
                          ) : stale ? (
                            <span className="text-muted" title={t("holdings.staleHint")}>
                              ⚠ {t("holdings.stale", { age: formatAge(price.asOf, now, locale) })}
                            </span>
                          ) : price.dayChangePct !== null ? (
                            <Signed value={toDec(price.dayChangePct)}>
                              {formatPercent(toDec(price.dayChangePct).div(100), locale)}
                              <span className="text-muted"> · {t("holdings.day")}</span>
                            </Signed>
                          ) : null}
                        </span>
                      </>
                    ) : closed ? (
                      "—"
                    ) : (
                      <>
                        <span className="text-muted">{t("holdings.noPrice")}</span>
                        <button
                          type="button"
                          onClick={() => setEditing(row.assetId)}
                          aria-label={t("holdings.setPriceLabel", { symbol: row.symbol })}
                          className={`${linkButton} block w-full text-right`}
                        >
                          {t("holdings.setPrice")}
                        </button>
                      </>
                    )}
                  </td>
                  <td className={tdNumber}>
                    {position.marketValue && !closed ? <Private>{formatUsd(position.marketValue, locale)}</Private> : "—"}
                  </td>
                  <td className={tdNumber}>
                    {position.unrealized && !closed ? (
                      <>
                        <Private>
                          <Signed value={position.unrealized}>{formatUsd(position.unrealized.abs(), locale)}</Signed>
                        </Private>
                        {position.unrealizedPct && (
                          <span className="block text-xs">
                            <Signed value={position.unrealizedPct}>{formatPercent(position.unrealizedPct, locale)}</Signed>
                          </span>
                        )}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={tdNumber}>{share && !closed ? formatPercent(share, locale) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
          {open.length > 0 && (
            <tfoot className="border-t border-line bg-surface">
              <tr>
                <th scope="row" colSpan={4} className="px-3 py-3 text-left font-semibold text-fg">
                  {t("holdings.total")}
                </th>
                <td className={`${tdNumber} font-semibold text-fg`}>
                  <Private>{formatUsd(totals.marketValue, locale)}</Private>
                </td>
                <td className={tdNumber}>
                  <Private>
                    <Signed value={totals.unrealized}>{formatUsd(totals.unrealized.abs(), locale)}</Signed>
                  </Private>
                  {totals.unrealizedPct && (
                    <span className="block text-xs">
                      <Signed value={totals.unrealizedPct}>{formatPercent(totals.unrealizedPct, locale)}</Signed>
                    </span>
                  )}
                </td>
                <td className={tdNumber}>{totals.marketValue.isZero() ? "—" : formatPercent("1", locale)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <p className="text-sm text-body">
        {/* Each amount is its own element so "Hide amounts" can mask it. */}
        {(
          [
            ["realized", totals.realized],
            ["income", totals.income],
            ["totalPnl", totals.totalPnl],
          ] as const
        ).map(([key, value], i) => (
          <span key={key}>
            {i > 0 && " · "}
            {t(`overview.summaryParts.${key}`)}{" "}
            <Private>
              {value.isNegative() ? "−" : ""}
              {formatUsd(value.abs(), locale)}
            </Private>
          </span>
        ))}
      </p>
      {totals.missingPrice > 0 && (
        <p className="text-sm text-muted">{t("overview.missingPrices", { count: totals.missingPrice })}</p>
      )}
      <p className="text-xs text-muted">
        {t.rich("overview.sources", {
          coingecko: (chunks) => (
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="text-accent hover:underline">
              {chunks}
            </a>
          ),
        })}
      </p>
    </div>
  );
}
