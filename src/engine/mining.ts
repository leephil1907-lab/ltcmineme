// Mining operations model — the layer between "a plan exists" and "a payout can
// be sent". Everything here is a pure function over caller-supplied values, so
// the public site can demonstrate the real mechanics without a live facility.
//
// Two rules this file exists to enforce:
//   1. A reward posting is derived from real accepted work, never from a clock.
//   2. A withdrawal is gated by published policy. If a gate has no published
//      value, the gate is CLOSED, not skipped.
import type { Scenario } from './types';
import {
  LTC_DAILY_ISSUANCE, SCENARIOS, dailyElectricityUsd, minerDailyLtc, networkHashrateFromDifficulty,
} from './economy';

/* ------------------------------------------------------------------ */
/* Accrual                                                             */
/* ------------------------------------------------------------------ */

export interface AllocationInput {
  hashrateGh: number;
  termDays: number;
  startDate: string;           // ISO date the term begins
  uptimePct: number;
  maintenanceUsdPerDay: number;
  powerWatts: number;
  electricityUsdPerKwh: number;
  priceUsd: number;            // live LTC price
  difficulty: number;          // live network difficulty
  scenario: Scenario;
  upfrontUsd: number;
}

export interface AccrualDay {
  day: number;                 // 1-based
  date: string;                // ISO date
  difficulty: number;
  ltc: number;                 // gross mined that day
  grossUsd: number;
  maintenanceUsd: number;
  powerUsd: number;
  netUsd: number;
  cumulativeLtc: number;
  cumulativeNetUsd: number;
}

export interface AccrualSummary {
  days: AccrualDay[];
  termDays: number;
  totalLtc: number;
  totalGrossUsd: number;
  totalCostUsd: number;
  totalNetUsd: number;
  breakEvenDay: number | null;
  networkSharePct: number;     // share of network hashrate, for sanity display
  dailyLtcFirstDay: number;
}

/**
 * Day-by-day accrual. Difficulty compounds at the scenario rate; rewards are
 * scaled by uptime. This is the same integration termEstimate performs, exposed
 * per day so a posting schedule and a UI can both read it.
 */
export function accrualSchedule(input: AllocationInput): AccrualSummary {
  const days = Math.max(1, Math.min(730, Math.round(input.termDays)));
  const tuning = SCENARIOS[input.scenario];
  const hashrateHs = Math.max(0, input.hashrateGh) * 1e9;
  const price = Math.max(0, input.priceUsd) * tuning.priceFactor;
  const base = new Date(`${input.startDate}T00:00:00Z`);

  let cumLtc = 0;
  let cumNet = -Math.max(0, input.upfrontUsd);
  let breakEvenDay: number | null = null;
  const rows: AccrualDay[] = [];

  for (let d = 0; d < days; d++) {
    const difficulty = Math.max(1, input.difficulty) * Math.pow(1 + tuning.difficultyGrowthPerDay, d);
    const ltc = minerDailyLtc({
      hashrateHs,
      ltcPriceUsd: price,
      difficulty,
      uptimePct: input.uptimePct,
      maintenanceUsdPerDay: input.maintenanceUsdPerDay,
      electricityUsdPerKwh: input.electricityUsdPerKwh,
      powerWatts: input.powerWatts,
      durationDays: 1,
    });
    const grossUsd = ltc * price;
    const maintenanceUsd = Math.max(0, input.maintenanceUsdPerDay);
    const powerUsd = dailyElectricityUsd({
      hashrateHs,
      ltcPriceUsd: price,
      difficulty,
      uptimePct: input.uptimePct,
      maintenanceUsdPerDay: input.maintenanceUsdPerDay,
      electricityUsdPerKwh: input.electricityUsdPerKwh,
      powerWatts: input.powerWatts,
      durationDays: 1,
    });
    const netUsd = grossUsd - maintenanceUsd - powerUsd;

    cumLtc += ltc;
    cumNet += netUsd;
    if (breakEvenDay === null && cumNet >= 0) breakEvenDay = d + 1;

    const date = new Date(base.getTime() + d * 86_400_000).toISOString().slice(0, 10);
    rows.push({
      day: d + 1,
      date,
      difficulty,
      ltc,
      grossUsd,
      maintenanceUsd,
      powerUsd,
      netUsd,
      cumulativeLtc: cumLtc,
      cumulativeNetUsd: cumNet,
    });
  }

  const totalCostUsd = rows.reduce((s, r) => s + r.maintenanceUsd + r.powerUsd, 0);
  const networkHs = networkHashrateFromDifficulty(Math.max(1, input.difficulty));

  return {
    days: rows,
    termDays: days,
    totalLtc: cumLtc,
    totalGrossUsd: rows.reduce((s, r) => s + r.grossUsd, 0),
    totalCostUsd,
    totalNetUsd: cumNet,
    breakEvenDay,
    networkSharePct: networkHs > 0 ? (hashrateHs / networkHs) * 100 : 0,
    dailyLtcFirstDay: rows[0]?.ltc ?? 0,
  };
}

/** Daily issuance the pool distributes at a given difficulty — the ceiling. */
export function dailyIssuanceLtc(): number {
  return LTC_DAILY_ISSUANCE;
}

/* ------------------------------------------------------------------ */
/* Withdrawal policy and gates                                         */
/* ------------------------------------------------------------------ */

