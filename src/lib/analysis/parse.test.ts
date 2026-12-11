import { describe, expect, it } from "vitest";
import { parseWatchCandidate } from "./parse";

describe("parseWatchCandidate", () => {
  it("accepts a search result and tidies it", () => {
    expect(
      parseWatchCandidate({ symbol: " sol ", name: " Solana ", assetClass: "crypto", providerRefs: { coingecko: "solana" } }),
    ).toEqual({ symbol: "SOL", name: "Solana", assetClass: "crypto", providerRefs: { coingecko: "solana" } });
  });

  it("drops unknown or odd provider ids but keeps the asset", () => {
    expect(
      parseWatchCandidate({
        symbol: "AAPL",
        name: "Apple Inc",
        assetClass: "stock",
        providerRefs: { finnhub: "AAPL", evil: "x", coingecko: "has spaces" },
      })?.providerRefs,
    ).toEqual({ finnhub: "AAPL" });
    expect(parseWatchCandidate({ symbol: "VOO", name: "Vanguard S&P 500", assetClass: "etf" })?.providerRefs).toEqual({});
  });

  it("refuses anything that isn't a stock, ETF or coin with a plain symbol and a name", () => {
    expect(parseWatchCandidate(null)).toBeNull();
    expect(parseWatchCandidate("AAPL")).toBeNull();
    expect(parseWatchCandidate({ symbol: "USD", name: "US Dollar", assetClass: "cash" })).toBeNull();
    expect(parseWatchCandidate({ symbol: "A B", name: "Spaces", assetClass: "stock" })).toBeNull();
    expect(parseWatchCandidate({ symbol: "AAPL", name: "", assetClass: "stock" })).toBeNull();
    expect(parseWatchCandidate({ symbol: "AAPL", name: "x".repeat(121), assetClass: "stock" })).toBeNull();
  });
});
