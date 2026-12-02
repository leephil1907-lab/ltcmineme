import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, CheckCircle2, Copy, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useDeposits } from '../../engine/deposits';
import { useAccountData } from '../../engine/account';
import { formatUsd } from '../../engine';
import { useLtcMarket } from '../../engine/live';

const LTC = (n: number) => n.toFixed(8);

const STATUS_TEXT: Record<string, string> = {
  detected: 'Seen on the network',
  confirming: 'Confirming',
  confirmed: 'Confirmed',
  orphaned: 'Reversed by the network',
  rejected: 'Rejected',
};

export default function Deposit({ onTab }: { onTab: (t: 'payouts' | 'plans') => void }) {
  const deposits = useDeposits();
  const acct = useAccountData();
  const market = useLtcMarket();
  const price = market.data?.priceUsd ?? null;
  const overview = deposits.overview;

  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const address = overview?.address ?? null;

  useEffect(() => {
    if (!address) { setQr(null); return; }
    let live = true;
    // The QR is drawn from the address itself — the same string shown beneath it.
    QRCode.toDataURL(address, { margin: 1, width: 480, color: { dark: '#0B0F14', light: '#FFFFFF' } })
      .then((url) => { if (live) setQr(url); })
      .catch(() => { if (live) setQr(null); });
    return () => { live = false; };
  }, [address]);

  async function copy() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setCopyFailed(false);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyFailed(true);
    }
  }

  const pending = overview?.deposits.filter((d) => d.status === 'detected' || d.status === 'confirming') ?? [];
  const confirmed = overview?.deposits.filter((d) => d.status === 'confirmed') ?? [];

  return (
    <div className="cn-stack">
      <div>
        <h1 className="cn-h1">Add funds</h1>
        <p className="cn-lede">Send Litecoin to your address. It appears here as it confirms.</p>
      </div>

      {deposits.error && (
        <div className="cn-card">
          <div className="cn-empty">
            <b>Funding is unavailable</b>
            <span>{deposits.error}</span>
            <button className="cn-act" style={{ marginTop: 8, justifySelf: 'start' }} onClick={deposits.reload}>Try again</button>
          </div>
        </div>
      )}

      {!deposits.error && !overview && (
        <div className="cn-card"><div className="cn-empty"><b>Loading your address…</b></div></div>
      )}

      {overview && !overview.availability.open && (
        <div className="cn-card">
          <div className="cn-empty">
            <b>Deposits are closed right now</b>
            <span>{overview.availability.message}</span>
          </div>
        </div>
      )}

      {overview && overview.availability.open && !address && (
        <div className="cn-card">
          <div className="cn-label">Your Litecoin address</div>
          <h2 style={{ font: '700 22px/1.2 var(--font-display)', margin: '6px 0 4px' }}>Get your address</h2>
          <p className="cn-lede" style={{ fontSize: 12.5 }}>
            One address, issued by our Litecoin node and kept for this account. You can reuse it for every deposit.
          </p>
          <button className="cn-act primary" style={{ marginTop: 14, width: '100%' }} disabled={deposits.busy} onClick={() => void deposits.createAddress()}>
            {deposits.busy ? <Loader2 size={15} className="spin" /> : null} Create my address
          </button>
        </div>
      )}

      {address && (
        <div className="cn-card hero">
          <div className="cn-label">Your Litecoin address</div>
          <div style={{ display: 'grid', gap: 12, marginTop: 10 }}>
            {qr ? (
              <img
                src={qr}
                alt={`QR code for the Litecoin address ${address}`}
                width={220}
                height={220}
                style={{ width: 220, height: 220, maxWidth: '100%', borderRadius: 16, background: '#fff', padding: 10, justifySelf: 'center' }}
              />
            ) : (
              <div className="cn-empty" style={{ justifyItems: 'center' }}><span>Drawing the QR code…</span></div>
            )}

            <div
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                border: '1px solid var(--line)', borderRadius: 14, padding: '11px 12px',
                background: 'var(--bg-2)',
              }}
            >
              <code style={{ font: '600 12px var(--font-mono)', overflowWrap: 'anywhere', flex: 1 }}>{address}</code>
              <button className="cn-round" onClick={() => void copy()} aria-label="Copy address">
                {copied ? <Check size={15} /> : <Copy size={15} />}
              </button>
            </div>
            {copied && <div className="cn-note" style={{ color: 'var(--emerald)' }}>Copied.</div>}
            {copyFailed && <div className="cn-note">Couldn’t copy automatically — select the address above and copy it.</div>}

            <div className="cn-note">
              This is a <b>Litecoin</b> address on {(overview?.network ?? 'litecoin-mainnet').replace('litecoin-', 'Litecoin ')}.
              Send LTC only — anything else sent here cannot be recovered.
              It is credited after {overview?.availability.requiredConfirmations ?? 6} confirmations.
            </div>
          </div>
        </div>
      )}

      {overview && (
        <div className="cn-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="cn-label" style={{ flex: 1 }}>Your deposits</div>
            <button className="cn-act" style={{ padding: '7px 10px', fontSize: 11.5 }} onClick={() => void deposits.checkNow()} disabled={deposits.busy}>
              {deposits.busy ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} Check now
            </button>
          </div>
          {deposits.checkMessage && <div className="cn-note" role="status">{deposits.checkMessage}</div>}

          {overview.deposits.length === 0 ? (
            <div className="cn-empty">
              <b>No deposits yet</b>
              <span>Send LTC to the address above and it will appear here within a minute of reaching the network.</span>
            </div>
          ) : (
            <div className="cn-rows">
              {overview.deposits.map((d) => {
                const progress = d.required_confirmations > 0
                  ? Math.min(100, (d.confirmations / d.required_confirmations) * 100)
                  : 0;
                return (
                  <div className="cn-row" key={d.id} style={{ alignItems: 'flex-start' }}>
                    <span className="cn-row-icon" style={{ color: d.status === 'confirmed' ? 'var(--emerald)' : 'var(--soft)' }}>
                      {d.status === 'confirmed' ? <CheckCircle2 size={16} /> : <Loader2 size={16} />}
                    </span>
                    <span className="cn-row-main">
                      <b>{STATUS_TEXT[d.status] ?? d.status}</b>
                      <small>
                        {d.status === 'confirmed'
                          ? `${new Date(d.confirmed_at ?? d.first_seen_at).toLocaleString()} · in your balance`
                          : `${d.confirmations} of ${d.required_confirmations} confirmations`}
                      </small>
                      {d.status !== 'confirmed' && (
                        <span className="cn-bar" style={{ marginTop: 7 }}>
                          <i style={{ width: `${progress}%` }} />
                        </span>
                      )}
                    </span>
                    <span className="cn-row-end">
                      <b style={{ color: 'var(--emerald)' }}>+{LTC(Number(d.amount_ltc))}</b>
                      <small>LTC</small>
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {overview.deposits.length > 0 && (
            <div className="cn-note">
              Confirmed {overview.totals.confirmedLtc} LTC
              {price != null ? ` (≈ ${formatUsd(Number(overview.totals.confirmedLtc) * price)})` : ''}
              {pending.length > 0 ? ` · ${overview.totals.pendingLtc} LTC still confirming` : ''}.
            </div>
          )}
        </div>
      )}

      <div className="cn-card tight">
        <div className="cn-row" style={{ border: 0, padding: 0 }}>
          <span className="cn-row-icon" style={{ color: 'var(--emerald)' }}><ShieldCheck size={17} /></span>
          <span className="cn-row-main">
            <b>Balance {acct.balance ? `${LTC(acct.balance.LTC)} LTC` : '—'}</b>
            <small>Every confirmed deposit is credited automatically — nobody posts it by hand.</small>
          </span>
          <button className="cn-act" style={{ padding: '9px 12px' }} onClick={() => onTab('plans')}>Plans</button>
        </div>
      </div>

      <div className="cn-note">
        USDT funding is not available yet. Plans can still be paid from a USDT balance if one exists.
      </div>
    </div>
  );
}
