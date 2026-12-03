import { describe, expect, it } from "vitest";
import { coinLogos, parseCoinImages, parseStockLogo, stockLogo } from "./logos";
import { fakeFetch } from "./test-helpers";

describe("parseCoinImages", () => {
  it("maps coin ids to https images and skips anything else", () => {
    const images = parseCoinImages([
      { id: "bitcoin", image: "https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png" },
      { id: "plain", image: "http://example.com/x.png" },
      { id: "broken", image: "not a url" },
      { id: "missing" },
    ]);
    expect([...images]).toEqual([["bitcoin", "https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png"]]);
    expect(parseCoinImages({ error: "rate limited" }).size).toBe(0);
  });
});

describe("coinLogos", () => {
  it("asks for every id at once and sends the Demo key", async () => {
    const { fetchImpl, calls } = fakeFetch([
      (url) =>
        url.includes("/coins/markets")
          ? { body: [{ id: "solana", image: "https://coin-images.coingecko.com/sol.png" }] }
          : undefined,
    ]);
    const images = await coinLogos(fetchImpl, "demo-key", ["solana", "bitcoin", "solana"]);
    expect(images.get("solana")).toBe("https://coin-images.coingecko.com/sol.png");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain("ids=solana,bitcoin");
    expect(calls[0].headers["x-cg-demo-api-key"]).toBe("demo-key");
  });
});

describe("stock logos", () => {
  it("reads the profile's logo, or none for an unknown symbol", () => {
    expect(parseStockLogo({ ticker: "NVDA", logo: "https://static2.finnhub.io/logo.png" })).toBe(
      "https://static2.finnhub.io/logo.png",
    );
    expect(parseStockLogo({})).toBeNull();
    expect(parseStockLogo({ logo: "" })).toBeNull();
  });

  it("treats a plan-limited symbol (403) as no logo", async () => {
    const { fetchImpl } = fakeFetch([
      (url) => (url.includes("symbol=NVDA") ? { body: { logo: "https://static2.finnhub.io/nvda.png" } } : undefined),
      (url) => (url.includes("symbol=XYZ") ? { status: 403, body: { error: "You don't have access" } } : undefined),
    ]);
    expect(await stockLogo(fetchImpl, "key", "NVDA")).toBe("https://static2.finnhub.io/nvda.png");
    expect(await stockLogo(fetchImpl, "key", "XYZ")).toBeNull();
  });
});
