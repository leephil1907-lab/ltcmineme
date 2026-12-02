// Portfolio aggregation + Strategy Lab planning models. Pure functions over
// caller-supplied inputs: account contracts come from the database once it is
// provisioned, and strategy plans run on user-entered assumptions plus live
// network values. No hardcoded account, contract or pricing data.
import type { Assumptions, PortfolioContract, PortfolioSummary, Scenario, StrategyResult } from './types';
import { LTC_DAILY_ISSUANCE, SCENARIOS, daysUntil, networkHashrateFromDifficulty } from './economy';
import { formatUsd } from './calculator';

export const ALLOCATION_COLORS = ['#22D3EE', '#A3E635', '#5b9bea', '#F59E0B', '#b48cf2', '#EF4444'];

function uptimeOf(c:PortfolioContract):number {
  return c.health.factors.find(f => f.key === 'uptimePct')?.value ?? 97;
}

export function summarizePortfolio(contracts:PortfolioContract[], growthSeed:number[], difficulty:number):PortfolioSummary {
  const active = contracts.filter(c => c.status === 'active');
  const totalHashrateHs = active.reduce((s, c) => s + c.hashrateHs, 0) || 1;
  const allocation = active.map((c, i) => ({
    id: c.id, name: c.name, hashrateHs: c.hashrateHs,
    sharePct: Math.round((c.hashrateHs / totalHashrateHs) * 1000) / 10,
    color: ALLOCATION_COLORS[i % ALLOCATION_COLORS.length],
  }));
  const weightedUptimePct = active.reduce((s, c) => s + uptimeOf(c) * c.hashrateHs, 0) / totalHashrateHs;
  const expiring = active
    .map(c => ({ id: c.id, name: c.name, endsAt: c.endsAt, daysLeft: daysUntil(c.endsAt) }))
    .filter(x => x.daysLeft <= 120)
    .sort((a, b) => a.daysLeft - b.daysLeft);
  const projectedDailyLtc = active.reduce((s, c) => {
    const a:Assumptions = {
      hashrateHs: c.hashrateHs, ltcPriceUsd: 0, difficulty, uptimePct: uptimeOf(c),
      maintenanceUsdPerDay: 0, electricityUsdPerKwh: 0, powerWatts: 0, durationDays: 1,
    };
    const net = networkHashrateFromDifficulty(a.difficulty);
    return s + (c.hashrateHs / net) * LTC_DAILY_ISSUANCE * (uptimeOf(c) / 100);
  }, 0);
  return {
    totalHashrateHs: active.reduce((s, c) => s + c.hashrateHs, 0),
    totalCostUsd: contracts.reduce((s, c) => s + c.costUsd, 0),
    allocation,
    growthSeries: growthSeed,
    expiring,
    weightedUptimePct: Math.round(weightedUptimePct * 10) / 10,
    avgHealth: active.length ? Math.round((active.reduce((s, c) => s + c.health.score, 0) / active.length) * 10) / 10 : 0,
    projectedDailyLtc,
  };
}

export const STRATEGIES:{ id:StrategyResult['id']; label:string; description:string }[] = [
  { id:'withdraw',  label:'Withdraw rewards',        description:'Rewards are swept to the wallet daily; capacity stays flat.' },
  { id:'compound',  label:'Compound rewards',        description:'25% of weekly rewards reinvested into additional hashrate at the Core-tier $/GH curve.' },
  { id:'expand',    label:'Expand hashrate +25%',    description:'Buy 25% more capacity up front (25% of current contract cost) and hold it.' },
  { id:'extend',    label:'Extend & renew',          description:'Renew at term end with a disclosed 3% loyalty credit on maintenance.' },
  { id:'diversify', label:'Diversify across tiers',  description:'Split allocation across two uptime profiles to smooth variance.' },
];

const REINVEST_USD_PER_GH = 52; // Core-tier price assumption for the compounding model

interface SimState { hs:number; cashUsd:number; }

