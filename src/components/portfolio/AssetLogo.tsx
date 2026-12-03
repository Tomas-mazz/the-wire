"use client";

import { useState } from "react";

/**
 * A holding's logo in a circle (decision 127); without one (not looked up
 * yet, none found, or the image fails to load) the symbol's initial in its
 * brand color. Used by the allocation list and the "Top" cards.
 */
export default function AssetLogo({
  url,
  label,
  color,
  size = "sm",
}: {
  url: string | null;
  label: string;
  color: string;
  /** sm = 28 px (allocation list), md = 32 px (Top cards). */
  size?: "sm" | "md";
}) {
  const [broken, setBroken] = useState(false);
  const px = size === "md" ? 32 : 28;
  const box = size === "md" ? "size-8" : "size-7";
  if (url && !broken) {
    return (
      // A plain <img>: tiny remote logos from CoinGecko and Finnhub need no image optimization.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={px}
        height={px}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={`${box} shrink-0 rounded-full bg-white/5 object-contain`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`flex ${box} shrink-0 items-center justify-center rounded-full text-xs font-bold text-bg`}
      style={{ background: color }}
    >
      {label.charAt(0).toUpperCase()}
    </span>
  );
}
