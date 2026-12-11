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
  type UTCTimestamp,
} from "lightweight-charts";
import { priceChange, toDec } from "@/domain";
import { weekStart } from "@/domain/candles";
import { formatDate, formatPercent, formatQuantity, formatUsd } from "@/lib/format";
import { bone } from "./styles";

/** One day or week as /api/history?asset=… sends it (exact decimal text). */
interface Day {
  day: string;
  close: string;
  open?: string;
  high?: string;
  low?: string;
  volume?: string;
}

/** One hour as /api/history?asset=…&tf=1h sends it; `t` is the hour's start (ISO, UTC). */
interface Hour {
  t: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
}

/**
 * One bar on the chart, whatever the time frame. `key` is its day
 * ("YYYY-MM-DD", the Monday for weeks) or, for hours, the ISO start;
 * `ms` its start in UTC; `time` what the chart is given.
 */
interface Bar extends Omit<Day, "day"> {
  key: string;
  day: string;
  ms: number;
  time: Time;
}

/** A buy or sell of the user, drawn as an arrow on the bar of its day. */
export interface ChartTrade {
  day: string;
  type: "buy" | "sell";
}

type Load = { status: "loading" } | { status: "error" } | { status: "ready"; bars: Bar[] };
type Mode = "candles" | "line";
type Frame = "1h" | "1d" | "1w";
type RangeKey = "1w" | "1m" | "3m" | "1y" | "all";

const FRAMES: readonly Frame[] = ["1h", "1d", "1w"];
const RANGE_DAYS: Record<RangeKey, number> = {
  "1w": 7,
  "1m": 30,
  "3m": 90,
  "1y": 365,
  all: Infinity,
};
/** The periods each time frame offers, the first being the default view. */
const FRAME_RANGES: Record<Frame, readonly RangeKey[]> = {
  "1h": ["1w", "1m", "all"],
  "1d": ["3m", "1m", "1y", "all"],
  "1w": ["all", "1y"],
};
const ORDERED: readonly RangeKey[] = ["1w", "1m", "3m", "1y", "all"];

const HEIGHT = 380;
const DAY_MS = 86_400_000;

/**
 * Seconds to add to a UTC time so the chart, which labels times as UTC,
 * shows the hour in the user's time zone (the library's own advice).
 */
