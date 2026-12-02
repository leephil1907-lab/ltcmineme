import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { formatNumber, formatUsd } from '../../engine';
import { fetchOffers } from '../../engine/catalog';
import type { MarketOffer } from '../../engine/catalog';
import { useFeed, useLtcMarket } from '../../engine/live';
import { useAccountData } from '../../engine/account';
import { useAuthState } from '../../engine/auth';
import {
  PAY_ASSETS, PurchaseFailure, buyPlan, describePurchaseError, newPurchaseKey, purchaseConfigured,
} from '../../engine/purchase';
import type { PayAsset } from '../../engine/purchase';

const LTC = (n: number) => n.toFixed(8);

export default function Plans({ onDone }: { onDone: () => void }) {
  const catalog = useFeed('catalog.v1', fetchOffers, 600_000);
  const market = useLtcMarket();
  const acct = useAccountData();
  const auth = useAuthState();
  const token = auth.session?.access_token ?? null;
  const price = market.data?.priceUsd ?? null;

  const [offer, setOffer] = useState<MarketOffer | null>(null);
  const [asset, setAsset] = useState<PayAsset>('LTC');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const usdtAvailable = (acct.balance?.USDT ?? 0) > 0;
  useEffect(() => { if (!usdtAvailable && asset === 'USDT') setAsset('LTC'); }, [usdtAvailable, asset]);

  const inFlight = useRef(false);
  const attemptKey = useRef<string | null>(null);

  const offers = catalog.data ?? [];

  const quote = useMemo(() => {
    if (!offer || offer.price_usd == null) return null;
    const amount = asset === 'USDT' ? offer.price_usd : price ? offer.price_usd / price : null;
    return amount == null ? null : { amount };
  }, [offer, asset, price]);

  const available = asset === 'USDT' ? (acct.balance?.USDT ?? 0) : (acct.balance?.LTC ?? 0);
  const short = quote != null && available + 1e-9 < quote.amount;

  function open(o: MarketOffer) {
    setOffer(o); setError(null); setDone(null); attemptKey.current = null;
  }

  async function confirm() {
    if (!offer || !token || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      if (!attemptKey.current) attemptKey.current = newPurchaseKey({ offerId: offer.id, quantity: 1, asset });
      await buyPlan({ token, offerId: offer.id, quantity: 1, asset, idempotencyKey: attemptKey.current });
      attemptKey.current = null;
      setDone(offer.name);
      setOffer(null);
      acct.reload();
      void catalog.reload();
    } catch (err) {
      setError(err instanceof PurchaseFailure
        ? describePurchaseError(err.code, err.message)
        : 'That did not go through. Nothing was charged.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="cn-stack">
      <div>
        <h1 className="cn-h1">Plans</h1>
        <p className="cn-lede">Pick a plan. Your hashrate starts right after you pay.</p>
      </div>

      {done && (
        <div className="cn-card tight" style={{ borderColor: 'rgba(61,220,151,.4)' }}>
          <div className="cn-row" style={{ border: 0, padding: 0 }}>
            <span className="cn-row-icon" style={{ color: 'var(--emerald)' }}><CheckCircle2 size={17} /></span>
            <span className="cn-row-main">
              <b>{done} is mining</b>
              <small>It is on your dashboard now, with its hashrate and end date.</small>
            </span>
            <button className="cn-act" style={{ padding: '9px 12px' }} onClick={onDone}>Open</button>
          </div>
        </div>
      )}

      {!purchaseConfigured() && (
        <div className="cn-card"><div className="cn-empty">
          <b>Buying is not switched on yet</b>
          <span>This site cannot reach the purchase service, so plans can be seen but not bought.</span>
        </div></div>
      )}

      {catalog.status === 'error' && offers.length === 0 && (
        <div className="cn-card"><div className="cn-empty">
          <b>Plans could not load</b>
          <span>{catalog.error ?? 'The request failed.'}</span>
          <button className="cn-act" style={{ marginTop: 8 }} onClick={catalog.reload}>Try again</button>
        </div></div>
      )}

      {catalog.status !== 'error' && offers.length === 0 && (
        <div className="cn-card"><div className="cn-empty">
          <b>No plans on sale yet</b>
          <span>New plans appear here as soon as they are published.</span>
        </div></div>
      )}

      <div className="cn-plan-grid">
        {offers.map((o) => {
          const soldOut = o.available_slots != null && o.available_slots <= 0;
          return (
            <button className="cn-offer" key={o.id} onClick={() => open(o)} disabled={soldOut} style={soldOut ? { opacity: 0.55 } : undefined}>
              <div className="cn-offer-top">
                <b>{o.name}</b>
                <span>{o.price_usd != null ? formatUsd(o.price_usd) : '—'}</span>
              </div>
              <div className="cn-offer-facts">
                <span>{o.hashrate_gh != null ? `${formatNumber(o.hashrate_gh, 0)} GH/s` : '—'}</span>
                <span>{o.duration_days != null ? `${o.duration_days} days` : '—'}</span>
                <span>{soldOut ? 'Sold out' : o.available_slots != null ? `${o.available_slots} left` : 'Available'}</span>
                {o.daily_withdrawal_ltc != null && (
                  <span style={{ color: 'var(--cyan)' }}>Withdraw {o.daily_withdrawal_ltc} LTC/day</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {offer && (
        <div className="cn-sheet-back" onClick={() => !busy && setOffer(null)}>
          <div className="cn-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <div className="cn-label">Buy plan</div>
                <h3>{offer.name}</h3>
                <p>
                  {formatNumber(offer.hashrate_gh ?? 0, 0)} GH/s for {offer.duration_days ?? '—'} days
                  {offer.daily_withdrawal_ltc != null ? ` · withdraw ${offer.daily_withdrawal_ltc} LTC/day` : ''}
                </p>
              </div>
              <button className="cn-round" onClick={() => !busy && setOffer(null)} aria-label="Close"><X size={16} /></button>
            </div>

            <div className="cn-duo">
              <div><span>Price</span><b>{formatUsd(offer.price_usd ?? 0)}</b></div>
              <div><span>You pay</span><b>{quote ? `${LTC(quote.amount)} ${asset}` : '—'}</b></div>
            </div>

            <div className="cn-field">
              <span>Pay with</span>
              <div className="cn-seg">
                {PAY_ASSETS.filter((a) => a === 'LTC' || usdtAvailable).map((a) => (
                  <button key={a} className={asset === a ? 'on' : ''} onClick={() => { setAsset(a); attemptKey.current = null; }}>
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <div className="cn-note">
              {!usdtAvailable ? 'Plans are paid in LTC. ' : ''}You have {LTC(available)} {asset}.
              {short && quote ? ` You need ${LTC(quote.amount - available)} ${asset} more.` : ''}
              {asset === 'LTC' && price == null ? ' Waiting for the live LTC price.' : ''}
            </div>

            {error && <div className="cn-err">{error}</div>}

            <button className="cn-act primary" style={{ marginTop: 16, width: '100%' }}
              disabled={busy || !quote || short || !token} onClick={() => void confirm()}>
              {busy ? 'Buying…' : short ? `Not enough ${asset}` : 'Confirm purchase'}
            </button>
            <div className="cn-note">Amount is locked when you confirm. Paid from your balance; if it fails, nothing is charged.</div>
          </div>
        </div>
      )}
    </div>
  );
}
