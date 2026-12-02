// Contract purchase client.
//
// Settlement is LTC or USDT only. The browser never computes the amount that
// gets charged — the server quotes it and returns the figure it posted. This
// module displays the server's decision, and keeps the retry key stable so a
// failed attempt can be retried without risking a second charge.

type Env = Record<string, string | undefined>;
const env: Env = (import.meta as unknown as { env?: Env }).env ?? {};

const API_BASE = (env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export type PayAsset = 'LTC' | 'USDT';
export const PAY_ASSETS: PayAsset[] = ['LTC', 'USDT'];

/** Origin of the platform API, empty when this deployment has none. */
export function apiBase(): string {
  return API_BASE;
}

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
  balance_not_configured: 'Balances are not enabled on this deployment yet.',
  price_unavailable: 'The LTC price could not be reached, so no amount can be quoted. Nothing was charged.',
  insufficient_funds: 'That is more than your available balance. Add funds, then try again.',
  offer_sold_out: 'This plan sold out before your purchase completed.',
  offer_incomplete: 'This plan is missing a published price, hashrate or term, so it cannot be sold.',
  offer_not_found: 'That plan is no longer published.',
  unsupported_asset: 'Contracts can only be paid in LTC or USDT.',
  invalid_quantity: 'Enter a whole number of slots between 1 and 50.',
  idempotency_key_required: 'The request was missing a purchase key. Reload and try again.',
  authentication_required: 'Your session expired. Sign in again to continue.',
  email_not_verified: 'Confirm your email address first — open the link we sent you, or resend it from the top of the screen.',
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
  } catch (err) {
    // A network failure is not a refusal: say so plainly rather than blaming the plan.
    if (err instanceof PurchaseFailure) throw err;
    throw new PurchaseFailure('network_error', 'Could not reach the purchase service. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
}

export interface BalanceReadout {
  balances: Record<PayAsset, number>;
  accounts: Record<string, string>;
  observedAt: string;
}

export async function fetchBalance(token: string): Promise<BalanceReadout> {
  const body = await call<{
    balances?: Partial<Record<PayAsset, number>>;
    accounts?: Record<string, string>;
    availableLtc?: number;
    observedAt?: string;
  }>('/api/v1/balance', token);
  return {
    balances: {
      LTC: typeof body.balances?.LTC === 'number' ? body.balances.LTC : body.availableLtc ?? 0,
      USDT: typeof body.balances?.USDT === 'number' ? body.balances.USDT : 0,
    },
    accounts: body.accounts ?? {},
    observedAt: body.observedAt ?? new Date().toISOString(),
  };
}

export interface PurchaseQuote {
  asset: PayAsset;
  quantity: number;
  priceUsd: number;
  ltcUsd: number | null;
  amount: number;
  amountText: string;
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

/**
 * A key that stays stable while the user retries. Generated once per
 * plan+quantity+asset attempt, so a timeout followed by a retry cannot charge
 * twice — the server returns the same contract instead.
 */
export function newPurchaseKey(parts: { offerId: string; quantity: number; asset: PayAsset }): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `buy:${parts.asset}:${parts.offerId}:${parts.quantity}:${random}`;
}

export async function buyPlan(options: {
  token: string;
  offerId: string;
  quantity: number;
  asset: PayAsset;
  idempotencyKey: string;
}): Promise<PurchaseResult> {
  return call<PurchaseResult>('/api/v1/contracts/purchase', options.token, {
    method: 'POST',
    body: JSON.stringify({
      offer_id: options.offerId,
      quantity: options.quantity,
      asset: options.asset,
      idempotency_key: options.idempotencyKey,
    }),
  });
}
