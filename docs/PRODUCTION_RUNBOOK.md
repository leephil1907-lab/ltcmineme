# LTCMineMe production runbook

## Current boundary
The customer-facing Vite app remains a labelled preview until it is wired to authenticated API responses. Never interpret its existing example balances, contracts, hashrate, uptime or reward chart as live data. No mining revenue or payout should be advertised before independently verified Scrypt hashpower and a working settlement path exist.

## Services
- Public web: existing Vite app, deployed from repository root to a static host.
- Private API: `server/`, Node 20+, separate Render web service.
- Private admin: `admin/`, separate static service/build and preferably a dedicated admin hostname. It is not part of the public app build or navigation.
- Database: Supabase Postgres with the migration in `supabase/migrations/`.

## Required API environment
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server secret only; never a VITE_ variable)
- `CORS_ORIGINS` (comma-separated exact public/admin origins)
- `LTC_RPC_URL`, `LTC_RPC_USER`, `LTC_RPC_PASSWORD` (private network endpoint; never expose RPC to the internet)
- `MINING_POOL_API_URL`, `MINING_POOL_API_TOKEN` (only after selecting and validating a real pool adapter)
- `PAYOUT_PROVIDER_URL`, `PAYOUT_PROVIDER_TOKEN` (only after a provider and reconciliation workflow are approved)

## Required admin build environment
- `VITE_API_BASE_URL`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

The admin UI authenticates through Supabase Auth and then asks the API to verify an active row in `public.admin_roles`. User-editable profile metadata is not used for authorization. The service-role key exists only in the API environment. Admin membership must be provisioned out-of-band by the project owner.

## Database and ledger controls
Apply the migration only after creating/selecting the LTCMineMe Supabase project and reviewing the quoted plan cost. All money uses `numeric(30,12)`; never use JavaScript floating-point arithmetic for balances or settlement. Financial events must be idempotent and double-entry balanced in a database transaction. Client roles have read-only access to their own records; all financial writes and admin membership changes are server-side. Add immutable ledger enforcement, reconciliation jobs, backups, retention and security-advisor review before accepting deposits.

## Mining and chain integrations
Litecoin Core RPC is called only server-side. Keep RPC on a private network, restrict credentials, and use a fully synchronized mainnet node before validating mainnet deposits or broadcasting payouts. The pool adapter is intentionally not hard-coded: choose a pool implementation, validate its API and share/reward semantics, then implement its adapter. A pool backend does not provide hashpower; cloud contracts require owned or leased Scrypt capacity and auditable allocation.

## Go-live gates
1. Select and fund the Supabase project; apply migration; verify RLS with anon, authenticated, owner and admin test accounts.
2. Provision separate API and admin Render services. Set exact CORS origins and secrets; do not use placeholder secrets.
3. Connect a synchronized Litecoin Core node and validate address/transaction confirmation handling on testnet first.
4. Select real pool infrastructure; test accepted/rejected shares, worker identity, reward attribution and pool outages.
5. Implement atomic double-entry ledger posting, idempotency, payout approval, signing isolation, broadcast and confirmation reconciliation.
6. Test authorization denial, cross-account access, rate limits, audit logs, backup restore and dependency/security scans.
7. Only then remove preview labels and enable customer deposits/contracts.

## Verification
Run `npm run typecheck`, `npm run build`, and `npm run check:server` from the repository root. Run the admin build from `admin/`. Run `npm run check` from `server/`. A passing frontend build does not prove provider connectivity or real mining.
