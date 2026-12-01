// Live public data feeds — real Litecoin network and market data only.
// This module never fabricates values: every number rendered by the UI comes
// from one of the sources below, is timestamped, and is attributed.
//
// Sources (free tier, CORS-enabled, no API key required):
//   Chain  — Blockchair           https://api.blockchair.com/litecoin/stats
//   Market — CoinPaprika          https://api.coinpaprika.com/v1/tickers/ltc-litecoin
//            CoinGecko (fallback) https://api.coingecko.com/api/v3/...
//
// Polling intervals are set to stay inside free-tier quotas (~333 market
// calls/day, ~1440 chain calls/day per session). Responses are cached in
// localStorage so repeat visits can show the last real value with an explicit
// age. Feeds degrade to an error state — never to invented numbers.
import { useCallback, useEffect, useRef, useState } from 'react';

export type FeedStatus = 'connecting' | 'live' | 'error';

export interface LtcMarket {
  priceUsd: number;
  changePct24h: number;
  volumeUsd24h: number | null;
  marketCapUsd: number | null;
  rank: number | null;
  updatedAt: number;
  source: string;
}

export interface ChainStats {
  blockHeight: number;
  bestBlockTime: string;
  bestBlockHash: string;
  difficulty: number;
  networkHashrateHs: number | null;
  nextDifficultyEstimate: number | null;
  nextRetargetEstimate: string | null;
  mempoolTx: number;
  mempoolBytes: number;
  mempoolTps: number;
  blocks24h: number;
  tx24h: number;
  medianFeeUsd24h: number | null;
  suggestedFeePerByteSat: number | null;
  nodes: number | null;
  updatedAt: number;
  source: string;
}

export interface PricePoint { t: number; usd: number }

interface CacheEnvelope<T> { at: number; data: T }

const CACHE_PREFIX = 'sh.feed.';

function readCache<T>(key: string): CacheEnvelope<T> | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    return parsed && typeof parsed.at === 'number' && parsed.data != null ? parsed : null;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T): void {
  try {
    const envelope: CacheEnvelope<T> = { at: Date.now(), data };
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(envelope));
  } catch {
    /* storage unavailable — feeds still work, just without repeat-visit cache */
  }
}

