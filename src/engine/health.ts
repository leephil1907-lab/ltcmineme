// Contract Health Score — a transparent, weighted model. The methodology is
// published in-product; the score is an analytical indicator, not a guarantee.
import type { HealthFactorRow, HealthFactors, HealthScore } from './types';

export const HEALTH_METHODOLOGY =
  'Score = weighted mean of five measured factors. Weights are fixed and published; ' +
  'the score recomputes as factor inputs change. It indicates operational quality, ' +
  'not expected returns, and carries no payout guarantee.';

const WEIGHTS:Record<keyof HealthFactors, number> = {
  uptimePct: 0.30,
  consistencyPct: 0.25,
  acceptancePct: 0.20,
  payoutPct: 0.15,
  ageMonths: 0.10,
};

const LABELS:Record<keyof HealthFactors, string> = {
  uptimePct: 'Uptime',
  consistencyPct: 'Hashrate consistency',
  acceptancePct: 'Share acceptance',
  payoutPct: 'Payout consistency',
  ageMonths: 'Contract age',
};

function clamp01to100(n:number):number { return Math.max(0, Math.min(100, n)); }

export function computeHealth(f:HealthFactors):HealthScore {
  const ageScore = clamp01to100((f.ageMonths / 12) * 100);
  const values:Record<keyof HealthFactors, number> = {
    uptimePct: clamp01to100(f.uptimePct),
    consistencyPct: clamp01to100(f.consistencyPct),
    acceptancePct: clamp01to100(f.acceptancePct),
    payoutPct: clamp01to100(f.payoutPct),
    ageMonths: ageScore,
  };
  const factors:HealthFactorRow[] = (Object.keys(WEIGHTS) as (keyof HealthFactors)[]).map(key => ({
    key,
    label: LABELS[key],
    value: Math.round(values[key] * 10) / 10,
    weight: WEIGHTS[key],
    contribution: Math.round(values[key] * WEIGHTS[key] * 10) / 10,
  }));
  const score = Math.round(factors.reduce((s, x) => s + x.contribution, 0) * 10) / 10;
  const grade = score >= 93 ? 'A+' : score >= 87 ? 'A' : score >= 78 ? 'B' : score >= 65 ? 'C' : 'D';
  return { score, grade, factors, methodology: HEALTH_METHODOLOGY };
}

export function gradeTone(grade:string):'good'|'info'|'warn'|'bad' {
  if (grade === 'A+' || grade === 'A') return 'good';
  if (grade === 'B') return 'info';
  if (grade === 'C') return 'warn';
  return 'bad';
}