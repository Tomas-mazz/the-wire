"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toDec } from "@/domain";
import { formatPercent, formatUsd } from "@/lib/format";
import type { TapeQuote } from "@/market-data/tape";

/** The tape asks for new prices this often (the server keeps them a minute). */
const REFRESH_MS = 60_000;
/** Seconds each entry takes to cross, so the speed stays the same however many there are. */
const SECONDS_PER_ENTRY = 4;

/**
 * Market tape at the bottom of the portfolio pages (decision 130): large US
 * stocks and the largest coins, with price and today's change, moving right
 * to left, as wide as the page content with faded ends. It sticks to the
 * bottom of the screen and settles above the site
 * footer at the end of the page. Hovering pauses it; when the computer asks
 * for less motion (Windows "Animation effects" off, "Reduce motion" on Mac)
 * it stands still and slides by hand, with the scrollbar hidden. Not tied to the user's holdings.
 */
export default function MarketTape() {
  const t = useTranslations("Portfolio.tape");
  const [quotes, setQuotes] = useState<TapeQuote[] | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let stopped = false;
    async function load() {
      if (document.hidden || stopped) return;
      try {
        const response = await fetch("/api/market-tape", { cache: "no-store" });
        if (response.status === 401) {
          stopped = true;
          setHidden(true);
          return;
        }
        if (!response.ok) return;
        const body = (await response.json()) as { quotes: TapeQuote[] };
        if (body.quotes.length > 0) setQuotes(body.quotes);
      } catch {
        // Offline: keep the last tape.
      }
    }
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  if (hidden) return null;

  return (
    // As wide as the page content (decision 130). The outer strip lets clicks through to the page.
    <div className="pointer-events-none sticky bottom-0 z-20 mx-auto w-full max-w-[1200px] px-4 pb-3 sm:px-6">
      <section
        aria-label={t("label")}
        // overflow-hidden + contain-paint: the moving list never widens the page.
        // The mask fades the prices in and out at both ends.
        className="group pointer-events-auto h-10 overflow-hidden rounded-xl border border-line bg-bg/90 backdrop-blur-md [contain:paint] [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)] motion-reduce:overflow-x-auto motion-reduce:[mask-image:none] motion-reduce:[scrollbar-width:none] motion-reduce:[&::-webkit-scrollbar]:hidden"
      >
        {quotes && (
          // The list is written twice and moved by half its width, so it loops without a jump.
          <div
            className="flex h-full w-max animate-ticker items-center group-hover:[animation-play-state:paused] motion-reduce:animate-none"
            style={{ animationDuration: `${quotes.length * SECONDS_PER_ENTRY}s` }}
          >
            <TapeList quotes={quotes} />
            <TapeList quotes={quotes} copy />
          </div>
        )}
      </section>
    </div>
  );
}

function TapeList({ quotes, copy = false }: { quotes: TapeQuote[]; copy?: boolean }) {
  const locale = useLocale();
  return (
    <ul className={`flex shrink-0 items-center ${copy ? "motion-reduce:hidden" : ""}`} aria-hidden={copy || undefined}>
      {quotes.map((q) => {
        const change = q.dayChangePct === null ? null : toDec(q.dayChangePct);
        const tone = change === null || change.isZero() ? "text-muted" : change.isPositive() ? "text-up" : "text-down";
        return (
          <li key={`${q.kind}:${q.symbol}`} className="flex items-center gap-2 px-4 font-mono text-xs whitespace-nowrap">
            <span className="font-semibold text-fg">{q.symbol}</span>
            <span className="text-body">{formatUsd(q.price, locale)}</span>
            {change !== null && (
              <span className={tone}>
                {change.isNegative() ? "▼ −" : "▲ +"}
                {formatPercent(change.div(100), locale)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
