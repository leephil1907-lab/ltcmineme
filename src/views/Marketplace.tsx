import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, PackageSearch, ShoppingCart, Wallet } from 'lucide-react';
import { LiveTag } from '../components/LiveTag';
import { Badge, EmptyState, Panel, SkeletonBlock } from '../components/ui';
import { formatNumber, formatUsd } from '../engine';
import { useAuthState } from '../engine/auth';
import { catalogConfig, fetchOffers } from '../engine/catalog';
import type { MarketOffer } from '../engine/catalog';
import { useFeed, useLtcMarket } from '../engine/live';
import {
  PAY_ASSETS,
  PurchaseFailure,
  buyPlan,
  describePurchaseError,
  fetchBalance,
  newPurchaseKey,
  purchaseConfigured,
} from '../engine/purchase';
import type { BalanceReadout, PayAsset, PurchaseResult } from '../engine/purchase';

function OfferRow({ o, onSelect }: { o: MarketOffer; onSelect: (offer: MarketOffer) => void }) {
  const soldOut = o.available_slots != null && o.available_slots <= 0;
  const sellable = o.price_usd != null && o.hashrate_gh != null && o.duration_days != null && !soldOut;
  return (
    <tr>
      <td data-label="Plan"><b>{o.name}</b>{o.tier ? <span className="tx-ref" style={{ marginLeft: 8 }}>{o.tier}</span> : null}</td>
      <td data-label="Hashrate" className="num">{o.hashrate_gh != null ? `${formatNumber(o.hashrate_gh, 2)} GH/s` : '—'}</td>
      <td data-label="Duration" className="num">{o.duration_days != null ? `${o.duration_days} d` : '—'}</td>
      <td data-label="Price" className="num">{o.price_usd != null ? formatUsd(o.price_usd) : '—'}</td>
      <td data-label="Maintenance" className="num">{o.maintenance_per_gh_day_usd != null ? `$${o.maintenance_per_gh_day_usd.toFixed(4)}/GH/d` : '—'}</td>
      <td data-label="Equipment">{o.equipment ?? '—'}</td>
      <td data-label="Location">{o.location ?? '—'}</td>
      <td data-label="Slots" className="num">{o.available_slots != null ? formatNumber(o.available_slots, 0) : '—'}</td>
      <td data-label="Buy">
        {sellable ? (
          <button className="btn primary sm" onClick={() => onSelect(o)}>Buy</button>
        ) : (
          <span className="muted" style={{ fontSize: 11.5 }}>{soldOut ? 'Sold out' : 'Not sellable'}</span>
        )}
      </td>
    </tr>
  );
}

