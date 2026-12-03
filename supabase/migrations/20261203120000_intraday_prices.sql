-- Today's prices for the small charts of the "Top" cards (decision 129).
-- Shared by every user, like latest_prices and price_history: signed-in users
-- read them, and only the server writes them with the secret key (which skips
-- RLS), so one provider call serves everyone and Tiingo's free limits hold.

create table public.intraday_prices (
  asset_id uuid primary key references public.assets (id) on delete cascade,
  -- [{ "t": "2026-12-01T14:30:00.000Z", "close": "353.12" }, …] oldest first;
  -- prices are JSON strings so they stay exact decimals.
  points jsonb not null default '[]'::jsonb check (jsonb_typeof(points) = 'array'),
  source text not null check (length(source) between 1 and 40),
  fetched_at timestamptz not null
);

alter table public.intraday_prices enable row level security;

create policy "Signed-in users can read intraday prices"
  on public.intraday_prices for select to authenticated
  using (true);

-- Data API grants: read-only for signed-in users, nothing for visitors.
revoke all on public.intraday_prices from anon, authenticated;
grant select on public.intraday_prices to authenticated;
