// Formatters shared by the public site and the console.
// The former simplified `estimateMining()` helper was removed: it carried a
// stale 12.5 LTC block reward and a hashrate relation that disagreed with
// economy.ts. Every projection now comes from economy.ts alone.

export const formatNumber = (n: number, maximumFractionDigits = 2) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(n);

export const formatUsd = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(n);

/** Compact USD for large values: $3.25B instead of $3,245,452,912.00. */
export const formatUsdCompact = (n: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: Math.abs(n) >= 10_000 ? 'compact' : 'standard',
    maximumFractionDigits: Math.abs(n) >= 10_000 ? 2 : 2,
  }).format(n);

/** Compact plain number: 89.78M. */
export const formatCompact = (n: number, maxFractionDigits = 2) =>
  new Intl.NumberFormat('en-US', {
    notation: Math.abs(n) >= 100_000 ? 'compact' : 'standard',
    maximumFractionDigits: maxFractionDigits,
  }).format(n);

export const formatInt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n);

export const formatSignedPct = (n: number, dp = 2) =>
  `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(dp)}%`;
