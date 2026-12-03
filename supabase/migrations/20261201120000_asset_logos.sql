-- Logos for the allocation list (decision 127): CoinGecko's coin image for
-- crypto, Finnhub's company logo for stocks and ETFs. Looked up once per
-- asset by the server (secret-key client, which skips RLS) and shared by
-- every user, like the price caches.
--   null: not looked up yet
--   '':   looked up, no logo found (the app shows the symbol's initial)
alter table public.assets
  add column logo_url text check (logo_url = '' or (logo_url ~ '^https://' and length(logo_url) <= 500));
