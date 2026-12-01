# SilverHash production runbook

## Services
- Public app: repository root, Vite build to `dist/`.
- API: `server/`, Node.js on Render.
- Admin: `admin/`, separate deployment; never bundled into the public app.
- Database: Supabase Postgres migrations in `supabase/migrations/`.

## API configuration
Set these on the API service:
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `CORS_ORIGINS` with the exact public and admin origins
- `LTC_RPC_URL`, `LTC_RPC_USER`, `LTC_RPC_PASSWORD`
- `MINING_POOL_API_URL`, `MINING_POOL_API_TOKEN`
- `PAYOUT_PROVIDER_URL`, `PAYOUT_PROVIDER_TOKEN`

Keep the service-role key and Litecoin RPC credentials server-side. Do not expose them through `VITE_` variables or public endpoints.

## Live public data endpoints (no auth, server-cached)
- `GET /api/v1/market` — LTC/USD snapshot (CoinPaprika → CoinGecko fallback), 60s cache.
- `GET /api/v1/network` — Litecoin chain stats (Blockchair: height, difficulty, hashrate, mempool, fees, nodes), 120s cache.
- `GET /api/v1/network/history?days=90` — price history (CoinGecko), 30min cache.

These exist so production traffic never burns the free public-API quotas per visitor.
On upstream failure the API serves the last good value flagged `stale: true`, or a 502 —
it never substitutes invented data. The web app prefers these endpoints when
`VITE_API_BASE_URL` is configured on the frontend and otherwise falls back to direct
public feeds (Blockchair / CoinPaprika / CoinGecko), each attributed in-product.

## Database gate status
Core + immutable-ledger migrations (`supabase/migrations/`) are written, hardened
(fingerprint idempotency, `security invoker` + pinned search_path, service-role-only
grants) and verified locally in the sequence above. Project provisioning via the API
was blocked by a Supabase organization quota error (the org reports 2/2 active free
projects while only one is listed — a stale counter on the provider side). As soon as
the dedicated project exists: apply every migration in filename order, verify RLS,
confirm `post_ledger_transaction` is granted to `service_role` only, then set
`SUPABASE_*` on the API service and `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` on
the frontend for the marketplace catalog and account gates.

## Admin configuration
Set `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` on the separate admin deployment. Grant admin access only through `public.admin_roles`; profile metadata is not an authorization source.

## Database
Apply migrations in order:
1. `20261201170000_ltcmineme_core.sql`
2. `20261201200000_ledger_posting.sql`
3. `20261202210000_security_indexes.sql`
4. `20261202220000_ledger_validation_fix.sql`
5. `20261202230000_ledger_fingerprint_guard.sql` (no-op on fresh installs; repairs databases provisioned before the fingerprint hardening)
6. `20261202240000_market_offers.sql` (operator-configured marketplace inventory; RLS: public reads published rows only, writes service-role only)

The ledger posting function validates balanced debit/credit entries, enforces idempotency, and records immutable ledger entries. Financial writes must call it server-side using the service role. Reversals must be new transactions, not edits to posted entries.

## API routes
- `GET /healthz` — process health.
- `GET /api/v1/status` — public provider/configuration status.
- `GET /api/v1/me` — authenticated identity.
- `GET /api/v1/overview` — authenticated, RLS-scoped account records.
- `GET /api/admin/summary` — active admin role required.

Deposit creation, contract purchases, reward posting, withdrawals and payout broadcasting remain disabled until their verified provider and approval workflows are implemented.

## Go-live requirements
1. Configure a dedicated Supabase project and apply both migrations.
2. Test RLS with anonymous, ordinary-user and admin accounts.
3. Connect and verify a synchronized Litecoin Core node, initially on testnet.
4. Select real Scrypt mining infrastructure and verify worker/share/reward attribution.
5. Implement deposit confirmation, contract lifecycle, payout approval, signing isolation and reconciliation.
6. Test idempotency, ledger balance, authorization, cross-account isolation, backups and restore.
7. Remove preview labels only after the mining and financial flows pass end-to-end tests.

## Verification
Run `npm run typecheck`, `npm run build`, `npm run check:server`, and `npm run build:admin`. Successful builds do not prove external provider connectivity or live mining.