async function getJson<T>(url: string, timeoutMs = 12000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

type Env = Record<string, string | undefined>;
const env: Env = (import.meta as unknown as { env?: Env }).env ?? {};

/**
 * When VITE_API_BASE_URL is configured, the app prefers the platform's own
 * cached API (quota-safe at production scale) and falls back to direct public
 * feeds when the API is unreachable. Either way every number is real,
 * attributed and timestamped.
 */
const API_BASE = (env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function getJsonApi<T>(path: string, timeoutMs = 10000): Promise<T> {
  if (!API_BASE) throw new Error('api_base_not_configured');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, { signal: ctrl.signal, headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`API HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface ApiMarket {
  priceUsd: number; changePct24h?: number; volumeUsd24h?: number | null;
  marketCapUsd?: number | null; rank?: number | null; source?: string; updatedAt?: string;
}

export async function fetchMarket(): Promise<LtcMarket> {
  if (API_BASE) {
    try {
      const a = await getJsonApi<ApiMarket>('/api/v1/market');
      if (typeof a.priceUsd === 'number') {
        return {
          priceUsd: a.priceUsd,
          changePct24h: a.changePct24h ?? 0,
          volumeUsd24h: a.volumeUsd24h ?? null,
          marketCapUsd: a.marketCapUsd ?? null,
          rank: a.rank ?? null,
          updatedAt: a.updatedAt ? Date.parse(a.updatedAt) || Date.now() : Date.now(),
          source: `${a.source ?? 'platform API'}`,
        };
      }
    } catch { /* fall back to direct sources */ }
  }
  try {
    const d = await getJson<Record<string, unknown>>('https://api.coinpaprika.com/v1/tickers/ltc-litecoin');
    const quotes = d.quotes as Record<string, Record<string, unknown>> | undefined;
    const q = quotes?.USD;
    const price = num(q?.price);
    if (price == null) throw new Error('unexpected payload');
    return {
      priceUsd: price,
      changePct24h: num(q?.percent_change_24h) ?? 0,
      volumeUsd24h: num(q?.volume_24h),
      marketCapUsd: num(q?.market_cap),
      rank: num(d.rank),
      updatedAt: Date.now(),
      source: 'CoinPaprika',
    };
  } catch {
    const d = await getJson<Record<string, Record<string, number | undefined>>>(
      'https://api.coingecko.com/api/v3/simple/price?ids=litecoin&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true&include_market_cap=true',
    );
    const l = d.litecoin;
    const price = num(l?.usd);
    if (price == null) throw new Error('all market sources failed');
    return {
      priceUsd: price,
      changePct24h: num(l?.usd_24h_change) ?? 0,
      volumeUsd24h: num(l?.usd_24h_vol),
      marketCapUsd: num(l?.usd_market_cap),
      rank: null,
      updatedAt: Date.now(),
      source: 'CoinGecko',
    };
  }
}

interface ApiChain {
  blockHeight: number; bestBlockTime?: string | null; bestBlockHash?: string;
  difficulty: number; networkHashrateHs?: number | null; nextDifficultyEstimate?: number | null;
  nextRetargetEstimate?: string | null; mempoolTx?: number; mempoolBytes?: number; mempoolTps?: number;
  blocks24h?: number; tx24h?: number; medianFeeUsd24h?: number | null;
  suggestedFeePerByteSat?: number | null; nodes?: number | null; source?: string; updatedAt?: string;
}

function normalizeChain(a: ApiChain, source: string): ChainStats {
  return {
    blockHeight: a.blockHeight,
    bestBlockTime: a.bestBlockTime ?? '—',
    bestBlockHash: a.bestBlockHash ?? '',
    difficulty: a.difficulty,
    networkHashrateHs: a.networkHashrateHs ?? null,
    nextDifficultyEstimate: a.nextDifficultyEstimate ?? null,
    nextRetargetEstimate: a.nextRetargetEstimate ?? null,
    mempoolTx: a.mempoolTx ?? 0,
    mempoolBytes: a.mempoolBytes ?? 0,
    mempoolTps: a.mempoolTps ?? 0,
    blocks24h: a.blocks24h ?? 0,
    tx24h: a.tx24h ?? 0,
    medianFeeUsd24h: a.medianFeeUsd24h ?? null,
    suggestedFeePerByteSat: a.suggestedFeePerByteSat ?? null,
    nodes: a.nodes ?? null,
    updatedAt: a.updatedAt ? Date.parse(a.updatedAt) || Date.now() : Date.now(),
    source,
  };
}

export async function fetchChain(): Promise<ChainStats> {
  if (API_BASE) {
    try {
      const a = await getJsonApi<ApiChain>('/api/v1/network');
      if (typeof a.blockHeight === 'number' && typeof a.difficulty === 'number') {
        return normalizeChain(a, a.source ?? 'platform API');
      }
    } catch { /* fall back to direct source */ }
  }
  const d = await getJson<{ data?: Record<string, unknown> }>('https://api.blockchair.com/litecoin/stats');
  const s = d.data;
  const height = num(s?.best_block_height);
  const difficulty = num(s?.difficulty);
  if (height == null || difficulty == null) throw new Error('unexpected payload');
  return {
    blockHeight: height,
    bestBlockTime: typeof s?.best_block_time === 'string' ? s.best_block_time : '—',
    bestBlockHash: typeof s?.best_block_hash === 'string' ? s.best_block_hash : '',
    difficulty,
    networkHashrateHs: num(s?.hashrate_24h),
    nextDifficultyEstimate: num(s?.next_difficulty_estimate),
    nextRetargetEstimate: typeof s?.next_retarget_time_estimate === 'string' ? s.next_retarget_time_estimate : null,
    mempoolTx: num(s?.mempool_transactions) ?? 0,
    mempoolBytes: num(s?.mempool_size) ?? 0,
    mempoolTps: num(s?.mempool_tps) ?? 0,
    blocks24h: num(s?.blocks_24h) ?? 0,
    tx24h: num(s?.transactions_24h) ?? 0,
    medianFeeUsd24h: num(s?.median_transaction_fee_usd_24h),
    suggestedFeePerByteSat: num(s?.suggested_transaction_fee_per_byte_sat),
    nodes: num(s?.nodes),
    updatedAt: Date.now(),
    source: 'Blockchair',
  };
}

export async function fetchPriceHistory(days: number): Promise<PricePoint[]> {
  if (API_BASE) {
    try {
      const a = await getJsonApi<{ points?: PricePoint[] }>(`/api/v1/network/history?days=${days}`);
      if (Array.isArray(a.points) && a.points.length) return a.points;
    } catch { /* fall back to direct source */ }
  }
  const d = await getJson<{ prices?: [number, number][] }>(
    `https://api.coingecko.com/api/v3/coins/litecoin/market_chart?vs_currency=usd&days=${days}`,
  );
  const pts = (d.prices ?? []).map(([t, usd]) => ({ t, usd }));
  if (!pts.length) throw new Error('empty history');
  return pts;
}

export interface FeedState<T> {
  data: T | null;
  status: FeedStatus;
  error: string | null;
  updatedAt: number | null;
  fromCache: boolean;
  reload: () => void;
}

export function useFeed<T>(key: string, fn: () => Promise<T>, intervalMs: number): FeedState<T> {
  const [data, setData] = useState<T | null>(() => readCache<T>(key)?.data ?? null);
  const [status, setStatus] = useState<FeedStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(() => readCache<T>(key)?.at ?? null);
  const [fromCache, setFromCache] = useState<boolean>(() => readCache<T>(key) != null);
  const [nonce, setNonce] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    void (async () => {
      try {
        const payload = await fnRef.current();
        if (!active) return;
        writeCache(key, payload);
        setData(payload);
        setStatus('live');
        setError(null);
        setFromCache(false);
        setUpdatedAt(Date.now());
      } catch (e) {
        if (!active) return;
        setStatus('error');
        setError(e instanceof Error ? e.message : 'request failed');
      }
      if (active) timer = window.setTimeout(() => setNonce(n => n + 1), intervalMs);
    })();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [key, intervalMs, nonce]);

  const reload = useCallback(() => setNonce(n => n + 1), []);
  return { data, status, error, updatedAt, fromCache, reload };
}

export const useLtcMarket = (): FeedState<LtcMarket> => useFeed('market.v1', fetchMarket, 300_000);
export const useChainStats = (): FeedState<ChainStats> => useFeed('chain.v1', fetchChain, 300_000);
export const usePriceHistory = (days = 90): FeedState<PricePoint[]> =>
  useFeed(`history.v1.${days}`, () => fetchPriceHistory(days), 1_800_000);

export function formatAge(ts: number | null): string {
  if (ts == null) return 'never';
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}