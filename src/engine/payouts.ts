// Withdrawals — the customer side.
//
// The API owns every rule: the address format, the balance, the daily allowance
// that comes from the plan, and the send itself. This module only asks and
// reports, so the browser can never decide how much is withdrawable.
import { useCallback, useEffect, useState } from 'react';
import { useAuthState } from './auth';
import { PurchaseFailure, apiBase, purchaseConfigured } from './purchase';

export interface PayoutRecord {
  id: string;
  address: string;
  amount_ltc: string;
  fee_ltc: string;
  status: string;
  txid: string | null;
  created_at: string;
}

export interface WithdrawalSummary {
  balanceLtc: number;
  dailyLtc: number;
  dailySource: 'plan' | 'base';
  planName: string | null;
  usedTodayLtc: number;
  remainingTodayLtc: number;
  minLtc: number;
  maxLtc: number;
  autoSend: boolean;
  nodeConfigured: boolean;
  history: PayoutRecord[];
}

export interface WithdrawalResult {
  payout: PayoutRecord & { status: string };
  sent: boolean;
  reason?: string;
  allowance?: { dailyLtc: number; remainingTodayLtc: number };
}

/** Same rule the API applies, so the form can say "that isn't an address" early. */
export function looksLikeLitecoinAddress(value: string): boolean {
  const v = (value || '').trim();
  if (!v || v.length > 90) return false;
  return /^ltc1[02-9ac-hj-np-z]{25,50}$/.test(v)
    || /^[LM3][1-9A-HJ-NP-Za-km-z]{25,34}$/.test(v);
}

const MESSAGES: Record<string, string> = {
  payouts_not_configured: 'Withdrawals are not enabled on this deployment yet.',
  withdrawals_locked: 'Withdrawals unlock with a mining plan. Activate one and your daily allowance appears here.',
  invalid_address: 'That does not look like a Litecoin address. It should start with ltc1, L, M or 3.',
  invalid_amount: 'Enter an amount greater than zero.',
  insufficient_funds: 'That is more than your available balance.',
  over_daily_limit: 'That is over your daily allowance. A bigger plan raises it.',
  below_minimum: 'That is below the smallest withdrawal this service accepts.',
  above_maximum: 'A single withdrawal is capped. Try a smaller amount.',
  broadcast_failed: 'The payment could not be sent, so nothing left your balance. Try again in a moment.',
  rate_limited: 'Too many attempts in a short time. Wait a minute and try again.',
  authentication_required: 'Your session expired. Sign in again.',
  email_not_verified: 'Confirm your email address before withdrawing — open the link we sent you, or resend it from the top of the screen.',
};

export function describeWithdrawalError(code: string, fallback?: string): string {
  return MESSAGES[code] ?? fallback ?? 'The withdrawal could not be requested.';
}

async function call<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const base = apiBase();
  if (!base) throw new PurchaseFailure('payouts_not_configured', MESSAGES.payouts_not_configured);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(`${base}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
        ...(init.headers as Record<string, string> | undefined),
      },
    });
    const text = await res.text();
    const body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    if (!res.ok) {
      const code = String(body.error ?? `http_${res.status}`);
      throw new PurchaseFailure(code, String(body.message ?? MESSAGES[code] ?? ''), (body.detail as Record<string, unknown>) ?? {});
    }
    return body as T;
  } catch (err) {
    if (err instanceof PurchaseFailure) throw err;
    throw new PurchaseFailure('network_error', 'Could not reach the withdrawal service. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
}

export function fetchWithdrawals(token: string): Promise<WithdrawalSummary> {
  return call<WithdrawalSummary>('/api/v1/payouts', token);
}

export function requestWithdrawal(options: { token: string; amountLtc: number; address: string }): Promise<WithdrawalResult> {
  return call<WithdrawalResult>('/api/v1/payouts', options.token, {
    method: 'POST',
    body: JSON.stringify({ amount_ltc: options.amountLtc, address: options.address }),
  });
}

export function useWithdrawals() {
  const auth = useAuthState();
  const token = auth.session?.access_token ?? null;
  const [summary, setSummary] = useState<WithdrawalSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!auth.ready) return;
    if (!token || !purchaseConfigured()) { setSummary(null); return; }
    let live = true;
    setLoading(true);
    fetchWithdrawals(token)
      .then((data) => { if (live) { setSummary(data); setError(null); } })
      .catch((err) => {
        if (!live) return;
        setSummary(null);
        setError(err instanceof PurchaseFailure ? describeWithdrawalError(err.code, err.message) : 'Withdrawals unavailable.');
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [auth.ready, token, tick]);

  return { summary, error, loading, reload };
}