function zoneShift(ms: number, parts: Intl.DateTimeFormat): number {
  const p = Object.fromEntries(parts.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((asUtc - ms) / 1000);
}

/** The API's answer → chart bars, oldest first, with strictly rising times. */
function toBars(frame: Frame, body: { closes?: Day[]; bars?: Hour[] }, timeZone: string): Bar[] {
  if (frame !== "1h") {
    return (body.closes ?? []).map((d) => ({
      ...d,
      key: d.day,
      ms: Date.parse(`${d.day}T00:00:00Z`),
      time: d.day,
    }));
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const bars: Bar[] = [];
  let last = -Infinity;
  for (const h of body.bars ?? []) {
    const ms = Date.parse(h.t);
    const time = ms / 1000 + zoneShift(ms, parts);
    if (time <= last) continue; // the repeated hour when the clocks go back
    last = time;
    bars.push({
      ...h,
      key: h.t,
      day: h.t.slice(0, 10),
      ms,
      time: time as UTCTimestamp,
    });
  }
  return bars;
}

/** A crosshair time → the key of the bar under it. */
function keyOfTime(time: Time | undefined): string | null {
  if (time === undefined) return null;
  if (typeof time === "number") return String(time);
  return dayOf(time);
}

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

/**
 * The bar a trade of `day` is drawn on: its week, or the first day (or hour)
 * on or after it (a weekend trade lands on Monday), else the last bar.
 * Trades from before the first bar are not drawn.
 */
function barFor(bars: readonly Bar[], frame: Frame, day: string): Bar | undefined {
  const first = bars[0];
  if (!first) return undefined;
  const target = frame === "1w" ? weekStart(day) : day;
  if (target < first.day) return undefined;
  return bars.find((b) => b.day >= target) ?? bars.at(-1);
}

type Candle = Bar & Required<Pick<Bar, "open" | "high" | "low" | "volume">>;
const isCandle = (b: Bar): b is Candle =>
  b.open !== undefined && b.high !== undefined && b.low !== undefined && b.volume !== undefined;

/**
 * The asset page's and Analysis tab's chart (decisions 136 and 138), drawn
 * with TradingView's Lightweight Charts: hourly, daily or weekly candles or
 * a line, volume underneath, zoom with the wheel or a pinch and drag to
 * move. Hours are shown in the user's time zone. The user's buys and sells are
 * arrows and their average cost a dashed line. Prices are exact text until
 * here; floats are used only to draw.
 */
export default function AssetChart({
  assetId,
  symbol,
  price,
  avgCost,
  trades,
  timeZone,
}: {
  assetId: string;
  symbol: string;
  /** Today's price (live), so the line ends now; null when there is none. */
  price: string | null;
  avgCost: string | null;
  trades: ChartTrade[];
  /** The user's time zone (IANA), for the hours of hourly candles. */
  timeZone: string;
}) {
  const t = useTranslations("Portfolio.asset.chart");
  const tr = useTranslations("Portfolio.dashboard.chart");
  const locale = useLocale();
  const box = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [mode, setMode] = useState<Mode>("candles");
  const [frame, setFrame] = useState<Frame>("1d");
  const [range, setRange] = useState<RangeKey>(FRAME_RANGES["1d"][0]);
  const [hover, setHover] = useState<Bar | null>(null);

  useEffect(() => {
    let cancelled = false;
    const query = frame === "1d" ? "span=long" : `tf=${frame}`;
    fetch(`/api/history?asset=${assetId}&${query}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { closes?: Day[]; bars?: Hour[] }) => {
        if (!cancelled) setLoad({ status: "ready", bars: toBars(frame, data, timeZone) });
      })
      .catch(() => {
        if (!cancelled) setLoad({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [assetId, frame, timeZone]);

  /** Another time frame: show the bone while it loads and reset the period to its default. */
  function pickFrame(next: Frame) {
    if (next === frame) return;
    setFrame(next);
    setRange(FRAME_RANGES[next][0]);
    setLoad({ status: "loading" });
    setHover(null);
  }

  const today = new Date().toISOString().slice(0, 10);
  const days = useMemo(() => {
    if (load.status !== "ready") return [];
    const list = [...load.bars];
    // Daily history ends yesterday; the line ends at today's price.
    if (frame === "1d" && price && list.at(-1)?.day !== today) {
      list.push({
        key: today,
        day: today,
        ms: Date.parse(`${today}T00:00:00Z`),
        time: today,
        close: price,
      });
    }
    return list;
  }, [load, price, today, frame]);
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
    const money = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    });
    const smallMoney = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 6,
    });

    const chart = createChart(element, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: colors.bg },
        textColor: colors.text,
        fontFamily: getComputedStyle(element).fontFamily,
        fontSize: 11,
      },
      grid: {
        vertLines: { color: `${colors.grid}66` },
        horzLines: { color: `${colors.grid}66` },
      },
      rightPriceScale: { borderColor: colors.grid },
      timeScale: {
        borderColor: colors.grid,
        rightOffset: 3,
        timeVisible: frame === "1h",
        secondsVisible: false,
      },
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
          time: d.time,
          open: Number(d.open),
          high: Number(d.high),
          low: Number(d.low),
          close: Number(d.close),
        })),
      );
    } else {
      main.setData(days.map((d) => ({ time: d.time, value: Number(d.close) })));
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
          time: d.time,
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

    const drawn = shownMode === "candles" ? candles : days;
    const markers = new Map<string, { ms: number; marker: SeriesMarker<Time> }>();
    for (const trade of trades) {
      const bar = barFor(drawn, frame, trade.day);
      if (!bar) continue;
      markers.set(`${bar.key}|${trade.type}`, {
        ms: bar.ms,
        marker: {
          time: bar.time,
          position: trade.type === "buy" ? "belowBar" : "aboveBar",
          shape: trade.type === "buy" ? "arrowUp" : "arrowDown",
          color: trade.type === "buy" ? colors.accent : colors.fg,
          text: t(trade.type),
        },
      });
    }
    createSeriesMarkers(
      main,
      [...markers.values()].sort((a, b) => a.ms - b.ms).map((m) => m.marker),
    );

    const byTime = new Map(days.map((d) => [String(d.time), d]));
    const onMove = (param: MouseEventParams<Time>) => {
      const key = keyOfTime(param.time);
      setHover(key ? (byTime.get(key) ?? null) : null);
    };
    chart.subscribeCrosshairMove(onMove);

    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.remove();
      chartRef.current = null;
    };
  }, [days, candles, shownMode, avgCost, trades, locale, t, frame]);

  // The period counts back from the last bar (now, or the last market hour).
  const rangeDays = RANGE_DAYS[range];
  const lastMs = days.at(-1)?.ms;
  const startMs = Number.isFinite(rangeDays) && lastMs !== undefined ? lastMs - rangeDays * DAY_MS : null;

  useEffect(() => {
    const chart = chartRef.current;
    const last = days.at(-1);
    if (!chart || !last) return;
    const from = startMs === null ? undefined : days.find((d) => d.ms >= startMs);
    if (!from || from === days[0]) chart.timeScale().fitContent();
    else chart.timeScale().setVisibleRange({ from: from.time, to: last.time });
  }, [startMs, days, shownMode]);

  const shown = startMs === null ? days : days.filter((d) => d.ms >= startMs);
  const hourFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone,
      }),
    [locale, timeZone],
  );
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
                    {frame === "1h"
                      ? hourFormat.format(new Date(hover.ms))
                      : frame === "1w"
                        ? t("weekOf", {
                            date: formatDate(`${hover.day}T12:00:00Z`, locale, "UTC"),
                          })
                        : formatDate(`${hover.day}T12:00:00Z`, locale, "UTC")}
                    {isCandle(hover) && (
                      <>
                        {" · "}
                        {t("legend", {
                          open: formatUsd(hover.open, locale),
                          high: formatUsd(hover.high, locale),
                          low: formatUsd(hover.low, locale),
                        })}
                        {" · "}
                        {t("volume", {
                          volume: formatQuantity(toDec(hover.volume).toDecimalPlaces(0), locale),
                        })}
                      </>
                    )}
                  </span>
                ) : (
                  <span
                    style={{
                      color: up ? "var(--color-up)" : "var(--color-down)",
                    }}
                  >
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
          <div role="group" aria-label={t("frame")} className="flex rounded-xl border border-line-strong p-0.5">
            {FRAMES.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={frame === f}
                onClick={() => pickFrame(f)}
                className={`rounded-[10px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  frame === f ? "bg-accent text-accent-ink" : "text-body hover:text-fg"
                }`}
              >
                {t(`frames.${f}`)}
              </button>
            ))}
          </div>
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
            {ORDERED.filter((r) => FRAME_RANGES[frame].includes(r)).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={range === r}
                onClick={() => setRange(r)}
                className={`rounded-[10px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  range === r ? "bg-accent text-accent-ink" : "text-body hover:text-fg"
                }`}
              >
                {tr(`ranges.${r}`)}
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
        {load.status === "ready" && days.length < 2 && (
          <p className="text-sm text-muted">{frame === "1d" ? tr("empty") : t("noData")}</p>
        )}
        {/* Always mounted once ready, so the chart has a box to draw in. */}
        <div ref={box} className={load.status === "ready" && days.length >= 2 ? "h-full w-full" : "hidden"} />
      </div>
      <p className="mt-3 text-xs text-muted">
        {mode === "candles" && shownMode === "line" ? `${t("noCandles")} ` : ""}
        {frame === "1h" ? `${t("hourlyNote")} ` : ""}
        {t("hint")}
      </p>
    </section>
  );
}
