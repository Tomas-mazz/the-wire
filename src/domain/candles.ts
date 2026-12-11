import { Dec } from "./decimal";

/** One candle as exact decimal text; `day` is the UTC day it starts ("2026-12-07"). */
export interface DayCandle {
  day: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
}

/** The Monday (UTC) of the week a day belongs to. */
export function weekStart(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  const sinceMonday = (date.getUTCDay() + 6) % 7; // Sunday = 6
  date.setUTCDate(date.getUTCDate() - sinceMonday);
  return date.toISOString().slice(0, 10);
}

/**
 * Daily candles → weekly candles (decision 138), weeks starting on Monday
 * (UTC), sorted by day. For each week:
 *
 *   open   = open of its first day
 *   close  = close of its last day
 *   high   = highest high,  low = lowest low
 *   volume = sum of the days' volumes
 *
 * Stocks have no weekend candles, so their weeks run Monday to Friday; the
 * current week is partial until it ends.
 */
export function weeklyCandles(days: readonly DayCandle[]): DayCandle[] {
  const sorted = [...days].sort((a, b) => a.day.localeCompare(b.day));
  const weeks: DayCandle[] = [];
  let high = new Dec(0);
  let low = new Dec(0);
  let volume = new Dec(0);
  for (const d of sorted) {
    const start = weekStart(d.day);
    const current = weeks.at(-1);
    if (!current || current.day !== start) {
      high = new Dec(d.high);
      low = new Dec(d.low);
      volume = new Dec(d.volume);
      weeks.push({ ...d, day: start });
      continue;
    }
    if (high.lt(d.high)) high = new Dec(d.high);
    if (low.gt(d.low)) low = new Dec(d.low);
    volume = volume.plus(d.volume);
    weeks[weeks.length - 1] = {
      day: start,
      open: current.open,
      high: high.toFixed(),
      low: low.toFixed(),
      close: d.close,
      volume: volume.toFixed(),
    };
  }
  return weeks;
}
