# SilverHash interface direction — v2 (premium fintech × mining infrastructure)

This project combines three design reference workflows into an original implementation.
The external builders are not connected as MCP tools; their published design language is
studied and adapted to this repo's React + Vite + TypeScript stack.

## Reference influence
- **Forge UI** (forgeui.in lineage): application shell, repeated data-table patterns,
  filters, form controls, security/status cards, notification centers, consistent spacing
  and shared tokens.
- **Uiverse**: small interaction details — tactile buttons, status indicators, custom
  range controls, hover feedback, decorative loaders. Lightweight CSS and accessible
  semantics, never visual gimmicks.
- **Uilora**: movement with intent — bento grids, fluid page transitions, animated pill
  tabs, responsive composition, restrained motion (180–260ms, opacity/translate,
  spring indicators).

## Visual system
- Palette: deep graphite / near-black (`#06080b` → `#16212b` surfaces), electric lime
  `#c6f24e` and emerald `#3ddc97` used selectively as signal accents; status colors only
  communicate status.
- Typography: Space Grotesk (display), Manrope (UI), DM Mono (technical labels, figures).
  Large editorial scale on marketing surfaces; tabular numerals everywhere data appears.
- Glass surfaces (`backdrop-filter`) are reserved for overlays: hero stat cluster,
  notifications, command palette, modals, toasts. Everything else uses solid surfaces
  with fine borders.
- Custom canvas network visualization (hero + observatory) — decorative, DPR-aware,
  frozen under `prefers-reduced-motion`.
- Motion: 180–260ms transitions, opacity/translate, hover lift ≤2px, animated pill tabs,
  count-up numbers, shimmer skeletons. All motion respects reduced-motion preferences.
- Mobile navigation built for touch: bottom tab bar (48px targets), drawer navigation,
  safe-area padding, single-column data cards.

## Architecture
- `src/engine/` — pure TypeScript domain layer, no React. **Data provenance rule:
  this layer contains models, methodology and policy — never records.**
  `economy` (Scrypt reward model: 6.25 LTC / 150s blocks, difficulty→hashrate, scenario
  ramps, day-by-day integration), `calculator` (formatters + scenario estimate),
  `health` (published weighted health-score methodology), `portfolio` (allocation
  aggregation, strategy planning models over user-entered positions), `contracts`
  (state machine + term validation), `ledger` (double-entry balance validation),
  `policy` (loyalty schedule, achievement rules, alert catalog, disclosure copy),
  `catalog` (operator-configured marketplace inventory fetched from the platform DB —
  no hardcoded plans or prices).
- `src/engine/live.ts` — **the only data source**: real public feeds with provenance.
  Chain: Blockchair (`/litecoin/stats` — height, difficulty, 24h hashrate, mempool,
  fees, nodes). Market: CoinPaprika primary, CoinGecko fallback (price, 24h change,
  volume, cap, rank). History: CoinGecko market chart (90d). Free-tier-quota-aware
  polling (5 min market/chain, 30 min history), localStorage cache that renders the
  last real value labelled `cached` with its age, and hard error states — the UI
  never falls back to invented numbers. `LiveTag` shows status · source · age · retry.
- Deleted in the no-mock rebuild: `seeded`, `demoData`, `observatory`, `facilities`,
  `proof`, `wallet`, `market`, `progress` (fabricated-data modules) and the generated
  facility imagery. Views that need account/contract data render honest zero states
  until the database, pool and payments gates clear.
- `src/components/` — design-system primitives (Panel/Stat/Tabs/Slider/Toggle/Badge),
  SVG charts (area with hover crosshair, bars, donut, sparkline, progress ring, heat
  strip), AnimatedNumber, NetworkViz canvas, DataTable, glass Modal, PageTransition.
- `src/views/` — Landing (public site) + 12 console views (command, observatory,
  facilities, intelligence, strategy, marketplace, portfolio, wallet, proof,
  achievements, alerts, settings).
- `src/Workspace.tsx` — shell: collapsible rail, topbar with ⌘K command palette,
  activity panel, mobile drawer + bottom tabs.
- Hash router in `src/App.tsx`: `#/` public site, `#/app/<route>` console.

## Product integrity (non-negotiable — "no mock, no fake data")
- **Every number on screen is one of four things**: (1) fetched live from an
  attributed public source with fetch time shown, (2) entered by the user, (3) a
  published policy constant (protocol rules, fee schedule, methodology weights), or
  (4) a real zero. Sample data, seeded series, placeholder inventory and demo actions
  are banned — they were removed from the codebase, not just labelled.
- Feed failures render error states with retry — never synthetic fallback values.
- Estimates are separated from payouts everywhere; the Intelligence Engine and
  Strategy Lab disclose model assumptions, exclusions and the claim boundary.
- Chain-verified references display an honest **zero** until a synchronized node
  verifies them. Marketplace lists zero contracts until operator-configured
  inventory exists in the database. Facilities registry is empty until independent
  verification. No payment action exists anywhere until a provider connects.
- Loyalty rewards and fee discounts have published rules and fixed schedules;
  progress is measured, never preset.
- Production go-live sequence: see `docs/PRODUCTION_RUNBOOK.md`.