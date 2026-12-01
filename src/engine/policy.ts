// Published product policy: loyalty schedule, achievement rules, alert
// catalog and disclosure copy. These constants define how the platform
// behaves — they are not customer data and contain no account, contract or
// facility figures. Progress values are always computed from real events and
// are never hardcoded.
import type { Achievement, AlertRule, LoyaltyTier } from './types';

export const LOYALTY_TIERS: LoyaltyTier[] = [
  { id: 'foundation', name: 'Foundation', threshold: 0, feeDiscountPct: 0, perks: ['Standard maintenance schedule', 'Community support'] },
  { id: 'builder', name: 'Builder', threshold: 250, feeDiscountPct: 2, perks: ['2% maintenance discount on 90d+ renewals', 'Priority ticket routing'] },
  { id: 'operator', name: 'Operator', threshold: 1000, feeDiscountPct: 5, perks: ['5% maintenance discount on 180d+ renewals', 'Quarterly operations report', 'Dedicated account engineer'] },
  { id: 'institution', name: 'Institution', threshold: 5000, feeDiscountPct: 8, perks: ['8% maintenance discount on any renewal', 'Custom facility allocation', 'Audit-ready reporting pack'] },
];

export function currentTier(totalHsGH: number): LoyaltyTier {
  return [...LOYALTY_TIERS].reverse().find(t => totalHsGH >= t.threshold) ?? LOYALTY_TIERS[0];
}

export function tierProgress(totalHsGH: number): { tier: LoyaltyTier; next: LoyaltyTier | null; pct: number } {
  const idx = LOYALTY_TIERS.findIndex(t => t.id === currentTier(totalHsGH).id);
  const tier = LOYALTY_TIERS[idx];
  const next = LOYALTY_TIERS[idx + 1] ?? null;
  const pct = next ? Math.min(100, Math.round((totalHsGH / next.threshold) * 1000) / 10) : 100;
  return { tier, next, pct };
}

/** Achievement rules without progress — progress is measured from real
 * account events, never preset. Until accounts exist, progress is zero. */
export type AchievementRuleDef = Omit<Achievement, 'progress' | 'earned'>;

export const ACHIEVEMENT_RULES: AchievementRuleDef[] = [
  { id: 'first-contract', name: 'First Allocation', description: 'Activate your first mining contract.', rule: '1 contract activated', tier: 1, target: 1, unit: 'contracts' },
  { id: 'streak-30', name: '30-Day Streak', description: 'Maintain ≥97% uptime across all contracts.', rule: '30 consecutive days ≥97% uptime', tier: 1, target: 30, unit: 'days' },
  { id: 'ltc-1', name: 'First Whole LTC', description: 'Cumulative mined rewards reach 1 LTC.', rule: '1.0 LTC cumulative rewards', tier: 2, target: 1, unit: 'LTC' },
  { id: 'diversified', name: 'Diversified', description: 'Hold active contracts in 2+ tiers.', rule: '2 distinct tiers active', tier: 2, target: 2, unit: 'tiers' },
  { id: 'proof-perfect', name: 'Proof Perfect', description: '12 consecutive monthly proof-of-mining audits pass.', rule: '12 audit cycles passed', tier: 3, target: 12, unit: 'cycles' },
  { id: 'anniversary', name: 'One Year Strong', description: 'Account age reaches 12 months.', rule: '12 months membership', tier: 3, target: 12, unit: 'months' },
  { id: 'referral-5', name: 'Network Builder', description: '5 referred accounts activate a contract.', rule: '5 active referrals', tier: 4, target: 5, unit: 'referrals' },
  { id: 'institution', name: 'Institutional', description: 'Reach the Institution loyalty tier.', rule: '5,000 GH/s allocated', tier: 4, target: 5000, unit: 'GH/s' },
];

/** Alert rule catalog — definitions only. Per-user enablement and delivery
 * channels are stored with the account once accounts are provisioned. */
export type AlertRuleDef = Omit<AlertRule, 'enabled' | 'channels'>;

export const ALERT_RULE_CATALOG: AlertRuleDef[] = [
  { id: 'hashrate-drop', label: 'Hashrate drop', description: 'Pool-side hashrate falls more than 10% below contracted for 30 minutes.' },
  { id: 'contract-end', label: 'Contract ending', description: 'A contract enters its final 7 days.' },
  { id: 'reward-credit', label: 'Reward credited', description: 'A mining reward posts to your wallet ledger.' },
  { id: 'withdraw-done', label: 'Withdrawal completed', description: 'A withdrawal reaches final chain confirmation.' },
  { id: 'deposit-conf', label: 'Deposit confirmation', description: 'A deposit reaches the required confirmation depth.' },
  { id: 'difficulty', label: 'Difficulty shift', description: 'Network difficulty moves more than 8% week-over-week.' },
  { id: 'price-threshold', label: 'LTC price threshold', description: 'LTC price crosses your configured band.' },
  { id: 'security', label: 'Security events', description: 'Sign-in from a new device, key rotation, or address change.' },
  { id: 'abnormal', label: 'Abnormal activity', description: 'Withdrawal address change or unusual payout pattern.' },
];

export const DISCLOSURES = {
  dataSources:
    'Network and market figures are fetched live from public sources — Blockchair for chain data, CoinPaprika and CoinGecko for market data — and are shown with their source and fetch time. Nothing on this platform is simulated.',
  estimates:
    'Mining projections are model estimates computed from assumptions you control plus live network values. They are not payouts, not forecasts, and not guarantees of return.',
  facilities:
    'Facilities appear in the public registry only after independent verification. The platform never presents an unverified facility as operational.',
  rewards:
    'Loyalty discounts and milestone rewards follow the published rules on this site. No reward is granted outside those rules, and no badge implies a performance guarantee.',
} as const;