-- Remove the duplicate payout history index and cover the offer foreign key.
drop index if exists public.payouts_user_created_idx;

create index if not exists mining_contracts_offer_id_idx
  on public.mining_contracts(offer_id);
