import { toDec, type Dec } from "@/domain";

/*
 * Pure helpers for the "Top" cards (decision 128): their order and the
 * geometry of their small charts. Sorting compares exact decimals; floats
 * are used only to place points on the screen.
 */

/**
 * Best day first: by today's change in percent, highest to lowest. Holdings
 * without a change yet go last, then alphabetically so the order is stable.
 */
export function sortByDayChange<T extends { symbol: string; dayChangePct: string | null }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.dayChangePct === null || b.dayChangePct === null) {
      if (a.dayChangePct !== b.dayChangePct) return a.dayChangePct === null ? 1 : -1;
      return a.symbol.localeCompare(b.symbol);
    }
    return toDec(b.dayChangePct).comparedTo(toDec(a.dayChangePct)) || a.symbol.localeCompare(b.symbol);
  });
}

/**
 * The price the day's change is measured from (the dashed line):
 *
 *   reference = price / (1 + change% / 100)
 *
 * For stocks that is the previous close; for crypto, the price 24 hours ago.
 * Null when there is no change or it is −100 %.
 */
export function referencePrice(price: Dec | null, dayChangePct: string | null): Dec | null {
  if (price === null || dayChangePct === null) return null;
  const factor = toDec(dayChangePct).div(100).plus(1);
  return factor.isZero() ? null : price.div(factor);
}

export interface Sparkline {
  /** SVG path of the line. */
  line: string;
  /** SVG path of the area under the line, closed along the bottom. */
  area: string;
  /** Height of the reference line, or null when there is none. */
  referenceY: number | null;
}

/**
 * Points spread evenly across `width`, scaled so the lowest and highest of
 * the prices and the reference fill `height` (minus a small margin). Needs
 * at least two prices.
 */
export function sparkline(prices: readonly number[], reference: number | null, width: number, height: number): Sparkline | null {
  const values = prices.filter(Number.isFinite);
  if (values.length < 2) return null;
  const all = reference !== null && Number.isFinite(reference) ? [...values, reference] : values;
  const min = Math.min(...all);
  const max = Math.max(...all);
  const margin = height * 0.08;
  const span = max - min || 1;
  const y = (v: number) => margin + (1 - (v - min) / span) * (height - 2 * margin);
  const step = width / (values.length - 1);
  const coords = values.map((v, i) => `${(i * step).toFixed(1)},${y(v).toFixed(1)}`);
  const line = `M${coords.join("L")}`;
  return {
    line,
    area: `${line}L${width},${height}L0,${height}Z`,
    referenceY: all.length > values.length ? Number(y(reference!).toFixed(1)) : null,
  };
}
