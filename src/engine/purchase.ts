// Contract purchase client.
//
// Talks to the platform API's purchase endpoint. The browser never computes the
// LTC amount that gets charged — the server quotes it from the live rate and
// returns the amount, the rate and the ledger transaction. This module only
// displays what the server decided, so the number a user sees is the number
// that was posted.
//
// Every refusal the server can return has a code, and each is surfaced as
// plain language rather than a generic failure.

type Env = Record<string, string | undefined>;
const env: Env = (import.meta as unknown as { env?: Env }).env ?? {};

const API_BASE = (env.VITE_API_BASE_URL || '').replace(/\/$/, '');

/** Purchases need the platform API; the static site alone cannot charge anyone. */
export function purchaseConfigured(): boolean {
  return Boolean(API_BASE);
}

export class PurchaseFailure extends Error {
  code: string;
  detail: Record<string, unknown>;
  constructor(code: string, message: string, detail: Record<string, unknown> = {}) {
    super(message);
    this.name = 'PurchaseFailure';
    this.code = code;
    this.detail = detail;
  }
}

const MESSAGES: Record<string, string> = {
  purchases_not_configured: 'Purchases are not enabled on this deployment yet.',
  price_unavailable: 'The LTC/USD rate could not be reached, so no amount can be quoted. Nothing was charged.',
  insufficient_funds: 'Your available balance does not cover this plan. Deposit first, then try again.',
  offer_sold_out: 'This plan sold out before your purchase completed.',
  offer_incomplete: 'This plan is missing a published price, hashrate or term, so it cannot be sold.',
  offer_not_found: 'That plan is no longer published.',
  invalid_quantity: 'Enter a whole number of slots between 1 and 50.',
  idempotency_key_required: 'The request was missing a purchase key. Reload and try again.',
  authentication_required: 'Your session expired. Sign in again to continue.',
  rate_limited: 'Too many attempts in a short time. Wait a minute and try again.',
};

export function describePurchaseError(code: string, fallback?: string): string {
  return MESSAGES[code] ?? fallback ?? 'The purchase could not be completed.';
}

async function call<T>(path: string, token: string, init: RequestInit = {}, timeoutMs = 20000): Promise<T> {
  if (!API_BASE) throw new PurchaseFailure('purchases_not_configured', MESSAGES.purchases_not_configured);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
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
  } finally {
    clearTimeout(timer);
  }
}

export interface BalanceReadout {
  availableLtc: number;
  accountCode: string;
  observedAt: string;
}

export async function fetchBalance(token: string): Promise<BalanceReadout> {
  const body = await call<{ availableLtc?: number; accountCode?: string; observedAt?: string }>(
    '/api/v1/balance',
    token,
  );
  return {
    availableLtc: typeof body.availableLtc === 'number' ? body.availableLtc : 0,
    accountCode: body.accountCode ?? '',
    observedAt: body.observedAt ?? new Date().toISOString(),
  };
}

export interface PurchaseQuote {
  quantity: number;
  priceUsd: number;
  ltcUsd: number;
  amountLtc: number;
  amountLtcText: string;
  hashrateGh: number;
  durationDays: number;
}

export interface PurchasedContract {
  id: string;
  name: string;
  status: string;
  hashrate: number;
  hashrate_unit: string;
  principal_ltc: string | null;
  starts_at: string | null;
  ends_at: string | null;
}

export interface PurchaseResult {
  contract: PurchasedContract;
  ledgerTransactionId: string | null;
  quote: PurchaseQuote;
  replayed: boolean;
}

/** A fresh key per attempt: a retry of the same key can never double-charge. */
export function newPurchaseKey(offerId: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `buy:${offerId}:${random}`;
}

export async function buyPlan(options: {
  token: string;
  offerId: string;
  quantity: number;
  idempotencyKey: string;
}): Promise<PurchaseResult> {
  return call<PurchaseResult>('/api/v1/contracts/purchase', options.token, {
    method: 'POST',
    body: JSON.stringify({
      offer_id: options.offerId,
      quantity: options.quantity,
      idempotency_key: options.idempotencyKey,
    }),
  });
}
