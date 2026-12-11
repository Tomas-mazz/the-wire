"use client";

import { toDec } from "@/domain";
import PerformanceChart from "./PerformanceChart";

/**
 * Price chart of one asset on its page (decision 134). It reuses the
 * dashboard's performance chart in asset mode; the server passes the
 * current price as a string, because Decimals can't cross to the browser.
 */
export default function AssetPriceChart({
  assetId,
  symbol,
  price,
}: {
  assetId: string;
  symbol: string;
  price: string | null;
}) {
  return (
    <PerformanceChart
      section="overview"
      selected={{ assetId, symbol }}
      onShowTotal={() => {}}
      liveTotal={null}
      livePrice={price === null ? null : toDec(price)}
      assetOnly
    />
  );
}
