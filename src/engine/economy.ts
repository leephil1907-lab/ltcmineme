// Litecoin mining economics — an estimation model, never a payout promise.
// Every output here is a model projection built from user-supplied assumptions
// plus live network values (./live). Actual rewards depend on network
// conditions no model controls.
import type { Assumptions, Scenario, TermEstimate } from './types';

// Documented network assumptions (Litecoin mainnet, Scrypt):
export const LTC_BLOCK_REWARD = 6.25;        // LTC per block (assumption; verify on-chain before launch)
export const LTC_BLOCK_SECONDS = 150;        // target block time
export const SECONDS_PER_DAY = 86400;
export const LTC_BLOCKS_PER_DAY = SECONDS_PER_DAY / LTC_BLOCK_SECONDS;      // 576
export const LTC_DAILY_ISSUANCE = LTC_BLOCKS_PER_DAY * LTC_BLOCK_REWARD;    // 3600 LTC/day

/** Scrypt network hashrate implied by difficulty: H/s = D * 2^32 / blockTime. */
export function networkHashrateFromDifficulty(difficulty:number):number {
  return difficulty * Math.pow(2, 32) / LTC_BLOCK_SECONDS;
}

interface ScenarioTuning { priceFactor:number; difficultyGrowthPerDay:number; label:string; }
export const SCENARIOS:Record<Scenario, ScenarioTuning> = {
  bull: { priceFactor: 1.40, difficultyGrowthPerDay: 0.0010, label: 'Bull — price +40%, difficulty grows 0.10%/day' },
  base: { priceFactor: 1.00, difficultyGrowthPerDay: 0.0006, label: 'Base — current price, difficulty grows 0.06%/day' },
  bear: { priceFactor: 0.65, difficultyGrowthPerDay: 0.0003, label: 'Bear — price −35%, difficulty grows 0.03%/day' },
};

export const DEFAULT_ASSUMPTIONS:Assumptions = {
  hashrateHs: 9_500_000_000,   // 9.5 GH/s
  ltcPriceUsd: 92.4,
  difficulty: 31_500_000,
  uptimePct: 97.5,
  maintenanceUsdPerDay: 1.85,
  electricityUsdPerKwh: 0.11,
  powerWatts: 3250,
  durationDays: 90,
};

export function dailyElectricityUsd(a:Assumptions):number {
  return (a.powerWatts / 1000) * 24 * Math.max(0, a.electricityUsdPerKwh);
}

/** LTC mined per day at the given difficulty (no ramp). */
export function minerDailyLtc(a:Assumptions):number {
  const net = networkHashrateFromDifficulty(Math.max(1, a.difficulty));
  return (Math.max(0, a.hashrateHs) / net) * LTC_DAILY_ISSUANCE * (Math.min(100, Math.max(0, a.uptimePct)) / 100);
}

interface EstimateOpts { scenario?:Scenario; upfrontUsd?:number; }

interface RawEstimate {
  dailyLtcAvg:number; dailyUsdAvg:number;
  termGrossLtc:number; termGrossUsd:number; termCostUsd:number; termNetUsd:number;
  breakEvenDay:number|null;
}

function estimateOnce(a:Assumptions, scenario:Scenario, upfront:number):RawEstimate {
  const tuning = SCENARIOS[scenario];
  const days = Math.max(1, Math.min(730, Math.round(a.durationDays)));
  const price = Math.max(0, a.ltcPriceUsd) * tuning.priceFactor;
  const opexPerDay = Math.max(0, a.maintenanceUsdPerDay) + dailyElectricityUsd(a);

  let ltc = 0, grossUsd = 0, cumNet = -upfront;
  let breakEvenDay:number|null = null;

  for (let d = 0; d < days; d++) {
    const diff = a.difficulty * Math.pow(1 + tuning.difficultyGrowthPerDay, d);
    const dayLtc = minerDailyLtc({ ...a, difficulty: diff });
    const dayUsd = dayLtc * price;
    ltc += dayLtc;
    grossUsd += dayUsd;
    cumNet += dayUsd - opexPerDay;
    if (breakEvenDay === null && cumNet >= 0) breakEvenDay = d + 1;
  }

  const opex = opexPerDay * days;
  return {
    dailyLtcAvg: ltc / days,
    dailyUsdAvg: grossUsd / days,
    termGrossLtc: ltc,
    termGrossUsd: grossUsd,
    termCostUsd: opex,
    termNetUsd: grossUsd - opex - upfront,
    breakEvenDay,
  };
}

/**
 * Integrate day-by-day with a difficulty ramp; price held at scenario level.
 * Risk-adjusted net = 50% base + 30% bull + 20% bear (disclosed weighting).
 */
export function termEstimate(a:Assumptions, opts:EstimateOpts = {}):TermEstimate {
  const scenario = opts.scenario ?? 'base';
  const upfront = Math.max(0, opts.upfrontUsd ?? 0);
  const tuning = SCENARIOS[scenario];
  const base = estimateOnce(a, scenario, upfront);
  const price = Math.max(0, a.ltcPriceUsd) * tuning.priceFactor;

  const riskNet =
    estimateOnce(a, 'base', upfront).termNetUsd * 0.5 +
    estimateOnce(a, 'bull', upfront).termNetUsd * 0.3 +
    estimateOnce(a, 'bear', upfront).termNetUsd * 0.2;

  const invested = upfront + base.termCostUsd;
  return {
    dailyLtcAvg: base.dailyLtcAvg,
    dailyUsdAvg: base.dailyUsdAvg,
    termGrossLtc: base.termGrossLtc,
    termGrossUsd: base.termGrossUsd,
    termCostUsd: base.termCostUsd,
    termNetUsd: base.termNetUsd,
    termNetLtc: price > 0 ? base.termNetUsd / price : 0,
    roiPct: invested > 0 ? (base.termNetUsd / invested) * 100 : 0,
    breakEvenDay: base.breakEvenDay,
    riskAdjustedNetUsd: riskNet,
    assumptions: [
      `Block reward ${LTC_BLOCK_REWARD} LTC / ${LTC_BLOCK_SECONDS}s blocks (assumption — verify on-chain)`,
      tuning.label,
      `Uptime ${a.uptimePct}% applied to issuance`,
      'Fees, pool variance, halving events and price drift excluded',
      'Estimate only — not a payout, quote or financial promise',
    ],
  };
}

// ---- Formatters ----
const HASH_UNITS = ['H/s','KH/s','MH/s','GH/s','TH/s','PH/s','EH/s'] as const;
export function formatHashrate(hs:number, dp = 2):string {
  let v = Math.max(0, hs), i = 0;
  while (v >= 1000 && i < HASH_UNITS.length - 1) { v /= 1000; i++; }
  return `${v.toLocaleString('en-US', { maximumFractionDigits: dp, minimumFractionDigits: dp })} ${HASH_UNITS[i]}`;
}
export function formatLtc(n:number, dp = 4):string {
  return `${n.toLocaleString('en-US', { maximumFractionDigits: dp, minimumFractionDigits: dp })} LTC`;
}
export function formatPct(n:number, dp = 1):string {
  return `${n >= 0 ? '' : '−'}${Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: dp, minimumFractionDigits: dp })}%`;
}
export function daysUntil(iso:string, now = new Date()):number {
  const t = new Date(iso + (iso.length === 10 ? 'T23:59:59Z' : '')).getTime();
  return Math.ceil((t - now.getTime()) / 86400000);
}