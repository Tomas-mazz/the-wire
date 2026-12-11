"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type MouseEventParams,
  type SeriesMarker,
  type Time,
} from "lightweight-charts";
import { priceChange, toDec } from "@/domain";
import { formatDate, formatPercent, formatQuantity, formatUsd } from "@/lib/format";
import { bone } from "./styles";

/** One day as /api/history?asset=…&span=long sends it (exact decimal text). */
interface Day {
  day: string;
  close: string;
  open?: string;
  high?: string;
  low?: string;
  volume?: string;
}

/** A buy or sell of the user, drawn as an arrow on the bar of its day. */
export interface ChartTrade {
  day: string;
  type: "buy" | "sell";
}

type Load = { status: "loading" } | { status: "error" } | { status: "ready"; days: Day[] };
type Mode = "candles" | "line";

const RANGES = [
  { key: "1m", days: 30 },
  { key: "3m", days: 90 },
  { key: "1y", days: 365 },
  { key: "all", days: Infinity },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

const HEIGHT = 380;
const DAY_MS = 86_400_000;

/** A color token from globals.css; the chart draws on a canvas, which can't read CSS classes. */
function token(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/** The chart's time of a crosshair event → "YYYY-MM-DD". */
function dayOf(time: Time | undefined): string | null {
  if (time === undefined) return null;
  if (typeof time === "string") return time;
  if (typeof time === "number") return new Date(time * 1000).toISOString().slice(0, 10);
  return `${time.year}-${String(time.month).padStart(2, "0")}-${String(time.day).padStart(2, "0")}`;
}

/** The first bar on or after `day` (a weekend trade lands on Monday), else the last bar. */
function barFor(days: readonly string[], day: string): string | undefined {
  return days.find((d) => d >= day) ?? days.at(-1);
}

const isCandle = (d: Day): d is Required<Day> =>
  d.open !== undefined && d.high !== undefined && d.low !== undefined && d.volume !== undefined;

/**
 * The asset page's chart (decision 136), drawn with TradingView's
 * Lightweight Charts: daily candles or a line, volume underneath, zoom with
 * the wheel or a pinch and drag to move. The user's buys and sells are
 * arrows and their average cost a dashed line. Prices are exact text until
 * here; floats are used only to draw.
 */
export default function AssetChart({
  assetId,
  symbol,
  price,
  avgCost,
  trades,
}: {
  assetId: string;
  symbol: string;
  /** Today's price (live), so the line ends now; null when there is none. */
  price: string | null;
  avgCost: string | null;
  trades: ChartTrade[];
}) {
  const t = useTranslations("Portfolio.asset.chart");
  const tr = useTranslations("Portfolio.dashboard.chart");
  const locale = useLocale();
  const box = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [mode, setMode] = useState<Mode>("candles");
  const [range, setRange] = useState<RangeKey>("3m");
  const [hover, setHover] = useState<Day | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/history?asset=${assetId}&span=long`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { closes: Day[] }) => {
        if (!cancelled) setLoad({ status: "ready", days: data.closes });
      })
      .catch(() => {
        if (!cancelled) setLoad({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [assetId]);

  const today = new Date().toISOString().slice(0, 10);
  const days = useMemo(() => {
    if (load.status !== "ready") return [];
    const list = [...load.days];
    // History ends yesterday; the line ends at today's price.
    if (price && list.at(-1)?.day !== today) list.push({ day: today, close: price });
    return list;
  }, [load, price, today]);
  const candles = useMemo(() => days.filter(isCandle), [days]);
  // Candles need open/high/low; a provider without them (or old rows) gives a line.
  const shownMode: Mode = mode === "candles" && candles.length >= 2 ? "candles" : "line";

  // Builds the chart again when the data or the type changes; the period only moves the view.
  useEffect(() => {
    const element = box.current;
    if (!element || days.length < 2) return;
    const colors = {
      bg: token("--color-surface", "#140f1f"),
      text: token("--color-muted", "#8a8a8a"),
      grid: token("--color-line", "#33204f"),
      up: token("--color-up", "#3dd68c"),
      down: token("--color-down", "#ff5c5c"),
      accent: token("--color-accent", "#b57cff"),
      fg: token("--color-fg", "#ffffff"),
    };
    const money = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
    const smallMoney = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 6 });

    const chart = createChart(element, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: colors.bg },
        textColor: colors.text,
        fontFamily: getComputedStyle(element).fontFamily,
        fontSize: 11,
      },
      grid: { vertLines: { color: `${colors.grid}66` }, horzLines: { color: `${colors.grid}66` } },
      rightPriceScale: { borderColor: colors.grid },
      timeScale: { borderColor: colors.grid, rightOffset: 3 },
      crosshair: { mode: CrosshairMode.Normal },
      localization: {
        locale,
        priceFormatter: (p: number) => (Math.abs(p) < 1 ? smallMoney : money).format(p),
      },
    });
    chartRef.current = chart;

    const main =
      shownMode === "candles"
        ? chart.addSeries(CandlestickSeries, {
            upColor: colors.up,
            downColor: colors.down,
            wickUpColor: colors.up,
            wickDownColor: colors.down,
            borderVisible: false,
          })
        : chart.addSeries(LineSeries, { color: colors.accent, lineWidth: 2 });
    if (shownMode === "candles") {
      main.setData(
        candles.map((d) => ({
          time: d.day,
          open: Number(d.open),
          high: Number(d.high),
          low: Number(d.low),
          close: Number(d.close),
        })),
      );
    } else {
      main.setData(days.map((d) => ({ time: d.day, value: Number(d.close) })));
    }

    if (candles.length >= 2) {
      // Volume sits in the bottom fifth, on its own scale, tinted like its candle.
      const volume = chart.addSeries(HistogramSeries, {
        priceScaleId: "volume",
        priceFormat: { type: "volume" },
        lastValueVisible: false,
        priceLineVisible: false,
      });
      chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
      main.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.25 } });
      volume.setData(
        candles.map((d) => ({
          time: d.day,
          value: Number(d.volume),
          color: `${Number(d.close) >= Number(d.open) ? colors.up : colors.down}55`,
        })),
      );
    }

    if (avgCost) {
      main.createPriceLine({
        price: Number(avgCost),
        color: colors.accent,
        lineStyle: LineStyle.Dashed,
        lineWidth: 1,
        axisLabelVisible: true,
        title: t("avgCost"),
      });
    }

    const barDays = (shownMode === "candles" ? candles : days).map((d) => d.day);
    const markers = new Map<string, SeriesMarker<Time>>();
    for (const trade of trades) {
      const bar = barFor(barDays, trade.day);
      if (!bar) continue;
      markers.set(`${bar}|${trade.type}`, {
        time: bar,
        position: trade.type === "buy" ? "belowBar" : "aboveBar",
        shape: trade.type === "buy" ? "arrowUp" : "arrowDown",
        color: trade.type === "buy" ? colors.accent : colors.fg,
        text: t(trade.type),
      });
    }
    createSeriesMarkers(
      main,
      [...markers.values()].sort((a, b) => String(a.time).localeCompare(String(b.time))),
    );

    const byDay = new Map(days.map((d) => [d.day, d]));
    const onMove = (param: MouseEventParams<Time>) => {
      const day = dayOf(param.time);
      setHover(day ? (byDay.get(day) ?? null) : null);
    };
    chart.subscribeCrosshairMove(onMove);

    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.remove();
      chartRef.current = null;
    };
  }, [days, candles, shownMode, avgCost, trades, locale, t]);

  const rangeDays = RANGES.find((r) => r.key === range)!.days;
  const startDay = Number.isFinite(rangeDays)
    ? new Date(Date.parse(`${today}T00:00:00Z`) - rangeDays * DAY_MS).toISOString().slice(0, 10)
    : null;

  useEffect(() => {
    const chart = chartRef.current;
    const last = days.at(-1)?.day;
    if (!chart || !last) return;
    if (startDay === null || startDay <= days[0].day) chart.timeScale().fitContent();
    else chart.timeScale().setVisibleRange({ from: startDay, to: last });
  }, [startDay, days, shownMode]);

  const shown = startDay === null ? days : days.filter((d) => d.day >= startDay);
  const change = priceChange(shown.map((d) => ({ close: toDec(d.close) })));
  const up = !change.change.isNegative();
  const head = hover ?? days.at(-1) ?? null;

  return (
    <section aria-labelledby="asset-chart-title" className="rounded-3xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="asset-chart-title" className="text-base font-semibold text-fg">
            {tr("assetTitle", { symbol })}
          </h3>
          {head && days.length >= 2 && (
            <>
              <p className="mt-1 font-mono text-2xl font-semibold text-fg">{formatUsd(head.close, locale)}</p>
              <p className="font-mono text-[13px]">
                {hover ? (
                  <span className="text-muted">
                    {formatDate(`${hover.day}T12:00:00Z`, locale, "UTC")}
                    {isCandle(hover) && (
                      <>
                        {" · "}
                        {t("legend", {
                          open: formatUsd(hover.open, locale),
                          high: formatUsd(hover.high, locale),
                          low: formatUsd(hover.low, locale),
                        })}
                        {" · "}
                        {t("volume", { volume: formatQuantity(toDec(hover.volume).toDecimalPlaces(0), locale) })}
                      </>
                    )}
                  </span>
                ) : (
                  <span style={{ color: up ? "var(--color-up)" : "var(--color-down)" }}>
                    {up ? "▲ +" : "▼ −"}
                    {formatUsd(change.change.abs(), locale)}
                    {change.changePct && ` (${formatPercent(change.changePct, locale)})`}{" "}
                    <span className="text-muted">· {tr(`rangeLong.${range}`)}</span>
                  </span>
                )}
              </p>
            </>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <div role="group" aria-label={t("type")} className="flex rounded-xl border border-line-strong p-0.5">
            {(["candles", "line"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={shownMode === m}
                onClick={() => setMode(m)}
                className={`rounded-[10px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  shownMode === m ? "bg-accent text-accent-ink" : "text-body hover:text-fg"
                }`}
              >
                {t(m)}
              </button>
            ))}
          </div>
          <div role="group" aria-label={tr("range")} className="flex rounded-xl border border-line-strong p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                aria-pressed={range === r.key}
                onClick={() => setRange(r.key)}
                className={`rounded-[10px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  range === r.key ? "bg-accent text-accent-ink" : "text-body hover:text-fg"
                }`}
              >
                {tr(`ranges.${r.key}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4" style={{ height: HEIGHT }}>
        {load.status === "loading" && (
          <div role="status" aria-label={tr("loading")} className={`${bone} h-full w-full rounded-xl`} />
        )}
        {load.status === "error" && <p className="text-sm text-muted">{tr("error")}</p>}
        {load.status === "ready" && days.length < 2 && <p className="text-sm text-muted">{tr("empty")}</p>}
        {/* Always mounted once ready, so the chart has a box to draw in. */}
        <div ref={box} className={load.status === "ready" && days.length >= 2 ? "h-full w-full" : "hidden"} />
      </div>
      <p className="mt-3 text-xs text-muted">
        {mode === "candles" && shownMode === "line" ? `${t("noCandles")} ` : ""}
        {t("hint")}
      </p>
    </section>
  );
}
