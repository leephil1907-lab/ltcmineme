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

Render is the deployment target for all three services. The repository's `render.yaml` defines the public static site, Node API, and separate admin static site. There is no Vercel deployment target.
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
All seven migrations in `supabase/migrations/` are applied to the dedicated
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

Frontend wiring must be completed on Render: set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_API_BASE_URL` on the Render static-site service, then redeploy. The deployed bundle must embed the catalog path with no mock/demo markers. The anon key is a public client value; the
service-role key stays server-side only. Remaining database work: an operator must
insert real plan inventory (hashrate, price, duration, slots) with the service role —
until then the marketplace honestly reports empty inventory. Set `SUPABASE_*` on the
API service when it is deployed.

## Authentication & email links
Email + password accounts run on Supabase Auth (email confirmation required —
`mailer_autoconfirm: false`). The web app ships sign-in, sign-up, forgot-password
and reset screens (`#/login`, `#/signup`, `#/forgot`, `#/reset`); the console at
`#/app/*` is gated behind a real session.

Server-side configuration, verified empirically on 2026-12-02:
- **Site URL** is the production origin (the production Render static-site URL (set after the Render service is created)). It was
  `http://localhost:3000` before — that is what would have sent every confirmation
  link to localhost. Update it again when the permanent domain is decided.
- **Redirect allow-list** (stored comma-separated):
  `https://*.onrender.com/**,http://localhost:3000/**,http://localhost:5173/**`
  The Management API strips newline separators (they concatenate entries and break
  matching), and bare `https://host` entries (no `/**`) poison the whole list —
  keep the `/**` pattern form only.
- **Frontend redirect value** is `window.location.origin + '/'` (trailing slash):
  `/**` patterns match `https://host/` but not the bare origin.
- **Verified by following real generated links**: the signup confirmation link
  redirects to the production URL with `#access_token=…&type=signup` (never
  localhost); a disallowed redirect (`evil.example.com`) falls back to the Site
  URL; allowed `*.onrender.com` wildcards are honoured. Test users were deleted
  after each probe — zero residue.
- **Signup provisioning**: the `on_auth_user_created` trigger creates the
  `profiles` row automatically (security definer, pinned search_path); verified
  by creating a user through the admin API and observing the row, then deleting
  the user (cascade removed the profile).

⚠️ **Mail deliverability gate**: the project uses Supabase's built-in email
service with `rate_limit_email_sent: 2` — roughly two auth emails per hour.
That is a development ceiling, not a production one: real users signing up
would stop receiving confirmation mail after the second person. Configure
custom SMTP (Resend, Brevo, SendGrid, Postmark…) in Authentication → Emails
before onboarding users; the app's error messaging already surfaces provider
rate limits honestly.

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
7. `20261203000000_auth_signup_profile.sql` (signup provisioning trigger: every `auth.users` insert creates the matching `profiles` row; adds `profiles_insert_self` policy)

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
   production SilverHash project — all seven migrations applied and verified; apply the
   same sequence to any new environment.
2. Test RLS with anonymous, ordinary-user and admin accounts.
3. Connect and verify a synchronized Litecoin Core node, initially on testnet.
4. Select real Scrypt mining infrastructure and verify worker/share/reward attribution.
5. Implement deposit confirmation, contract lifecycle, payout approval, signing isolation and reconciliation.
6. Test idempotency, ledger balance, authorization, cross-account isolation, backups and restore.
7. Remove preview labels only after the mining and financial flows pass end-to-end tests.

## Deposit watcher
`server/deposits/watcher.mjs` reconciles `public.deposits` with chain state and posts
confirmed deposits to the ledger exactly once. It is off unless explicitly switched on —
a missing credential leaves it disabled rather than half-configured.

Enable on the API service:
- `DEPOSIT_WATCHER_ENABLED=true`
- `LTC_RPC_URL`, `LTC_RPC_USER`, `LTC_RPC_PASSWORD` (start on `litecoin-testnet`)
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- optional: `DEPOSIT_REQUIRED_CONFIRMATIONS` (default `6`), `DEPOSIT_WATCHER_INTERVAL_MS` (default `120000`)

