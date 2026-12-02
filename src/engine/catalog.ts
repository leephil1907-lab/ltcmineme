// Contract inventory — operator-configured plans fetched from the platform
// database at runtime. There are no hardcoded plans, prices or performance
// figures anywhere in this codebase: until real inventory exists in the
// database, the marketplace reports that it is empty.
export interface MarketOffer {
  id: string;
  name: string;
  tier: string | null;
  hashrate_gh: number | null;
  duration_days: number | null;
  price_usd: number | null;
  maintenance_per_gh_day_usd: number | null;
  equipment: string | null;
  location: string | null;
  available_slots: number | null;
  daily_withdrawal_ltc?: number | null;
  updated_at: string | null;
}

type Env = Record<string, string | undefined>;
const env: Env = (import.meta as unknown as { env?: Env }).env ?? {};

/** Returns DB config when the deployment has been given Supabase credentials. */
export function catalogConfig(): { url: string; key: string } | null {
  const url = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

export async function fetchOffers(): Promise<MarketOffer[]> {
  const cfg = catalogConfig();
  if (!cfg) throw new Error('not_configured');
  const res = await fetch(`${cfg.url}/rest/v1/market_offers?select=*&order=price_usd.asc`, {
    headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
  });
  if (!res.ok) throw new Error(`catalog request failed (HTTP ${res.status})`);
  return (await res.json()) as MarketOffer[];
}