export default function Marketplace() {
  const market = useLtcMarket();
  const m = market.data;
  const cfg = catalogConfig();
  const inventory = useFeed<MarketOffer[]>('catalog.v1', fetchOffers, 600_000);
  const auth = useAuthState();
  const token = auth.session?.access_token ?? null;

  const [balance, setBalance] = useState<BalanceReadout | null>(null);
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MarketOffer | null>(null);
  const [asset, setAsset] = useState<PayAsset>('LTC');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PurchaseResult | null>(null);

  // Guards against a double click landing two requests before React re-renders.
  const inFlight = useRef(false);
  // One key per attempt: retries after a failure reuse it, so no double charge.
  const attemptKey = useRef<string | null>(null);

  const loadBalance = useCallback(async () => {
    if (!token || !purchaseConfigured()) { setBalance(null); return; }
    try {
      setBalance(await fetchBalance(token));
      setBalanceError(null);
    } catch (err) {
      setBalance(null);
      setBalanceError(
        err instanceof PurchaseFailure ? describePurchaseError(err.code, err.message) : 'Balance unavailable.',
      );
    }
  }, [token]);

  useEffect(() => { void loadBalance(); }, [loadBalance]);

  function choose(offer: MarketOffer) {
    setSelected(offer);
    setQuantity(1);
    setError(null);
    setResult(null);
    attemptKey.current = null;
  }

  function changeQuantity(next: number) {
    setQuantity(next);
    attemptKey.current = null; // a different quantity is a different purchase
  }

  const quote = useMemo(() => {
    if (!selected || !m) return null;
    const price = selected.price_usd;
    const hashrate = selected.hashrate_gh;
    const term = selected.duration_days;
    if (price == null || hashrate == null || term == null) return null;
    const usd = price * quantity;
    const amount = asset === 'USDT' ? usd : usd / m.priceUsd;
    return { usd, amount, hashrateGh: hashrate * quantity, term, ltcUsd: m.priceUsd };
  }, [selected, quantity, asset, m]);

  const available = balance?.balances[asset] ?? 0;
  const affordable = quote != null && balance != null && available + 1e-9 >= quote.amount;

  async function submit() {
    if (!selected || !token || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      if (!attemptKey.current) {
        attemptKey.current = newPurchaseKey({ offerId: selected.id, quantity, asset });
      }
      const purchased = await buyPlan({
        token,
        offerId: selected.id,
        quantity,
        asset,
        idempotencyKey: attemptKey.current,
      });
      setResult(purchased);
      setSelected(null);
      attemptKey.current = null;
      // Balance first: it is the number the user came to see change.
      await loadBalance();
      void inventory.reload();
    } catch (err) {
      setError(
        err instanceof PurchaseFailure
          ? describePurchaseError(err.code, err.message)
          : 'The purchase could not be completed. Nothing was charged.',
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '76ch' }}>
          Available mining plans are published against real mining capacity. This marketplace lists
          <b> only plans that exist</b> — priced, staffed and verified. It does not render sample pricing,
          placeholder tiers or synthetic availability.
        </p>
        <span className="row" style={{ gap: 12 }}>
          <LiveTag feed={market} source={m?.source} />
          {cfg && <LiveTag feed={inventory} source="plan listings" />}
        </span>
      </div>

      <Panel
        title="Your balance"
        sub="Money you can spend on a plan — LTC or USDT"
        action={
          token && purchaseConfigured()
            ? <button className="btn ghost sm" onClick={() => void loadBalance()}>Refresh</button>
            : undefined
        }
      >
        {!auth.configured ? (
          <EmptyState title="Accounts are not set up on this site yet" desc="Without an account backend there is no balance to show." />
        ) : !auth.ready ? (
          <SkeletonBlock style={{ width: '100%', height: 44 }} />
        ) : !token ? (
          <EmptyState
            title="Sign in to see your balance"
            desc="Your balance comes from confirmed deposits. Sign in to view it and to buy a plan."
            action={<a className="btn primary sm" href="#/login">Sign in</a>}
          />
        ) : !purchaseConfigured() ? (
          <EmptyState
            title="Purchases are not enabled on this site yet"
            desc="This page cannot reach the purchase service, so nothing can be bought and no balance is invented."
          />
        ) : balanceError ? (
          <EmptyState title="Balance unavailable" desc={balanceError} action={<button className="btn ghost sm" onClick={() => void loadBalance()}>Retry</button>} />
        ) : !balance ? (
          <SkeletonBlock style={{ width: '100%', height: 44 }} />
        ) : (
          <div className="row wrap" style={{ gap: 26, alignItems: 'baseline' }}>
            <span>
              <span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>Litecoin</span>
              <b className="num" style={{ fontSize: 24 }}>{balance.balances.LTC.toFixed(8)}</b>
              <span className="muted" style={{ marginLeft: 8 }}>LTC</span>
            </span>
            <span>
              <span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>Tether</span>
              <b className="num" style={{ fontSize: 24 }}>{balance.balances.USDT.toFixed(8)}</b>
              <span className="muted" style={{ marginLeft: 8 }}>USDT</span>
            </span>
            {m && balance.balances.LTC > 0 && (
              <span>
                <span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>LTC value</span>
                <b className="num" style={{ fontSize: 16 }}>{formatUsd(balance.balances.LTC * m.priceUsd)}</b>
              </span>
            )}
            <span className="muted" style={{ fontSize: 11.8 }}>
              <Wallet size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              Confirmed deposits only
            </span>
          </div>
        )}
      </Panel>

      {result && (
        <Panel
          title="Contract active"
          sub={`Ledger transaction ${result.ledgerTransactionId ?? '—'}`}
          action={<Badge tone="good">activated</Badge>}
        >
          <div className="row wrap" style={{ gap: 22, alignItems: 'baseline' }}>
            <span><CheckCircle2 size={16} style={{ color: 'var(--emerald)', verticalAlign: '-3px', marginRight: 6 }} />
              <b>{result.contract.name}</b></span>
            <span className="num">{result.contract.hashrate} {result.contract.hashrate_unit}</span>
            <span className="muted">
              Charged <b className="num">{result.quote.amountText} {result.quote.asset}</b>
              {result.quote.asset === 'LTC' && result.quote.ltcUsd != null ? ` at $${result.quote.ltcUsd.toFixed(2)}/LTC` : ''}
            </span>
            {result.contract.ends_at && (
              <span className="muted">Ends {new Date(result.contract.ends_at).toLocaleDateString()}</span>
            )}
          </div>
          <p className="methodology" style={{ marginTop: 12, marginBottom: 0 }}>
            This is a real ledger posting, not a reservation: the charge came out of your balance and
            the contract is active. {result.replayed ? 'The request was replayed, so nothing extra was charged.' : ''}
          </p>
          <div className="row mt-16" style={{ gap: 8 }}>
            <button className="btn ghost sm" onClick={() => setResult(null)}>Dismiss</button>
          </div>
        </Panel>
      )}

      {selected && (
        <Panel
          title={`Buy: ${selected.name}`}
          sub="You choose the currency; the server sets the exact amount"
          action={<button className="btn ghost sm" onClick={() => { setSelected(null); setError(null); attemptKey.current = null; }}>Cancel</button>}
        >
          <div className="row wrap" style={{ gap: 20, alignItems: 'flex-end' }}>
            <label style={{ display: 'grid', gap: 4 }}>
              <span className="eyebrow">Slots</span>
              <input
                className="num"
                type="number"
                min={1}
                max={selected.available_slots ?? 50}
                value={quantity}
                onChange={(e) => changeQuantity(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                style={{ width: 96, padding: '7px 10px' }}
              />
            </label>

            <div style={{ display: 'grid', gap: 4 }}>
              <span className="eyebrow">Pay with</span>
              <div className="row" style={{ gap: 6 }}>
                {PAY_ASSETS.map((a) => (
                  <button
                    key={a}
                    className={`btn ${asset === a ? 'primary' : 'secondary'} sm`}
                    onClick={() => { setAsset(a); attemptKey.current = null; setError(null); }}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            {quote ? (
              <div className="row wrap" style={{ gap: 20 }}>
                <span><span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>Plan price</span>
                  <b className="num">{formatUsd(quote.usd)}</b></span>
                <span><span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>You pay</span>
                  <b className="num" style={{ fontSize: 18 }}>{quote.amount.toFixed(8)} {asset}</b></span>
                {asset === 'LTC' && (
                  <span><span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>Rate</span>
                    <b className="num">${quote.ltcUsd.toFixed(2)}/LTC</b></span>
                )}
                <span><span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>You get</span>
                  <b className="num">{formatNumber(quote.hashrateGh, 2)} GH/s · {quote.term} d</b></span>
              </div>
            ) : (
              <span className="muted">Waiting for the live LTC price — no LTC amount can be quoted without it.</span>
            )}
          </div>

          {error && (
            <p className="methodology" style={{ marginTop: 12, marginBottom: 0, color: 'var(--bad)' }}>{error}</p>
          )}
          {balance && quote && !affordable && !error && (
            <p className="methodology" style={{ marginTop: 12, marginBottom: 0 }}>
              You have {available.toFixed(8)} {asset}. This plan needs {(quote.amount - available).toFixed(8)} {asset} more.
              Switch currency or add funds with a confirmed deposit.
            </p>
          )}

          <div className="row mt-16" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button
              className="btn primary"
              disabled={busy || !quote || !affordable || !token}
              onClick={() => void submit()}
            >
              <ShoppingCart size={14} /> {busy ? 'Buying…' : 'Confirm purchase'}
            </button>
            <span className="muted" style={{ fontSize: 11.8 }}>
              Paid from your balance in {asset}. Nothing is charged if the purchase fails.
            </span>
          </div>
        </Panel>
      )}

      <Panel title="Litecoin market today" sub="The conditions your plan is priced against"
        action={<Badge tone="good">live</Badge>}>
        {m ? (
          <div className="row wrap" style={{ gap: 26 }}>
            <span><span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>LTC / USD</span>
              <b className="num" style={{ fontSize: 20 }}>${m.priceUsd.toFixed(2)}</b>
              <span className="num" style={{ marginLeft: 10, fontSize: 12.5, color: m.changePct24h >= 0 ? 'var(--emerald)' : 'var(--bad)' }}>
                {m.changePct24h >= 0 ? '+' : ''}{m.changePct24h.toFixed(2)}%
              </span></span>
            {m.marketCapUsd != null && <span><span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>Market cap</span>
              <b className="num" style={{ fontSize: 20 }}>${formatNumber(m.marketCapUsd / 1e9, 2)}B</b></span>}
            {m.volumeUsd24h != null && <span><span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>24h volume</span>
              <b className="num" style={{ fontSize: 20 }}>${formatNumber(m.volumeUsd24h / 1e6, 1)}M</b></span>}
          </div>
        ) : <SkeletonBlock style={{ width: '100%', height: 44 }} />}
      </Panel>

      <Panel title="Available mining plans" sub={cfg ? 'Latest published plans' : 'Plan listings are not available yet'}
        action={cfg ? <Badge tone={inventory.status === 'live' ? 'good' : 'warn'}>{inventory.status}</Badge> : <Badge tone="bad">not configured</Badge>}>
        {!cfg ? (
          <EmptyState
            title="No mining plans available yet"
            desc={
              <>
                Mining plans are not available on this site yet.
                On a configured deployment, published inventory appears here the moment
                SilverHash adds real plans — with real pricing, real equipment details and real availability.
                Until then the honest listing is: <b>zero plans available</b>.
              </>
            }
          />
        ) : inventory.status === 'error' && !inventory.data ? (
          <EmptyState
            title="Plans could not be loaded"
            desc={`${inventory.error ?? 'request failed'} — the marketplace shows an error rather than stale or invented listings.`}
            action={<button className="btn ghost sm" onClick={inventory.reload}>Retry</button>}
          />
        ) : inventory.data && inventory.data.length === 0 ? (
          <EmptyState title="No mining plans yet" desc="New plans will appear here when mining capacity and pricing have been confirmed." />
        ) : inventory.data ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>Plan</th><th>Hashrate</th><th>Duration</th><th>Price</th><th>Maintenance</th><th>Equipment</th><th>Location</th><th>Slots</th><th /></tr>
              </thead>
              <tbody>{inventory.data.map(o => <OfferRow key={o.id} o={o} onSelect={choose} />)}</tbody>
            </table>
          </div>
        ) : (
          <SkeletonBlock style={{ width: '100%', height: 120 }} />
        )}
      </Panel>

      <div className="grid-2">
        <Panel title="What a listing must carry" sub="No plan goes live without all of it">
          <ul className="check-list">
            <li>Verified equipment identity and facility assignment (cross-checked against the facility registry)</li>
            <li>Fixed price and maintenance schedule — no dynamic or "urgency" pricing</li>
            <li>Real availability count tied to allocated capacity, not a sales counter</li>
            <li>Term, renewal and cancellation terms in plain language, versioned and disclosed</li>
            <li>Historical performance of the underlying capacity where it exists — and an explicit "new capacity" flag where it does not</li>
          </ul>
        </Panel>
        <Panel title="How a purchase settles" sub="What happens between clicking buy and an active contract">
          <div className="methodology" style={{ fontSize: 12.3 }}>
            You pay in LTC or USDT — no other currency is accepted. The price is converted at the live
            rate (one USDT is one dollar), debited from that currency's balance and credited to contract
            revenue as one balanced ledger transaction. The contract is reserved first and activated
            last, so a retry resumes instead of charging twice. Nothing is charged against a balance that
            does not exist on the ledger.
          </div>
          <div className="row mt-16" style={{ gap: 8 }}>
            <PackageSearch size={15} className="muted" />
            <span className="muted" style={{ fontSize: 11.8 }}>Every charge is a ledger entry you can audit</span>
          </div>
        </Panel>
      </div>
    </div>
  );
}
