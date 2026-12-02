# SilverHash

Institutional-grade Litecoin mining platform: a premium React + TypeScript + Vite
customer console, a cinematic public site, a separate Node.js API and an independent
admin console.

> **Status: live-data build, pre-operations.** Network and market figures are fetched
> live from public sources (Blockchair chain data; CoinPaprika/CoinGecko market data),
> attributed and timestamped in-product. There is **no sample or seeded data anywhere**.
> Accounts, contracts, wallet balances, deposits and payouts activate only when the
> platform integrations clear their gates — until then those surfaces show honest zeros
> and "not connected" states. See `docs/PRODUCTION_RUNBOOK.md`.

## Routes

- `#/` — public site (landing, infrastructure, marketplace teaser, transparency, FAQ)
- `#/app/command` — Mining Command Center
- `#/app/observatory` — Live Network Observatory
- `#/app/facilities` — Mining Facility Explorer
- `#/app/intelligence` — Mining Intelligence Engine (scenario modeling)
- `#/app/strategy` — Mining Strategy Lab
- `#/app/marketplace` — Dynamic Contract Marketplace (custom allocation builder)
- `#/app/portfolio` — Portfolio Manager (allocation, ranking, expiries)
- `#/app/wallet` — Smart Wallet (balances, statements, CSV export)
- `#/app/proof` — Proof of Mining (operational records, transparency board)
- `#/app/achievements` — Milestones & loyalty (published rules)
- `#/app/alerts` — Automated alert rules
- `#/app/settings` — Preferences & integration status

## Development

```bash
npm install
npm run dev
```

Build checks:

```bash
npm run typecheck
npm run build
npm run check:server
npm run build:admin
```

## Deployment

Production hosting target: Render. The `render.yaml` Blueprint defines three independent services: public static frontend, Node.js API, and a separately hosted admin console. Vercel configuration is not used.

## Services

- `/` — customer-facing web app + public site (hash-routed SPA)
- `server/` — API and provider health checks (separate Node service)
- `admin/` — separate private operations interface (own build, own host)
- `supabase/migrations/` — database schema (core + immutable ledger posting)
- `docs/PRODUCTION_RUNBOOK.md` — deployment and launch requirements
- `DESIGN.md` — design system, reference lineage and product-integrity rules

## Engine notes

The economics engine (`src/engine/economy.ts`) implements a documented Scrypt model:
576 blocks/day × 6.25 LTC reward, network hashrate derived from difficulty
(H/s = D × 2³² ÷ 150), scenario difficulty ramps, and day-by-day integration for
term estimates. Every projection is labelled an estimate — never a payout promise.

**Data provenance (no-mock policy).** `src/engine/live.ts` is the only data source:
Blockchair (chain), CoinPaprika → CoinGecko (market), CoinGecko (price history).
Polling respects free-tier quotas; responses are cached in the browser and shown
with explicit age; failed feeds render error states, never invented numbers.
`src/engine/policy.ts` holds published product rules. Account/contract/transaction
data will come from the platform database — there is no seeded substitute.