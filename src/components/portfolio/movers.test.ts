import { describe, expect, it } from "vitest";
import { toDec } from "@/domain";
import { referencePrice, sortByDayChange, sparkline } from "./movers";

describe("sortByDayChange", () => {
  it("puts the best day first and holdings without a change last", () => {
    const sorted = sortByDayChange([
      { symbol: "AAPL", dayChangePct: "-0.77" },
      { symbol: "ZZZ", dayChangePct: null },
      { symbol: "NVDA", dayChangePct: "2.84" },
      { symbol: "AAA", dayChangePct: null },
      { symbol: "MSFT", dayChangePct: "-2.36" },
      { symbol: "META", dayChangePct: "2.84" },
    ]);
    expect(sorted.map((s) => s.symbol)).toEqual(["META", "NVDA", "AAPL", "MSFT", "AAA", "ZZZ"]);
  });

  it("compares exact decimals, not text", () => {
    const sorted = sortByDayChange([
      { symbol: "A", dayChangePct: "9.5" },
      { symbol: "B", dayChangePct: "10.1" },
    ]);
    expect(sorted[0].symbol).toBe("B");
  });
});

describe("referencePrice", () => {
  it("undoes the day's change: 110 after +10 % started at 100", () => {
    expect(referencePrice(toDec("110"), "10")?.toFixed()).toBe("100");
    expect(referencePrice(toDec("90"), "-10")?.toFixed()).toBe("100");
  });

  it("is null without a price, without a change, or at −100 %", () => {
    expect(referencePrice(null, "1")).toBeNull();
    expect(referencePrice(toDec("1"), null)).toBeNull();
    expect(referencePrice(toDec("0"), "-100")).toBeNull();
  });
});

describe("sparkline", () => {
  it("spreads points across the width and puts the highest price at the top", () => {
    const s = sparkline([1, 3, 2], null, 100, 50)!;
    expect(s.line).toBe("M0.0,46.0L50.0,4.0L100.0,25.0");
    expect(s.area.endsWith("L100,50L0,50Z")).toBe(true);
    expect(s.referenceY).toBeNull();
  });

  it("includes the reference in the scale", () => {
    const s = sparkline([2, 3], 1, 100, 50)!;
    expect(s.referenceY).toBe(46);
  });

  it("needs two prices and survives a flat line", () => {
    expect(sparkline([1], null, 100, 50)).toBeNull();
    expect(sparkline([5, 5], null, 100, 50)?.line).toBe("M0.0,46.0L100.0,46.0");
  });
});
