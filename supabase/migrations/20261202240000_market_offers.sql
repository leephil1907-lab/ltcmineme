-- Operator-configured contract inventory for the public marketplace.
-- Integrity rule: no plans, prices, equipment claims or availability counts
-- exist unless an operator inserts them. The storefront reads this table at
-- runtime and renders an honest empty state when it is empty.

create table if not exists public.market_offers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier text,
  hashrate_gh numeric(18,4) check (hashrate_gh is null or hashrate_gh > 0),
  duration_days integer check (duration_days is null or duration_days > 0),
  price_usd numeric(14,2) check (price_usd is null or price_usd > 0),
  maintenance_per_gh_day_usd numeric(14,6) check (maintenance_per_gh_day_usd is null or maintenance_per_gh_day_usd >= 0),
  equipment text,
  location text,
  available_slots integer check (available_slots is null or available_slots >= 0),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint market_offers_name_not_blank check (length(trim(name)) > 0)
);

comment on table public.market_offers is
  'Published contract inventory. Rows appear on the public marketplace only while published = true.';

alter table public.market_offers enable row level security;

-- Public storefront (anon key) and signed-in users may read published offers
-- only. Every write path is service-role (admin API / operator tooling);
-- clients can never insert, update or delete inventory directly.
drop policy if exists market_offers_public_read on public.market_offers;
create policy market_offers_public_read on public.market_offers
  for select to anon, authenticated
  using (published = true);

revoke all on public.market_offers from anon, authenticated;
grant select on public.market_offers to anon, authenticated;
grant all on public.market_offers to service_role;

-- Fresh-install safety: the immutable-ledger guards from earlier migrations
-- must also cover accidental direct writes to this table from the database
-- layer if operator tooling is ever misconfigured. Inventory corrections are
-- expected (unlike ledger entries), so this table intentionally has no
-- immutability trigger — only RLS and service-role gating.