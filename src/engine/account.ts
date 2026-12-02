// Account data for the four-screen app.
//
// Balances come from the API (which reads the ledger, service-side). Plans,
// deposits and payouts come straight from Supabase under RLS, so a customer can
// only ever read their own rows. Nothing here invents a figure: a missing value
// stays null and the screen says so.
import { useCallback, useEffect, useState } from 'react';
import { getSupabase, useAuthState } from './auth';
import { fetchBalance, purchaseConfigured } from './purchase';

export interface PlanRow {
  id: string;
  name: string;
  status: 'pending' | 'active' | 'paused' | 'completed' | 'cancelled' | 'failed';
  hashrate: number;
  hashrate_unit: string;
  starts_at: string | null;
  ends_at: string | null;
  principal_ltc: string | null;
  created_at: string;
}

export interface DepositRow {
  id: string;
  txid: string;
  amount_ltc: string;
  confirmations: number;
  required_confirmations: number;
  status: 'detected' | 'confirming' | 'confirmed' | 'orphaned' | 'rejected';
  first_seen_at: string;
  confirmed_at: string | null;
}

export interface PayoutRow {
  id: string;
  destination_address: string;
  amount_ltc: string;
  fee_ltc: string;
  status: string;
  txid: string | null;
  created_at: string;
}

export interface AccountData {
  ready: boolean;
  balance: { LTC: number; USDT: number } | null;
  plans: PlanRow[];
  deposits: DepositRow[];
  payouts: PayoutRow[];
  minedTodayLtc: number | null;
  error: string | null;
}

const EMPTY: AccountData = {
  ready: false,
  balance: null,
  plans: [],
  deposits: [],
  payouts: [],
  minedTodayLtc: null,
  error: null,
};

/** Start of today in the browser's own timezone, as an ISO string. */
function startOfDay(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export function useAccountData() {
  const auth = useAuthState();
  const [data, setData] = useState<AccountData>(EMPTY);
  const [tick, setTick] = useState(0);
  const token = auth.session?.access_token ?? null;

  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!auth.ready || !token) return;
    let timer: number | undefined;
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') setTick((n) => n + 1);
    };
    const start = () => {
      if (timer !== undefined) window.clearInterval(timer);
      if (document.visibilityState === 'visible') {
        setTick((n) => n + 1);
        timer = window.setInterval(refreshWhenVisible, 60_000);
      }
    };
    document.addEventListener('visibilitychange', start);
    start();
    return () => {
      document.removeEventListener('visibilitychange', start);
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [auth.ready, token]);

  useEffect(() => {
    const sb = getSupabase();
    if (!auth.ready) return;
    if (!token || !sb) {
      setData({ ...EMPTY, ready: true });
      return;
    }
    let live = true;
    (async () => {
      const next: AccountData = { ...EMPTY, ready: true };

      const [plans, deposits, payouts, mined, balance] = await Promise.all([
        sb.from('mining_contracts')
          .select('id,name,status,hashrate,hashrate_unit,starts_at,ends_at,principal_ltc,created_at')
          .order('created_at', { ascending: false }),
        sb.from('deposits')
          .select('id,txid,amount_ltc,confirmations,required_confirmations,status,first_seen_at,confirmed_at')
          .order('first_seen_at', { ascending: false })
          .limit(20),
        sb.from('payouts')
          .select('id,destination_address,amount_ltc,fee_ltc,status,txid,created_at')
          .order('created_at', { ascending: false })
          .limit(20),
        sb.from('ledger_entries')
          .select('direction,amount,status')
          .eq('event_type', 'mining_reward')
          .eq('status', 'posted')
          .gte('created_at', startOfDay()),
        purchaseConfigured() && token
          ? fetchBalance(token).catch(() => null)
          : Promise.resolve(null),
      ]);

      if (Array.isArray(plans.data)) next.plans = plans.data as PlanRow[];
      if (Array.isArray(deposits.data)) next.deposits = deposits.data as DepositRow[];
      if (Array.isArray(payouts.data)) next.payouts = payouts.data as PayoutRow[];
      if (Array.isArray(mined.data)) {
        next.minedTodayLtc = (mined.data as { direction: string; amount: string | number }[])
          .reduce((sum, row) => sum + (row.direction === 'credit' ? 1 : -1) * Number(row.amount || 0), 0);
      }
      if (balance) next.balance = balance.balances;
      if (plans.error) next.error = plans.error.message;
      if (live) setData(next);
    })();
    return () => { live = false; };
  }, [auth.ready, token, tick]);

  return { ...data, reload, user: auth.user, session: auth.session };
}

export const isActivePlan = (p: PlanRow) => p.status === 'active';
export const latestPlan = (plans: PlanRow[]) => plans.find(isActivePlan) ?? plans[0] ?? null;

const PENDING_PAYOUT = new Set(['requested', 'reviewing', 'approved', 'broadcasting']);

export function payoutTotals(payouts: PayoutRow[]) {
  let waiting = 0;
  let paid = 0;
  for (const p of payouts) {
    const net = Number(p.amount_ltc || 0);
    if (PENDING_PAYOUT.has(p.status)) waiting += net;
    else if (p.status === 'confirmed') paid += net;
  }
  return { waiting, paid };
}

export function pendingDepositLtc(deposits: DepositRow[]): number {
  return deposits
    .filter((d) => d.status === 'detected' || d.status === 'confirming')
    .reduce((sum, d) => sum + Number(d.amount_ltc || 0), 0);
}
