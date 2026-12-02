-- Track the chain depth and the moment a broadcast payout is confirmed.
alter table public.payouts
  add column if not exists confirmations integer not null default 0 check (confirmations >= 0),
  add column if not exists confirmed_at timestamptz;

create index if not exists payouts_broadcasting_idx
  on public.payouts(status, updated_at)
  where status = 'broadcasting' and txid is not null;
