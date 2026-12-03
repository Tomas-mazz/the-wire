import { describe, expect, it } from "vitest";
import {
  binanceIntraday,
  intradayMaxAgeMs,
  parseBinanceIntraday,
  parseTiingoIntraday,
  tiingoIntraday,
  usMarketMaybeOpen,
} from "./intraday";
import { fakeFetch } from "./test-helpers";

const MIN = 60_000;
const T0 = Date.parse("2026-12-02T10:00:00Z");
const kline = (openTime: number, close: string) => [openTime, "1", "1", "1", close, "10", openTime + 15 * MIN - 1];

describe("parseBinanceIntraday", () => {
  it("keeps every candle's close as exact text, the last one included", () => {
    expect(parseBinanceIntraday([kline(T0, "91000.50000000"), kline(T0 + 15 * MIN, "91010.00000000")])).toEqual([
      { t: "2026-12-02T10:00:00.000Z", close: "91000.5" },
      { t: "2026-12-02T10:15:00.000Z", close: "91010" },
    ]);
  });

  it("skips malformed rows", () => {
    expect(parseBinanceIntraday([["x"], kline(T0, "-1"), kline(T0, "abc"), null])).toEqual([]);
    expect(parseBinanceIntraday({ code: -1121 })).toEqual([]);
  });
});

describe("parseTiingoIntraday", () => {
  it("keeps only the last session, oldest first", () => {
    const body = [
      { date: "2026-12-01T20:45:00.000Z", close: 351.2 },
      { date: "2026-11-30T14:30:00.000Z", close: 356.68 },
      { date: "2026-12-01T14:30:00.000Z", close: 353 },
      { date: "2026-12-01T14:45:00.000Z", close: 0 },
      { date: "nope", close: 1 },
    ];
    expect(parseTiingoIntraday(body)).toEqual([
      { t: "2026-12-01T14:30:00.000Z", close: "353" },
      { t: "2026-12-01T20:45:00.000Z", close: "351.2" },
    ]);
  });

  it("gives nothing for an empty or unexpected body", () => {
    expect(parseTiingoIntraday([])).toEqual([]);
    expect(parseTiingoIntraday({ detail: "Not found." })).toEqual([]);
  });
});

describe("fetchers", () => {
  it("asks Binance for 96 fifteen-minute candles and treats an unknown pair as none", async () => {
    const { fetchImpl, calls } = fakeFetch([
      (url) => (url.includes("BTCUSDT") ? { body: [kline(T0, "1")] } : undefined),
      (url) => (url.includes("NOPEUSDT") ? { status: 400, body: { code: -1121 } } : undefined),
    ]);
    expect(await binanceIntraday(fetchImpl, "BTCUSDT")).toHaveLength(1);
    expect(calls[0].url).toContain("interval=15m&limit=96");
    expect(await binanceIntraday(fetchImpl, "NOPEUSDT")).toEqual([]);
  });

  it("asks Tiingo for the last six days with the key in a header", async () => {
    const { fetchImpl, calls } = fakeFetch([
      (url) => (url.includes("/iex/BRK-B/") ? { body: [{ date: "2026-12-01T15:00:00.000Z", close: 500 }] } : undefined),
    ]);
    expect(await tiingoIntraday(fetchImpl, "k", "BRK.B", T0)).toEqual([{ t: "2026-12-01T15:00:00.000Z", close: "500" }]);
    expect(calls[0].url).toContain("startDate=2026-11-26&resampleFreq=15min&columns=close");
    expect(calls[0].headers.authorization).toBe("Token k");
    expect(await tiingoIntraday(fetchImpl, "k", "ZZZZ", T0)).toEqual([]);
  });
});

describe("refresh times", () => {
  it("knows when the US market may be open", () => {
    expect(usMarketMaybeOpen(Date.parse("2026-12-02T15:00:00Z"))).toBe(true); // Wednesday
    expect(usMarketMaybeOpen(Date.parse("2026-12-02T12:59:00Z"))).toBe(false);
    expect(usMarketMaybeOpen(Date.parse("2026-12-02T21:31:00Z"))).toBe(false);
    expect(usMarketMaybeOpen(Date.parse("2026-12-05T15:00:00Z"))).toBe(false); // Saturday
  });

  it("keeps crypto 15 minutes and stocks 30 minutes open or 6 hours closed", () => {
    const open = Date.parse("2026-12-02T15:00:00Z");
    const closed = Date.parse("2026-12-02T23:00:00Z");
    expect(intradayMaxAgeMs("crypto", closed)).toBe(15 * MIN);
    expect(intradayMaxAgeMs("stock", open)).toBe(30 * MIN);
    expect(intradayMaxAgeMs("etf", closed)).toBe(360 * MIN);
  });
});
