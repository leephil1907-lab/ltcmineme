-- LTCMineMe core schema. All monetary values use fixed precision; ledger writes are server-only.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','finance','support','auditor')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  network text not null default 'litecoin-mainnet' check (network in ('litecoin-mainnet','litecoin-testnet')),
  address text not null,
  label text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique(network,address)
);

create table if not exists public.mining_contracts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  external_contract_ref text unique,
  name text not null,
  algorithm text not null default 'Scrypt' check (algorithm = 'Scrypt'),
  hashrate numeric(30,8) not null check (hashrate > 0),
  hashrate_unit text not null check (hashrate_unit in ('KH/s','MH/s','GH/s','TH/s')),
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'pending' check (status in ('pending','active','paused','completed','cancelled','failed')),
  principal_ltc numeric(30,12) check (principal_ltc >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mining_workers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  contract_id uuid references public.mining_contracts(id) on delete restrict,
  worker_name text not null,
  pool_worker_ref text,
  last_share_at timestamptz,
  accepted_shares bigint not null default 0 check (accepted_shares >= 0),
  rejected_shares bigint not null default 0 check (rejected_shares >= 0),
  hashrate numeric(30,8),
  observed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.ledger_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid references auth.users(id) on delete restrict,
  account_code text not null unique,
  asset text not null default 'LTC',
  account_type text not null check (account_type in ('asset','liability','revenue','expense','equity')),
  created_at timestamptz not null default now()
);

create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  transaction_ref uuid not null,
  account_id uuid not null references public.ledger_accounts(id) on delete restrict,
  user_id uuid references auth.users(id) on delete restrict,
  direction text not null check (direction in ('debit','credit')),
  amount numeric(30,12) not null check (amount > 0),
  asset text not null default 'LTC',
  event_type text not null check (event_type in ('deposit','payout','mining_reward','contract_purchase','fee','adjustment','reversal')),
  status text not null default 'pending' check (status in ('pending','posted','reversed')),
  external_txid text,
  idempotency_key text unique,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  posted_at timestamptz
);

create table if not exists public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  wallet_id uuid not null references public.wallets(id) on delete restrict,
  txid text not null unique,
  amount_ltc numeric(30,12) not null check (amount_ltc > 0),
  confirmations integer not null default 0 check (confirmations >= 0),
  required_confirmations integer not null default 6 check (required_confirmations > 0),
  status text not null default 'detected' check (status in ('detected','confirming','confirmed','orphaned','rejected')),
  first_seen_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  destination_address text not null,
  amount_ltc numeric(30,12) not null check (amount_ltc > 0),
  fee_ltc numeric(30,12) not null default 0 check (fee_ltc >= 0),
  status text not null default 'requested' check (status in ('requested','reviewing','approved','broadcasting','confirmed','rejected','failed')),
  txid text unique,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id),
  actor_role text,
  action text not null,
  target_type text,
  target_id text,
  request_id text,
  ip_hash text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists mining_contracts_user_created_idx on public.mining_contracts(user_id, created_at desc);
create index if not exists workers_user_idx on public.mining_workers(user_id);
create index if not exists ledger_user_created_idx on public.ledger_entries(user_id, created_at desc);
create index if not exists deposits_user_idx on public.deposits(user_id, first_seen_at desc);
create index if not exists payouts_user_idx on public.payouts(user_id, created_at desc);
create index if not exists audit_created_idx on public.audit_events(created_at desc);

alter table public.profiles enable row level security;
alter table public.admin_roles enable row level security;
alter table public.wallets enable row level security;
alter table public.mining_contracts enable row level security;
alter table public.mining_workers enable row level security;
alter table public.ledger_accounts enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.deposits enable row level security;
alter table public.payouts enable row level security;
alter table public.audit_events enable row level security;

create policy "profiles_select_self" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_update_self" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "wallets_select_self" on public.wallets for select to authenticated using ((select auth.uid()) = user_id);
create policy "contracts_select_self" on public.mining_contracts for select to authenticated using ((select auth.uid()) = user_id);
create policy "workers_select_self" on public.mining_workers for select to authenticated using ((select auth.uid()) = user_id);
create policy "ledger_accounts_select_self" on public.ledger_accounts for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "ledger_entries_select_self" on public.ledger_entries for select to authenticated using ((select auth.uid()) = user_id);
create policy "deposits_select_self" on public.deposits for select to authenticated using ((select auth.uid()) = user_id);
create policy "payouts_select_self" on public.payouts for select to authenticated using ((select auth.uid()) = user_id);

-- Admin membership and all financial writes are server-managed. No client policies exist for these operations.
revoke all on public.admin_roles from anon, authenticated;
revoke insert, update, delete on public.ledger_entries from anon, authenticated;
revoke insert, update, delete on public.deposits from anon, authenticated;
revoke insert, update, delete on public.payouts from anon, authenticated;
revoke insert, update, delete on public.mining_contracts from anon, authenticated;
revoke insert, update, delete on public.wallets from anon, authenticated;
revoke all on public.audit_events from anon, authenticated;
grant select on public.profiles, public.wallets, public.mining_contracts, public.mining_workers, public.ledger_accounts, public.ledger_entries, public.deposits, public.payouts to authenticated;
