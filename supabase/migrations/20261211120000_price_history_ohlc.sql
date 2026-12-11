-- Candles on the asset page (decision 136): each saved day keeps its open,
-- high, low and volume next to the close. Rows saved before this have only
-- the close, so the columns are nullable.
alter table public.price_history
  add column open numeric check (open >= 0),
  add column high numeric check (high >= 0),
  add column low numeric check (low >= 0),
  add column volume numeric check (volume >= 0);

-- Forget when each asset was last synced, so the next view asks the
-- providers once more for the whole range and fills the new columns.
-- The closes stay; they are only overwritten with the same values.
delete from public.price_history_sync;
