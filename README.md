# SilverHash

Litecoin mining platform foundation with a React, TypeScript and Vite frontend, a separate Node.js API, and an independent admin console.

## Development

```bash
npm install
npm run dev
```

Build checks:

```bash
npm run typecheck
npm run build
```

## Services

- `/` — customer-facing web app
- `server/` — API and provider health checks
- `admin/` — separate private operations interface
- `supabase/migrations/` — database schema
- `docs/PRODUCTION_RUNBOOK.md` — deployment and launch requirements

## Current status

The website and service scaffolding are deployed. Mining, wallet, deposits, contracts, rewards and payouts are not yet production-enabled. Dashboard figures are preview data only; provider connections and financial workflows must be implemented and verified before launch.

Never treat preview figures as real balances, hashrate or mining returns.