export interface PayoutPolicy {
  postingCadence: string;
  minimumWithdrawalLtc: number | null;   // null = operator has not published
  networkFeeLtc: number | null;          // null = operator has not published
  confirmationsRequired: number | null;
  holdHours: number | null;
  payoutsEnabled: boolean;
}

/**
 * Nothing here is an invented business term. Where the operator has not
 * published a value, it is null and the corresponding gate stays closed.
 */
export const PAYOUT_POLICY: PayoutPolicy = {
  postingCadence: 'Daily, after the pool settles the previous UTC day',
  minimumWithdrawalLtc: null,
  networkFeeLtc: null,
  confirmationsRequired: null,
  holdHours: null,
  payoutsEnabled: false,
};

export type GateState = 'open' | 'closed';
export type GateKey =
  | 'account_confirmed'
  | 'kyc_verified'
  | 'address_allowlisted'
  | 'payments_connected'
  | 'payouts_enabled'
  | 'fee_published'
  | 'minimum_published'
  | 'balance_above_minimum';

export interface Gate {
  key: GateKey;
  label: string;
  detail: string;
  state: GateState;
}

export interface GateContext {
  accountConfirmed: boolean;
  kycVerified: boolean;
  addressAllowlisted: boolean;
  balanceLtc: number;
}

/**
 * Every condition that must be open before a withdrawal can be sent. The public
 * site renders this as a live checklist, so "what is missing" is inspectable
 * rather than asserted.
 */
export function withdrawalGates(ctx: GateContext, policy: PayoutPolicy = PAYOUT_POLICY): Gate[] {
  const minimum = policy.minimumWithdrawalLtc;
  return [
    {
      key: 'account_confirmed',
      label: 'Email confirmed',
      detail: 'A confirmed address is required to hold a balance.',
      state: ctx.accountConfirmed ? 'open' : 'closed',
    },
    {
      key: 'kyc_verified',
      label: 'Identity verified',
      detail: 'AML/KYC screening applies before value can leave the platform.',
      state: ctx.kycVerified ? 'open' : 'closed',
    },
    {
      key: 'address_allowlisted',
      label: 'Withdrawal address allow-listed',
      detail: 'Destination addresses must be confirmed, with a cooling-off period after changes.',
      state: ctx.addressAllowlisted ? 'open' : 'closed',
    },
    {
      key: 'payments_connected',
      label: 'Payment provider connected',
      detail: 'No deposit or withdrawal rail exists until a provider is connected and disclosed.',
      state: policy.payoutsEnabled ? 'open' : 'closed',
    },
    {
      key: 'fee_published',
      label: 'Network fee published',
      detail: 'A fee is only charged from the published schedule — never on a withdrawal request.',
      state: policy.networkFeeLtc !== null ? 'open' : 'closed',
    },
    {
      key: 'minimum_published',
      label: 'Minimum withdrawal published',
      detail: 'The threshold is a published constant, not a number that moves per account.',
      state: minimum !== null ? 'open' : 'closed',
    },
    {
      key: 'balance_above_minimum',
      label: 'Balance above the published minimum',
      detail: minimum === null
        ? 'Cannot be evaluated until a minimum is published.'
        : `Requires at least ${minimum} LTC of settled rewards.`,
      state: minimum !== null && ctx.balanceLtc >= minimum ? 'open' : 'closed',
    },
  ];
}

export interface WithdrawalQuote {
  allowed: boolean;
  blockers: Gate[];
  amountLtc: number;
  feeLtc: number | null;
  netLtc: number | null;
}

/** A quote that refuses to invent a fee. If the policy is unpublished, it says so. */
export function withdrawalQuote(amountLtc: number, ctx: GateContext, policy: PayoutPolicy = PAYOUT_POLICY): WithdrawalQuote {
  const gates = withdrawalGates({ ...ctx, balanceLtc: amountLtc }, policy);
  const blockers = gates.filter(g => g.state === 'closed');
  const fee = policy.networkFeeLtc;
  return {
    allowed: blockers.length === 0,
    blockers,
    amountLtc,
    feeLtc: fee,
    netLtc: fee === null ? null : Math.max(0, amountLtc - fee),
  };
}

/* ------------------------------------------------------------------ */
/* Contract lifecycle                                                  */
/* ------------------------------------------------------------------ */

export type ContractState = 'published' | 'allocated' | 'accruing' | 'settling' | 'paid' | 'expired';

export interface ContractTransition {
  from: ContractState;
  to: ContractState;
  requires: string;
}

/** The legal transitions, with the precondition that must hold to take each. */
export const CONTRACT_TRANSITIONS: ContractTransition[] = [
  { from: 'published', to: 'allocated', requires: 'Payment settled and hashrate reserved by an operator' },
  { from: 'allocated', to: 'accruing', requires: 'Pool confirms the worker is active at the contracted rate' },
  { from: 'accruing', to: 'settling', requires: 'Pool settles the UTC day and accepts the receipt' },
  { from: 'settling', to: 'paid', requires: 'Balanced ledger posting committed' },
  { from: 'accruing', to: 'expired', requires: 'Term end reached with no renewal' },
];

export function nextStates(from: ContractState): ContractTransition[] {
  return CONTRACT_TRANSITIONS.filter(t => t.from === from);
}
