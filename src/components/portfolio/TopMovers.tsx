"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toDec, type Dec } from "@/domain";
import { Link } from "@/i18n/navigation";
import { formatPercent, formatQuantity, formatUsd } from "@/lib/format";
import type { IntradayPoint } from "@/market-data/intraday";
import AssetLogo from "./AssetLogo";
import { brandColors } from "./brandColors";
import { referencePrice, sortByDayChange, sparkline } from "./movers";
import Private from "./Private";
import type { Section } from "./SummaryCards";

export interface MoverItem {
  assetId: string;
  symbol: string;
  name: string;
  assetClass: string;
  logoUrl: string | null;
  /** Live market price, or null while there is none. */
  price: Dec | null;
  /** Today's change in percent as the provider reports it (1.5 = +1.5 %). */
  dayChangePct: string | null;
  /** How much is held (decision 131); "Hide amounts" masks it. */
  quantity: Dec;
}

/** The cards ask for new day prices this often; the server decides when a provider is called. */
const REFRESH_MS = 5 * 60_000;
const CHART_W = 200;
const CHART_H = 64;

/**
 * "Top" cards of a section (decision 128): one card per open holding with
 * its logo, price, today's change and a small chart of the day, best day
 * first. Prices come live from the dashboard, so the order changes during
 * the day. The day's points come from /api/intraday; the live price is
 * added at the end of each line.
 */
export default function TopMovers({ section, items }: { section: Section; items: MoverItem[] }) {
  const t = useTranslations("Portfolio.movers");
  const [points, setPoints] = useState<Record<string, IntradayPoint[]>>({});
  const rowRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const colors = useMemo(() => {
    const list = brandColors(items);
    return new Map(items.map((item, i) => [item.assetId, list[i]]));
  }, [items]);
  const sorted = sortByDayChange(items);
  const idsKey = items
    .map((i) => i.assetId)
    .sort()
    .join(",");

  // Today's points: once on load, then every 5 minutes while the tab is visible.
  useEffect(() => {
    if (!idsKey) return;
    let stopped = false;
    async function load() {
      if (document.hidden || stopped) return;
      try {
        const response = await fetch(`/api/intraday?ids=${idsKey}`, { cache: "no-store" });
        if (response.status === 401) stopped = true;
        if (!response.ok) return;
        const body = (await response.json()) as { points: Record<string, IntradayPoint[]> };
        setPoints(body.points);
      } catch {
        // Offline: keep the lines we have.
      }
    }
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [idsKey]);

  // Show the arrows only when there is more to scroll that way.
  function updateEdges() {
    const row = rowRef.current;
    if (!row) return;
    setEdges({ start: row.scrollLeft <= 4, end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 4 });
  }
  useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [items.length]);

  function scroll(direction: 1 | -1) {
    const row = rowRef.current;
    if (row) row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: "smooth" });
  }

  if (items.length === 0) return null;
  const arrow =
    "absolute top-1/2 z-10 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-bg/90 text-fg backdrop-blur transition-colors hover:border-accent sm:flex";

  return (
    <section aria-labelledby="movers-title" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="movers-title" className="text-xl font-bold text-fg">
          {t(`title.${section}`)}
        </h2>
        <p className="text-xs text-muted">{t("order")}</p>
      </div>
      <div className="relative">
        {!edges.start && (
          <button type="button" onClick={() => scroll(-1)} aria-label={t("previous")} className={`${arrow} -left-3`}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
        )}
        {/* `relative` keeps the cards' absolute sr-only text inside this scroll box; otherwise it escapes and widens the page. */}
        <ul
          ref={rowRef}
          onScroll={updateEdges}
          className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {sorted.map((item) => (
            <MoverCard
              key={item.assetId}
              item={item}
              color={colors.get(item.assetId) ?? "#8b7aa8"}
              points={points[item.assetId]}
            />
          ))}
        </ul>
        {!edges.end && (
          <button type="button" onClick={() => scroll(1)} aria-label={t("next")} className={`${arrow} -right-3`}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}

function MoverCard({ item, color, points }: { item: MoverItem; color: string; points?: IntradayPoint[] }) {
  const t = useTranslations("Portfolio.movers");
  const locale = useLocale();
  const change = item.dayChangePct === null ? null : toDec(item.dayChangePct);
  const up = change === null || !change.isNegative();
  const tone = change === null || change.isZero() ? "muted" : up ? "up" : "down";

  // Floats only from here on, to place the line on the screen.
  const prices = (points ?? []).map((p) => Number(p.close));
  if (item.price && prices.length > 0) prices.push(item.price.toNumber());
  const reference = referencePrice(item.price, item.dayChangePct);
  const chart = sparkline(prices, reference ? reference.toNumber() : null, CHART_W, CHART_H);
  const stroke = `var(--color-${tone === "muted" ? "muted" : tone})`;
  const gradientId = `mover-fill-${item.assetId}`;

  return (
    <li className="glow-card flex w-[200px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-line bg-surface sm:w-[220px]">
      {/* The whole card opens the asset page (decision 135). */}
      <Link href={`/portfolio/assets/${item.assetId}`} className="flex flex-1 flex-col">
        <div className="space-y-3 p-4 pb-2">
          <div className="flex items-center gap-2.5">
            <AssetLogo url={item.logoUrl} label={item.symbol} color={color} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-fg">{item.name}</p>
              <p className="font-mono text-xs text-muted">{item.symbol}</p>
            </div>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold text-fg">{item.price ? formatUsd(item.price, locale) : "—"}</p>
            <p className="truncate text-xs text-muted">
              {t("held")}{" "}
              <Private>
                <span className="font-mono text-body">
                  {formatQuantity(item.quantity, locale)} {item.symbol}
                </span>
              </Private>
            </p>
          </div>
          {change !== null ? (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-xs ${
                tone === "up" ? "bg-up/10 text-up" : tone === "down" ? "bg-down/10 text-down" : "bg-line/40 text-muted"
              }`}
            >
              {up ? <ArrowUpRight size={13} aria-hidden="true" /> : <ArrowDownRight size={13} aria-hidden="true" />}
              {up ? "+" : "−"}
              {formatPercent(change.div(100), locale)}
              <span className="sr-only"> {t("today")}</span>
            </span>
          ) : (
            <span className="inline-block h-[22px]" />
          )}
        </div>
        <div className="mt-auto h-16" aria-hidden="true">
          {chart ? (
            <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} preserveAspectRatio="none" className="size-full">
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={stroke} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={chart.area} fill={`url(#${gradientId})`} />
              {chart.referenceY !== null && (
                <line
                  x1="0"
                  x2={CHART_W}
                  y1={chart.referenceY}
                  y2={chart.referenceY}
                  stroke="var(--color-muted)"
                  strokeOpacity="0.6"
                  strokeDasharray="3 3"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              <path d={chart.line} fill="none" stroke={stroke} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            </svg>
          ) : (
            <div className="mx-4 mt-8 border-t border-dashed border-line" />
          )}
        </div>
      </Link>
    </li>
  );
}
