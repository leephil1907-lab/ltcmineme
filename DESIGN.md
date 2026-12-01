# LTCMineMe interface direction

This project combines three design reference workflows into an original implementation. The external builders themselves are not connected as MCP tools in this chat; their published reference material is used directly and adapted to this repo's React + Vite stack.

## Reference influence
- **Forge UI:** coherent application shell, repeated data-table patterns, filters, form controls, consistent spacing and shared tokens.
- **Uiverse:** small interaction details—pressable buttons, status indicators, custom range controls, hover feedback and decorative loader states. Use lightweight CSS and accessible semantics, not visual gimmicks.
- **Uilora:** movement with intent, fluid page transitions, responsive component composition and restrained motion.

## Visual system
- Industrial / mining operations aesthetic; dark graphite, muted mineral surfaces, fine borders, restrained acid-lime signal accent.
- DM Mono for technical labels and Manrope for readable interface text.
- Surface hierarchy through contrast, spacing and line work rather than excessive gradients.
- Primary actions are high-contrast. Status colors only communicate status.
- Responsive: desktop rail, tablet adaptation, mobile drawer and single-column data cards.
- Motion: 180–260ms transitions, opacity/translate, hover lift limited to 2px. Respect reduced motion.

## Product integrity
The app currently uses explicit preview data. Do not imply live mining, pool, network, payment, wallet, contract, or user-auth services exist. Live records must only appear after integrations are connected, verified, and identified with source + timestamp.
