-- Withdrawal limits per plan.
--
-- A plan's daily withdrawal allowance is a term of the plan: the entry tier can
-- take a little out per day, higher tiers more. Nothing is hardcoded in the
-- application — the cap is read from the plan the customer actually holds.
--
-- `null` means "not stated for this plan": such a plan does not raise anyone's
-- limit, and the account falls back to PAYOUT_DEFAULT_DAILY_LTC on the API.
alter table public.market_offers
  add column if not exists daily_withdrawal_ltc numeric(30,12)
    check (daily_withdrawal_ltc is null or daily_withdrawal_ltc >= 0);

comment on column public.market_offers.daily_withdrawal_ltc is
  'Most LTC a holder of this plan may withdraw per UTC day. null = does not raise the limit.';

-- A contract must know which plan it came from, otherwise its allowance cannot
-- be looked up. Existing rows stay null and fall back to the base allowance.
alter table public.mining_contracts
  add column if not exists offer_id uuid references public.market_offers(id) on delete set null;

create index if not exists mining_contracts_offer_idx
  on public.mining_contracts(user_id, offer_id);

-- Withdrawal history is read per customer, newest first.
create index if not exists payouts_user_created_idx
  on public.payouts(user_id, created_at desc);
