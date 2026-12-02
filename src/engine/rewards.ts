// What mining pays right now.
//
// The rate is computed server-side from the live network hashrate and the
// chain's fixed daily issuance, minus the pool fee. The console shows the same
// figure the emission job uses, so an estimate and a credit never disagree.
import { useFeed } from './live';
import { apiBase } from './purchase';

export interface MiningRate {
  ltcPerGhPerDay: number;
  ltcPerGhPerHour: number;
  grossLtcPerGhPerDay: number;
  poolFeePct: number;
  networkHashrateHs: number;
  source: string | null;
  observedAt: string;
}

export async function fetchMiningRate(): Promise<MiningRate> {
  const base = apiBase();
  if (!base) throw new Error('rewards_not_configured');
  const res = await fetch(`${base}/api/v1/mining/rate`, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`rate request failed (HTTP ${res.status})`);
  return (await res.json()) as MiningRate;
}

export const useMiningRate = () => useFeed('mining.rate.v1', fetchMiningRate, 300_000);
