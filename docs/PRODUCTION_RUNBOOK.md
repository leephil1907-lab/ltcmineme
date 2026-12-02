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

## Render service environment variables
Key values come from the Supabase dashboard → Settings → API Keys (the project's
legacy `anon` and `service_role` keys); they are intentionally not committed here.
The project URL is `https://rtnthgvztufppjotofdq.supabase.co`.

- `ltcmineme` (public site, static): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
  `VITE_API_BASE_URL` (the API service's URL). Vite inlines these at build time —
  after changing any of them, trigger a manual redeploy; editing env vars alone
  does not rebuild the bundle.
- `ltcmineme-api` (Node): the API configuration vars above. `CORS_ORIGINS` must
  list the exact public-site and admin origins, comma-separated. Leave
  `LTC_RPC_*`, `MINING_POOL_*` and `PAYOUT_PROVIDER_*` unset until verified
  providers exist — the API reports them as `not_configured` and answers 501
  rather than simulating anything.
- `ltcmineme-admin` (static): `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_ANON_KEY` — same build-time redeploy rule. The service-role key
  must never appear on either static service.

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
All six migrations in `supabase/migrations/` are applied to the dedicated
SilverHash Supabase project (eu-central-1) and verified against the live database:
all 11 core tables plus `market_offers` run with RLS enabled; `post_ledger_transaction`
is EXECUTE-granted to `service_role` only (anon and authenticated are denied at the
RPC layer); both immutability triggers (`ledger_entries_immutable`,
`ledger_transactions_immutable`) are live with a pinned-search-path guard function.
The posting function passed a rolled-back smoke test (zero residue): a balanced
two-entry posting commits with one transaction id; an identical-payload replay
returns the same id; a mutated-payload replay, an unbalanced posting, a
single-entry posting, a too-short idempotency key, and an unknown account reference
are all rejected. Anonymous REST access can read only published `market_offers`
rows and cannot insert.

Frontend wiring is complete: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set
on Vercel (production, preview, development) and the deployed bundle embeds the
catalog path with no mock/demo markers. The anon key is a public client value; the
service-role key stays server-side only. Remaining database work: an operator must
insert real plan inventory (hashrate, price, duration, slots) with the service role —
until then the marketplace honestly reports empty inventory. Set `SUPABASE_*` on the
API service when it is deployed.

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
1. ~~Configure a dedicated Supabase project and apply the migrations.~~ Done for the
   production SilverHash project — all six migrations applied and verified; apply the
   same sequence to any new environment.
2. Test RLS with anonymous, ordinary-user and admin accounts.
3. Connect and verify a synchronized Litecoin Core node, initially on testnet.
4. Select real Scrypt mining infrastructure and verify worker/share/reward attribution.
5. Implement deposit confirmation, contract lifecycle, payout approval, signing isolation and reconciliation.
6. Test idempotency, ledger balance, authorization, cross-account isolation, backups and restore.
7. Remove preview labels only after the mining and financial flows pass end-to-end tests.

## Verification
Run `npm run typecheck`, `npm run build`, `npm run check:server`, and `npm run build:admin`. Successful builds do not prove external provider connectivity or live mining.
