-- Watchlist for the Analysis tab (decision 139): assets a user wants to
-- chart without holding them. One row per user and asset; the asset itself
-- lives in the shared catalogue (public.assets).
create table public.watchlist (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, asset_id)
);

alter table public.watchlist enable row level security;

create policy "Users can read their own watchlist"
  on public.watchlist for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add to their own watchlist"
  on public.watchlist for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can remove from their own watchlist"
  on public.watchlist for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Data API grants: signed-in users only (RLS above narrows them per row).
revoke all on public.watchlist from anon, authenticated;
grant select, insert, delete on public.watchlist to authenticated;
