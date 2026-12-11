import { describe, expect, it } from "vitest";
import { binanceHourly, parseBinanceHourly, parseTiingoHourly, tiingoHourly } from "./hourly";
import { fakeFetch } from "./test-helpers";

const H0 = Date.parse("2026-12-10T08:00:00Z");
/** A 1-hour kline row like Binance sends it. */
const kline = (openTime: number, o: string, h: string, l: string, c: string, v: string) => [
  openTime,
  o,
  h,
  l,
  c,
  v,
  openTime + 3_599_999,
  "0",
  1,
  "0",
  "0",
  "0",
];

describe("parseBinanceHourly", () => {
  it("keeps every hour, the current one included, as exact text", () => {
    const body = [
      kline(H0, "91000.50000000", "91500.00000000", "90900.10000000", "91200.00000000", "12.50000000"),
      kline(H0 + 3_600_000, "91200", "91300", "91100", "91250.5", "3"),
    ];
    expect(parseBinanceHourly(body)).toEqual([
      { t: "2026-12-10T08:00:00.000Z", open: "91000.5", high: "91500", low: "90900.1", close: "91200", volume: "12.5" },
      { t: "2026-12-10T09:00:00.000Z", open: "91200", high: "91300", low: "91100", close: "91250.5", volume: "3" },
    ]);
  });

  it("skips rows with a broken field and anything that isn't a kline list", () => {
    expect(parseBinanceHourly([kline(H0, "1", "n/a", "1", "1", "1")])).toEqual([]);
    expect(parseBinanceHourly({ code: -1121 })).toEqual([]);
  });
});

describe("parseTiingoHourly", () => {
  it("reads IEX bars, sorts them and keeps a missing volume as 0", () => {
    const body = [
      { date: "2026-12-10T15:00:00.000Z", open: 341, high: 342.5, low: 340.25, close: 342, volume: 1200 },
      { date: "2026-12-10T14:00:00.000Z", open: 340, high: 341.2, low: 339.9, close: 341 },
    ];
    expect(parseTiingoHourly(body)).toEqual([
      { t: "2026-12-10T14:00:00.000Z", open: "340", high: "341.2", low: "339.9", close: "341", volume: "0" },
      { t: "2026-12-10T15:00:00.000Z", open: "341", high: "342.5", low: "340.25", close: "342", volume: "1200" },
    ]);
  });

  it("skips bars without a price", () => {
    expect(parseTiingoHourly([{ date: "2026-12-10T14:00:00.000Z", open: 1, high: 1, low: 1, close: 0 }])).toEqual([]);
    expect(parseTiingoHourly([{ date: "nope", open: 1, high: 1, low: 1, close: 1 }])).toEqual([]);
    expect(parseTiingoHourly({ detail: "Error" })).toEqual([]);
  });
});

describe("fetching hourly bars", () => {
  it("asks Binance for 1000 one-hour klines and treats an unknown pair as none", async () => {
    const { fetchImpl, calls } = fakeFetch([
      (url) => (url.includes("symbol=BTCUSDT") ? { body: [kline(H0, "1", "2", "0.5", "1.5", "10")] } : undefined),
      (url) => (url.includes("symbol=NOPEUSDT") ? { status: 400, body: { code: -1121 } } : undefined),
    ]);
    expect(await binanceHourly(fetchImpl, "BTCUSDT")).toHaveLength(1);
    expect(calls[0].url).toContain("interval=1h");
    expect(calls[0].url).toContain("limit=1000");
    expect(await binanceHourly(fetchImpl, "NOPEUSDT")).toEqual([]);
  });

  it("asks Tiingo IEX for 90 days of hourly bars with volume, key in the header", async () => {
    const now = Date.parse("2026-12-11T12:00:00Z");
    const { fetchImpl, calls } = fakeFetch([
      (url) => (url.includes("/AAPL/prices") ? { body: [{ date: "2026-12-10T14:00:00.000Z", open: 1, high: 2, low: 1, close: 2, volume: 5 }] } : undefined),
    ]);
    expect(await tiingoHourly(fetchImpl, "secret", "AAPL", now)).toHaveLength(1);
    expect(calls[0].url).toBe(
      "https://api.tiingo.com/iex/AAPL/prices?startDate=2026-09-12&resampleFreq=1hour&columns=open,high,low,close,volume",
    );
    expect(calls[0].headers.authorization).toBe("Token secret");
    expect(await tiingoHourly(fetchImpl, "secret", "ZZZZ", now)).toEqual([]);
  });
});