/** Project cumulative reward cash-flow (USD) over `days` for each strategy. */
export function runStrategyLab(
  contracts:PortfolioContract[],
  opts:{ days:number; scenario:Scenario; priceUsd:number; difficulty:number },
):StrategyResult[] {
  const active = contracts.filter(c => c.status === 'active');
  const totalHs = active.reduce((s, c) => s + c.hashrateHs, 0) || 1;
  const totalCost = active.reduce((s, c) => s + c.costUsd, 0);
  const avgUptime = active.length ? active.reduce((s, c) => s + uptimeOf(c), 0) / active.length : 97;
  const tuning = SCENARIOS[opts.scenario];

  const dayLtcAt = (hs:number, d:number, uptimePct = avgUptime):number =>
    (hs / networkHashrateFromDifficulty(opts.difficulty * Math.pow(1 + tuning.difficultyGrowthPerDay, d)))
    * LTC_DAILY_ISSUANCE * (uptimePct / 100);
  const dayUsdAt = (hs:number, d:number, uptimePct = avgUptime):number =>
    dayLtcAt(hs, d, uptimePct) * opts.priceUsd * tuning.priceFactor;

  function simulate(startHs:number, upfrontUsd:number, mutate?:(d:number, s:SimState) => void) {
    const s:SimState = { hs: startHs, cashUsd: -upfrontUsd };
    const out:number[] = [];
    for (let d = 1; d <= opts.days; d++) {
      s.cashUsd += dayUsdAt(s.hs, d);
      mutate?.(d, s);
      out.push(s.cashUsd);
    }
    return { series: out, finalUsd: s.cashUsd };
  }

  const results:StrategyResult[] = [];

  const withdraw = simulate(totalHs, 0);
  results.push({...STRATEGIES[0], series:withdraw.series, finalUsd:withdraw.finalUsd, netUsd:withdraw.finalUsd,
    notes:['Flat capacity; all rewards paid out as cash.', 'Maximum liquidity, no capacity growth.'] });

  const compound = simulate(totalHs, 0, (d, s) => {
    if (d % 7 === 0 && s.cashUsd > 50) {
      const buy = Math.min(s.cashUsd * 0.25, 5000); // illustrative weekly buy cap
      s.hs += (buy / REINVEST_USD_PER_GH) * 1e9;
      s.cashUsd -= buy;
    }
  });
  results.push({...STRATEGIES[1], series:compound.series, finalUsd:compound.finalUsd, netUsd:compound.finalUsd,
    notes:[`Weekly reinvestment at $${REINVEST_USD_PER_GH}/GH (Core-tier assumption).`, 'Compounding amplifies both upside and downside.'] });

  const expand = simulate(totalHs * 1.25, totalCost * 0.25);
  results.push({...STRATEGIES[2], series:expand.series, finalUsd:expand.finalUsd, netUsd:expand.finalUsd,
    notes:[`Upfront capacity purchase ≈ $${Math.round(totalCost * 0.25).toLocaleString('en-US')}.`, 'Highest capital risk; needs price support to break even.'] });

  let extended = false;
  const extend = simulate(totalHs, 0, (d, s) => {
    if (!extended && d >= opts.days - 89) { extended = true; s.cashUsd += totalCost * 0.03; }
  });
  results.push({...STRATEGIES[3], series:extend.series, finalUsd:extend.finalUsd, netUsd:extend.finalUsd,
    notes:['Renewal credit of 3% of current contract cost applied near horizon end.', 'Extends exposure; avoids re-onboarding friction.'] });

  // Diversify: 50/50 split between a better and worse uptime profile.
  const u1 = Math.min(100, avgUptime + 1.2), u2 = Math.max(85, avgUptime - 1.2);
  const divSeries:number[] = [];
  let divCash = 0;
  for (let d = 1; d <= opts.days; d++) {
    divCash += (dayUsdAt(totalHs * 0.5, d, u1) + dayUsdAt(totalHs * 0.5, d, u2));
    divSeries.push(divCash);
  }
  results.push({...STRATEGIES[4], series:divSeries, finalUsd:divCash, netUsd:divCash,
    notes:['50/50 split across Stream/Apex-style uptime profiles.', 'Smooths variance; expected value ≈ withdraw strategy.'] });

  return results;
}

