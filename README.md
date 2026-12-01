# LTCMineMe — Advanced Mining Webapp

React 18 + TypeScript + Vite app foundation with responsive app workspace, custom design tokens, Framer Motion transitions, reusable component patterns, calculator engine and clearly marked preview data.

## Implemented
- Responsive sidebar navigation with collapse and mobile drawer
- Workspace search / quick navigation
- Overview, contracts, mining intelligence, wallet/ledger, transparency and settings views
- Dark/light theme toggle
- Page transitions and hover micro-interactions
- Reward chart with period switching
- Contract filtering
- Adjustable mining scenario calculator
- Preview-only deposit, withdrawal and marketplace modal flows
- Shared engine types, calculator and demo records
- Reduced-motion stylesheet

## Start
Run `npm install`, `npm run dev`. Validate with `npm run typecheck` and `npm run build`.

## Data integrity
All dashboard balances, contracts and activity are sample UI data. No real mining pool, wallet, blockchain, market feed, payments, authentication, database or contract execution is connected. The calculator is simplified and is not a yield forecast.

## Planned production services
Auth/RBAC, server ledger, contract lifecycle, pool monitoring, Litecoin chain verification, market/network providers, payout reconciliation, admin console, security/audit and monitoring.
