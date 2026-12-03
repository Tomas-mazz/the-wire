import { describe, expect, it } from "vitest";
import { TAPE_CRYPTO, TAPE_STOCKS, tapeAssets, toTape } from "./tape";

describe("market tape", () => {
  it("lists every stock and coin once, with ids that keep the kind", () => {
    const assets = tapeAssets();
    expect(assets).toHaveLength(TAPE_STOCKS.length + TAPE_CRYPTO.length);
    expect(new Set(assets.map((a) => a.id)).size).toBe(assets.length);
    expect(assets.find((a) => a.id === "crypto:BTC")?.assetClass).toBe("crypto");
    expect(assets.find((a) => a.id === "stock:AAPL")?.assetClass).toBe("stock");
  });

  it("alternates stocks and coins and skips entries without a price", () => {
    const tape = toTape([
      { assetId: "crypto:ETH", price: "3000", dayChangePct: "-1.2", source: "binance" },
      { assetId: "stock:AAPL", price: "351.29", dayChangePct: "-0.77", source: "finnhub" },
      { assetId: "crypto:BTC", price: "91000", dayChangePct: "2", source: "binance" },
      { assetId: "stock:NVDA", price: "156.89", dayChangePct: null, source: "finnhub" },
    ]);
    expect(tape.map((q) => q.symbol)).toEqual(["AAPL", "BTC", "ETH", "NVDA"]);
    expect(tape[0]).toEqual({ symbol: "AAPL", kind: "stock", price: "351.29", dayChangePct: "-0.77" });
  });
});
