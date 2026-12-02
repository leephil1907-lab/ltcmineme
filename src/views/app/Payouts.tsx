import { useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUpRight, CheckCircle2, Store, X } from 'lucide-react';
import { formatUsd } from '../../engine';
import { payoutTotals, pendingDepositLtc, useAccountData } from '../../engine/account';
import { useLtcMarket } from '../../engine/live';
import { useAuthState } from '../../engine/auth';
import {
  describeWithdrawalError, looksLikeLitecoinAddress, requestWithdrawal, useWithdrawals,
} from '../../engine/payouts';
import { PurchaseFailure, purchaseConfigured } from '../../engine/purchase';

const LTC = (n: number) => n.toFixed(8);

const STATUS_TEXT: Record<string, string> = {
  detected: 'Detected',
  confirming: 'Confirming',
  confirmed: 'Confirmed',
  orphaned: 'Reversed by the network',
  rejected: 'Rejected',
  requested: 'Requested',
  reviewing: 'In review',
  approved: 'Approved',
  broadcasting: 'Sent — confirming',
  failed: 'Failed',
};

export default function Payouts({ onTab }: { onTab: (t: 'plans' | 'dashboard' | 'deposit') => void }) {
  const acct = useAccountData();
  const withdrawals = useWithdrawals();
  const auth = useAuthState();
  const market = useLtcMarket();
  const token = auth.session?.access_token ?? null;
  const price = market.data?.priceUsd ?? null;

  const summary = withdrawals.summary;
  const available = summary?.balanceLtc ?? acct.balance?.LTC ?? 0;
  const remainingToday = summary?.remainingTodayLtc ?? 0;
  const maxWithdraw = Math.max(0, Math.min(available, remainingToday));
  const { waiting, paid } = payoutTotals(acct.payouts);
  const incoming = pendingDepositLtc(acct.deposits);

  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ amount: number; address: string; txid: string | null; queued: boolean } | null>(null);
  const inFlight = useRef(false);

  const parsed = Number(amount);
  const amountValid = Number.isFinite(parsed) && parsed > 0;
  const addressValid = looksLikeLitecoinAddress(address);
  const problems = useMemo(() => {
    if (!amountValid) return 'Enter an amount.';
    if (parsed > available + 1e-9) return `You have ${LTC(available)} LTC.`;
    if (parsed > remainingToday + 1e-9) return `Only ${LTC(remainingToday)} LTC is left in today's allowance.`;
    if (address && !addressValid) return 'That is not a Litecoin address.';
    if (!addressValid) return 'Add the Litecoin address to receive it.';
    return null;
  }, [amountValid, parsed, available, remainingToday, address, addressValid]);

  async function submit() {
    if (!token || inFlight.current || problems) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await requestWithdrawal({ token, amountLtc: parsed, address: address.trim() });
      setSent({
        amount: Number(result.payout.amount_ltc),
        address: result.payout.address,
        txid: result.payout.txid ?? null,
        queued: !result.sent,
      });
      setOpen(false);
      setAmount('');
      setAddress('');
      withdrawals.reload();
      acct.reload();
    } catch (err) {
      setError(err instanceof PurchaseFailure
        ? describeWithdrawalError(err.code, err.message)
        : 'The withdrawal could not be requested. Nothing left your balance.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const openSheet = () => {
    setOpen(true);
    setError(null);
    setSent(null);
    setAmount(maxWithdraw > 0 ? maxWithdraw.toFixed(8).replace(/0+$/, '').replace(/\.$/, '') : '');
  };

  const setQuick = (share: number) => {
    const value = share === 1 ? maxWithdraw : maxWithdraw * share;
    setAmount(value.toFixed(8).replace(/0+$/, '').replace(/\.$/, ''));
  };

  const activity = [
    ...acct.deposits.map((d) => ({
      id: `d-${d.id}`, kind: 'in' as const, amount: Number(d.amount_ltc || 0),
      at: d.confirmed_at ?? d.first_seen_at, title: 'Deposit', status: d.status,
      detail: d.status === 'confirming' || d.status === 'detected'
        ? `${d.confirmations} of ${d.required_confirmations} confirmations`
        : `${d.txid.slice(0, 10)}…`,
    })),
    ...(summary?.history ?? []).map((p) => ({
      id: `p-${p.id}`, kind: 'out' as const, amount: Number(p.amount_ltc || 0),
      at: p.created_at, title: 'Withdrawal', status: p.status,
      detail: `${p.address.slice(0, 6)}…${p.address.slice(-6)}`,
    })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <div className="cn-stack">
      <div>
        <h1 className="cn-h1">Payouts</h1>
        <p className="cn-lede">Your balance, what was paid and every move of your LTC.</p>
      </div>

      <div className="cn-card hero">
        <div className="cn-label">Available</div>
        <div className="cn-balance">{acct.balance || summary ? LTC(available) : '—'} <small>LTC</small></div>
        <div className="cn-sub">
          {price != null ? `≈ ${formatUsd(available * price)}` : 'Waiting for the LTC price'}
          {incoming > 0 ? ` · +${LTC(incoming)} confirming` : ''}
        </div>

        <div className="cn-meter">
          <div className="cn-meter-row">
            <span>Daily withdrawal allowance</span>
            <b>{summary ? `${LTC(remainingToday)} left of ${summary.dailyLtc}` : '—'}</b>
          </div>
          <div className="cn-bar">
            <i style={{ width: summary && summary.dailyLtc > 0 ? `${Math.min(100, (remainingToday / summary.dailyLtc) * 100)}%` : '0%' }} />
          </div>
        </div>

        <button
          className="cn-act primary"
          style={{ marginTop: 16, width: '100%' }}
          onClick={openSheet}
          disabled={!purchaseConfigured() || !summary || maxWithdraw <= 0}
        >
          <ArrowDownToLine size={16} /> New withdrawal
        </button>

        <div className="cn-note">
          {!purchaseConfigured() || withdrawals.error
            ? (withdrawals.error ?? 'Withdrawals are not enabled on this deployment yet.')
            : !summary
              ? 'Reading your allowance…'
              : summary.dailyLtc <= 0
                ? "This plan's daily limit is not published yet. Contact support before requesting a withdrawal."
                : available <= 0
                  ? 'Your balance is 0 — add funds first.'
                  : remainingToday <= 0
                    ? "Today's withdrawal allowance has been used. Try again tomorrow."
                    : `Up to ${summary.dailyLtc} LTC a day${summary.planName ? ` on ${summary.planName}` : ''}. A bigger plan raises the allowance.`}
        </div>
      </div>

      {sent && (
        <div className="cn-card tight" style={{ borderColor: 'rgba(61,220,151,.4)' }}>
          <div className="cn-row" style={{ border: 0, padding: 0 }}>
            <span className="cn-row-icon" style={{ color: 'var(--emerald)' }}><CheckCircle2 size={17} /></span>
            <span className="cn-row-main">
              <b>{sent.queued ? 'Withdrawal requested' : 'Sent to the network'}</b>
              <small>
                {LTC(sent.amount)} LTC to {sent.address.slice(0, 6)}…{sent.address.slice(-6)}
                {sent.txid ? ` · ${sent.txid.slice(0, 12)}…` : ''}
              </small>
            </span>
            <button className="cn-round" onClick={() => setSent(null)} aria-label="Dismiss"><X size={15} /></button>
          </div>
        </div>
      )}

      <div className="cn-tiles" style={{ marginTop: 0 }}>
        <div className="cn-tile"><span>Withdrawing</span><b>{LTC(waiting)}</b></div>
        <div className="cn-tile"><span>Paid out</span><b className={paid > 0 ? 'good' : undefined}>{LTC(paid)}</b></div>
        <div className="cn-tile"><span>Deposits</span><b>{acct.deposits.length}</b></div>
      </div>

      <div className="cn-card">
        <div className="cn-label" style={{ marginBottom: 8 }}>History</div>
        {!acct.ready ? (
          <div className="cn-empty"><b>Loading…</b></div>
        ) : activity.length === 0 ? (
          <div className="cn-empty">
            <b>Nothing here yet</b>
            <span>Confirmed deposits and withdrawals will appear here, with the date and amount.</span>
          </div>
        ) : (
          <div className="cn-rows">
            {activity.map((row) => (
              <div className="cn-row" key={row.id}>
                <span className="cn-row-icon" style={{ color: row.kind === 'in' ? 'var(--emerald)' : 'var(--soft)' }}>
                  {row.kind === 'in' ? <ArrowDownToLine size={16} /> : <ArrowUpRight size={16} />}
                </span>
                <span className="cn-row-main">
                  <b>{row.title} · {STATUS_TEXT[row.status] ?? row.status}</b>
                  <small>{new Date(row.at).toLocaleString()} · {row.detail}</small>
                </span>
                <span className="cn-row-end">
                  <b style={{ color: row.kind === 'in' ? 'var(--emerald)' : undefined }}>
                    {row.kind === 'in' ? '+' : '−'}{LTC(row.amount)}
                  </b>
                  <small>LTC</small>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="cn-card tight">
        <div className="cn-row" style={{ border: 0, padding: 0 }}>
          <span className="cn-row-icon"><Store size={17} /></span>
          <span className="cn-row-main">
            <b>Want a higher limit?</b>
            <small>Bigger plans raise your daily withdrawal allowance.</small>
          </span>
          <button className="cn-act" style={{ padding: '9px 12px' }} onClick={() => onTab('deposit')}>Add funds</button>
        </div>
      </div>

      {open && (
        <div className="cn-sheet-back" onClick={() => !busy && setOpen(false)}>
          <div className="cn-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <div className="cn-label">Withdraw LTC</div>
                <h3>Amount and wallet</h3>
                <p>Available {LTC(available)} LTC · {LTC(remainingToday)} left today</p>
              </div>
              <button className="cn-round" onClick={() => !busy && setOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>

            <div className="cn-field">
              <span>Amount (LTC)</span>
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                placeholder="0.00000000"
              />
            </div>
            <div className="cn-seg" style={{ marginTop: 8, gridTemplateColumns: 'repeat(4, 1fr)' }}>
              <button onClick={() => setQuick(0.25)}>25%</button>
              <button onClick={() => setQuick(0.5)}>50%</button>
              <button onClick={() => setQuick(0.75)}>75%</button>
              <button onClick={() => setQuick(1)}>Max</button>
            </div>

            <div className="cn-field">
              <span>Your Litecoin address</span>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value.trim())}
                placeholder="ltc1… / L… / M… / 3…"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </div>
            <div className="cn-note">
              Starts with ltc1, L, M or 3. Double-check it — a Litecoin payment cannot be reversed. Network fee is covered by SilverHash.
            </div>

            <div className="cn-duo">
              <div><span>You withdraw</span><b>{amountValid ? `${LTC(parsed)} LTC` : '—'}</b></div>
              <div>
                <span>Left in balance</span>
                <b>{amountValid ? `${LTC(Math.max(0, available - parsed))} LTC` : '—'}</b>
              </div>
            </div>

            {problems && amount !== '' && <div className="cn-note" style={{ color: 'var(--amber)' }}>{problems}</div>}
            {error && <div className="cn-err">{error}</div>}

            <button
              className="cn-act primary"
              style={{ marginTop: 16, width: '100%' }}
              disabled={busy || Boolean(problems) || !token}
              onClick={() => void submit()}
            >
              {busy ? 'Sending…' : 'Confirm withdrawal'}
            </button>
            <div className="cn-note">
              The amount is locked when you confirm. The network fee is covered by SilverHash; no fee is deducted from this amount.
              {summary && !summary.nodeConfigured ? ' The Litecoin node is offline, so the request is held for the operator to send.' : ''}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
