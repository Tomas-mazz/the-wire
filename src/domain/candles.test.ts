import { describe, expect, it } from "vitest";
import { weeklyCandles, weekStart, type DayCandle } from "./candles";

const day = (d: string, open: string, high: string, low: string, close: string, volume: string): DayCandle => ({
  day: d,
  open,
  high,
  low,
  close,
  volume,
});

describe("weekStart", () => {
  it("gives the Monday of the week, with Sunday closing the week", () => {
    expect(weekStart("2026-12-07")).toBe("2026-12-07"); // Monday
    expect(weekStart("2026-12-10")).toBe("2026-12-07"); // Thursday
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // Sunday
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
    expect(weekStart("2027-01-01")).toBe("2026-12-28"); // across the new year
  });
});

describe("weeklyCandles", () => {
  it("takes the first open, last close, extreme high and low, and adds the volume", () => {
    const weeks = weeklyCandles([
      day("2026-12-09", "102", "110", "101", "108", "5.5"),
      day("2026-12-07", "100", "105", "99.5", "103", "10"),
      day("2026-12-13", "108", "109", "95", "97", "2.25"),
      day("2026-12-14", "97", "99", "96", "98", "1"),
    ]);
    expect(weeks).toEqual([
      day("2026-12-07", "100", "110", "95", "97", "17.75"),
      day("2026-12-14", "97", "99", "96", "98", "1"),
    ]);
  });

  it("keeps a stock week that has only weekdays, and an empty list stays empty", () => {
    expect(weeklyCandles([day("2026-12-11", "50", "51", "49", "50.5", "100")])).toEqual([
      day("2026-12-07", "50", "51", "49", "50.5", "100"),
    ]);
    expect(weeklyCandles([])).toEqual([]);
  });
});