Precondition: deposit addresses must be imported into the node wallet
(`importaddress`; watch-only is supported) and registered in `public.wallets` with a
matching `address`. If no addresses are registered the run reports `no_watch_addresses`
rather than passing silently.

Rules the watcher enforces:
- Discovery reads `listtransactions`; reconciliation asks `gettransaction` directly
  about every open deposit, so a conflicted or reorged transaction is still seen.
- A deposit is posted only while `status = 'confirmed'`. The posting is a balanced
  double entry: debit `platform:ltc:custody` (asset), credit `user:<uuid>:ltc`
  (liability). Both accounts are provisioned on first use.
- Posting is idempotent under `deposit:<txid>`; repeated passes never double-post.
- Conflicts set `status = 'orphaned'` with depth reset to 0 — rows are never deleted,
  and an orphaned deposit returns to `confirming` if it is mined again.
- A confirmed, posted deposit that the chain later drops is **not** mutated. It is
  audited as `deposit.reorg_after_posting` / `deposit.vanished_after_posting` and
  returned in `needsReview` for a manual reversing transaction, because the ledger is
  append-only.

Operator controls:
- `POST /api/admin/deposits/sync` — run one pass immediately (admin session required).
- `GET /api/v1/status` — reports `depositWatcher: { enabled, intervalMs, requiredConfirmations }`.

Verify without a real node or database:
```
npm --prefix server test                      # stub node over real JSON-RPC + in-memory ledger
LTC_STUB_PORT=18543 npm --prefix server run stub:node   # run the stub node by hand
```
The stub in `server/stub/ltc-node.mjs` is test-only and must never be deployed to
production; it exposes a `__control` API for mining blocks and orphaning transactions.

## Contract purchase & activation
`POST /api/v1/contracts/purchase` (authenticated, JSON body) buys published
inventory with a user's posted ledger balance.

```
{ "offer_id": "<uuid>", "quantity": 1, "idempotency_key": "<>= 8 chars>" }
```

Rules:
- Funds are the credit side of confirmed deposits only — the same balance the
  deposit watcher posts. A purchase with no posted balance is refused with
  `402 insufficient_funds` and **nothing is written** (no contract row, no entries).
- Inventory is priced in USD (`market_offers.price_usd`), so the amount debited in
  LTC is quoted at the live LTC/USD rate at purchase time. The rate is stored in
  the ledger metadata (`ltc_usd`) so the charge is auditable later. If no rate is
  available the purchase fails with `503 price_unavailable` — a rate is never invented.
- Double entry per purchase: debit `user:<uuid>:ltc`, credit
  `platform:ltc:revenue:contracts`, event type `contract_purchase`.
- Lifecycle is crash-safe: the contract is reserved as `pending` under the
  caller's key as its unique `external_contract_ref`, the ledger posts under
  `contract:<key>`, then the row is updated to `active` with `starts_at` and
  `ends_at` (term = the offer's `duration_days`). A retry resumes from whichever
  step committed; a death between posting and activation leaves a reserved
  contract, never a free one.
- Retrying with the same `idempotency_key` returns the same contract
  (`replayed: true`), charges once and decrements slots once.
- Slots use a guarded decrement (`available_slots=eq.<expected>`), so concurrent
  purchases cannot oversell; a lost race is logged rather than silently absorbed.
- Refusals: `offer_not_found` (unpublished or unknown), `offer_incomplete`
  (no price/hashrate/term published), `offer_sold_out`, `invalid_quantity`
  (1–50), `insufficient_funds`, `price_unavailable`.

Requires `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the API service; without
them the route answers `503 purchases_not_configured`. Inventory still has to be
inserted by an operator (`market_offers`, `published = true`) — the storefront and
the purchase path both read the same table, so an empty marketplace cannot be bought from.

## Verification
Run `npm run typecheck`, `npm run build`, `npm run check:server`, and `npm run build:admin`. Successful builds do not prove external provider connectivity or live mining.
