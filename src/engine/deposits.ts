// Deposits — the customer side.
//
// The address comes from the platform's own Litecoin node and is stored against
// the account. Nothing here derives or invents an address; when the node is not
// connected the screen says deposits are closed.
import { useCallback, useEffect, useState } from 'react';
import { useAuthState } from './auth';
import { PurchaseFailure, apiBase, purchaseConfigured } from './purchase';

export interface DepositRecord {
  id: string;
  txid: string;
  amount_ltc: string;
  confirmations: number;
  required_confirmations: number;
  status: 'detected' | 'confirming' | 'confirmed' | 'orphaned' | 'rejected';
  first_seen_at: string;
  confirmed_at: string | null;
  credited: boolean;
  ledger_transaction_id: string | null;
}

export interface DepositOverview {
  availability: {
    asset: string;
    network: string;
    open: boolean;
    requiredConfirmations: number;
    reason: string | null;
    message: string | null;
  };
  asset: string;
  network: string;
  address: string | null;
  address_issued_at: string | null;
  deposits: DepositRecord[];
  totals: { confirmedLtc: string; pendingLtc: string };
  observedAt: string;
}

const MESSAGES: Record<string, string> = {
  deposits_not_configured: 'Funding is not enabled on this deployment yet.',
  deposits_not_open:
    'Deposits are closed right now: the Litecoin node is not connected, so no address can be issued. Nothing has been lost — try again shortly.',
  address_generation_failed: 'The node could not issue an address. Try again in a moment.',
  deposit_watcher_not_configured:
    'Automatic checking is not switched on, so deposits are credited on the platform’s regular pass.',
  rate_limited: 'Too many attempts in a short time. Wait a minute and try again.',
  authentication_required: 'Your session expired. Sign in again.',
};

export function describeDepositError(code: string, fallback?: string): string {
  return MESSAGES[code] ?? fallback ?? 'The deposit address could not be loaded.';
}

async function call<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const base = apiBase();
  if (!base) throw new PurchaseFailure('deposits_not_configured', MESSAGES.deposits_not_configured);
  const res = await fetch(`${base}${path}`, {
    ...init,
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
}

export function useDeposits() {
  const auth = useAuthState();
  const token = auth.session?.access_token ?? null;
  const [overview, setOverview] = useState<DepositOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  const hasPending = Boolean(overview?.deposits.some((d) => d.status === 'detected' || d.status === 'confirming'));

  useEffect(() => {
    if (!token || !hasPending) return;
    const poll = () => {
      if (document.visibilityState === 'visible') setTick((n) => n + 1);
    };
    const timer = window.setInterval(poll, 30_000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [token, hasPending]);

  useEffect(() => {
    if (!auth.ready) return;
    if (!token || !purchaseConfigured()) { setOverview(null); return; }
    let live = true;
    setLoading(true);
    call<DepositOverview>('/api/v1/deposits', token)
      .then((data) => { if (live) { setOverview(data); setError(null); } })
      .catch((err) => {
        if (!live) return;
        setOverview(null);
        setError(err instanceof PurchaseFailure ? describeDepositError(err.code, err.message) : 'Funding is unavailable right now.');
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [auth.ready, token, tick]);

  const createAddress = useCallback(async () => {
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    try {
      await call('/api/v1/deposits/address', token, { method: 'POST' });
      reload();
    } catch (err) {
      setError(err instanceof PurchaseFailure ? describeDepositError(err.code, err.message) : 'An address could not be issued.');
    } finally {
      setBusy(false);
    }
  }, [token, busy, reload]);

  const checkNow = useCallback(async () => {
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    setCheckMessage(null);
    try {
      const result = await call<Record<string, unknown>>('/api/v1/deposits/check', token, { method: 'POST' });
      const detected = Number(result.detected || 0);
      const confirming = Number(result.confirming || 0);
      const confirmed = Number(result.confirmed || 0);
      const waiting = detected + confirming;
      setCheckMessage(waiting || confirmed
        ? `Checked just now — ${confirmed} confirmed, ${waiting} still waiting.`
        : 'Checked just now — no new payments.');
      reload();
    } catch (err) {
      setError(err instanceof PurchaseFailure ? describeDepositError(err.code, err.message) : 'The check could not run.');
    } finally {
      setBusy(false);
    }
  }, [token, busy, reload]);

  return { overview, error, loading, busy, checkMessage, reload, createAddress, checkNow, token };
}
