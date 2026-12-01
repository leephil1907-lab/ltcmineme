-- Supporting indexes for foreign-key lookups.
create index if not exists admin_roles_created_by_idx on public.admin_roles(created_by);
create index if not exists audit_events_actor_idx on public.audit_events(actor_user_id);
create index if not exists deposits_wallet_idx on public.deposits(wallet_id);
create index if not exists ledger_accounts_owner_idx on public.ledger_accounts(owner_user_id);
create index if not exists ledger_entries_account_idx on public.ledger_entries(account_id);
create index if not exists mining_workers_contract_idx on public.mining_workers(contract_id);
create index if not exists payouts_reviewed_by_idx on public.payouts(reviewed_by);
create index if not exists wallets_user_id_idx on public.wallets(user_id);
alter function public.reject_ledger_mutation() set search_path = public, pg_temp;