export interface StrategyPlanInput {
  hashrateHs: number;
  costUsd: number;
  uptimePct: number;
  horizonDays: number;
  scenario: Scenario;
  priceUsd: number;
  difficulty: number;
  reinvestUsdPerGH: number;
}

/**
 * Strategy comparison over user-entered position data plus live network
 * values — a planning model, never account balances. All business
 * assumptions (reinvestment price, expansion ratio) are explicit inputs.
 */
export function planStrategies(input: StrategyPlanInput): StrategyResult[] {
  const { hashrateHs: hs0, costUsd, uptimePct, horizonDays: days, scenario, priceUsd, difficulty, reinvestUsdPerGH } = input;
  const tuning = SCENARIOS[scenario];
  const diffAt = (d: number): number => Math.max(1, difficulty * Math.pow(1 + tuning.difficultyGrowthPerDay, d));
  const dayUsdAt = (hs: number, d: number, up: number): number =>
    (hs / networkHashrateFromDifficulty(diffAt(d))) * LTC_DAILY_ISSUANCE * (up / 100) * priceUsd * tuning.priceFactor;

  interface SimState { hs: number; cashUsd: number }
  function simulate(startHs: number, upfrontUsd: number, mutate?: (d: number, s: SimState) => void) {
    const s: SimState = { hs: startHs, cashUsd: -upfrontUsd };
    const series: number[] = [];
    for (let d = 1; d <= days; d++) {
      s.cashUsd += dayUsdAt(s.hs, d, uptimePct);
      mutate?.(d, s);
      series.push(s.cashUsd);
    }
    return { series, finalUsd: s.cashUsd };
  }

  const results: StrategyResult[] = [];

  const withdraw = simulate(hs0, 0);
  results.push({ ...STRATEGIES[0], series: withdraw.series, finalUsd: withdraw.finalUsd, netUsd: withdraw.finalUsd,
    notes: ['Flat capacity; all rewards paid out as cash.', 'Maximum liquidity, no capacity growth.'] });

  const perGH = Math.max(1, reinvestUsdPerGH);
  const compound = simulate(hs0, 0, (d, s) => {
    if (d % 7 === 0 && s.cashUsd > 0) {
      const buy = Math.min(s.cashUsd * 0.25, 100_000);
      s.hs += (buy / perGH) * 1e9;
      s.cashUsd -= buy;
    }
  });
  results.push({ ...STRATEGIES[1], series: compound.series, finalUsd: compound.finalUsd, netUsd: compound.finalUsd,
    notes: [`Weekly reinvestment at your input of $${perGH.toFixed(0)}/GH (25% of balance, capped at $100k/week).`, 'Compounding amplifies both upside and downside.'] });

  const expand = simulate(hs0 * 1.25, costUsd * 0.25);
  results.push({ ...STRATEGIES[2], series: expand.series, finalUsd: expand.finalUsd, netUsd: expand.finalUsd,
    notes: [`Upfront capacity purchase ≈ ${formatUsd(costUsd * 0.25)} (25% of your stated cost).`, 'Highest capital risk; needs price support to break even.'] });

  let extended = false;
  const extend = simulate(hs0, 0, (d, s) => {
    if (!extended && d >= Math.max(1, days - 89)) { extended = true; s.cashUsd += costUsd * 0.03; }
  });
  results.push({ ...STRATEGIES[3], series: extend.series, finalUsd: extend.finalUsd, netUsd: extend.finalUsd,
    notes: ['Renewal credit of 3% of stated cost applied near horizon end (published loyalty policy).', 'Extends exposure; avoids re-onboarding friction.'] });

  const u1 = Math.min(100, uptimePct + 1.2), u2 = Math.max(50, uptimePct - 1.2);
  const divSeries: number[] = [];
  let divCash = 0;
  for (let d = 1; d <= days; d++) {
    divCash += dayUsdAt(hs0 * 0.5, d, u1) + dayUsdAt(hs0 * 0.5, d, u2);
    divSeries.push(divCash);
  }
  results.push({ ...STRATEGIES[4], series: divSeries, finalUsd: divCash, netUsd: divCash,
    notes: ['50/50 split across better/worse uptime profiles (±1.2 points).', 'Smooths variance; expected value ≈ withdraw strategy.'] });

  return results;
}