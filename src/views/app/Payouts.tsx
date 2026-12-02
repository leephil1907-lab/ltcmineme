import { ArrowDownToLine, ArrowUpRight, CheckCircle2, Store } from 'lucide-react';
import { formatNumber, formatUsd } from '../../engine';
import { payoutTotals, pendingDepositLtc, useAccountData } from '../../engine/account';
import { useLtcMarket } from '../../engine/live';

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
  broadcasting: 'Sending',
  failed: 'Failed',
};

export default function Payouts({ onTab }: { onTab: (t: 'plans' | 'dashboard') => void }) {
  const acct = useAccountData();
  const market = useLtcMarket();
  const price = market.data?.priceUsd ?? null;
  const available = acct.balance?.LTC ?? 0;
  const { waiting, paid } = payoutTotals(acct.payouts);
  const incoming = pendingDepositLtc(acct.deposits);

  const activity = [
    ...acct.deposits.map((d) => ({
      id: `d-${d.id}`,
      kind: 'in' as const,
      amount: Number(d.amount_ltc || 0),
      at: d.confirmed_at ?? d.first_seen_at,
      title: 'Deposit',
      status: d.status,
      detail: d.status === 'confirming' || d.status === 'detected'
        ? `${d.confirmations} of ${d.required_confirmations} confirmations`
        : d.txid.slice(0, 10) + '…',
    })),
    ...acct.payouts.map((p) => ({
      id: `p-${p.id}`,
      kind: 'out' as const,
      amount: Number(p.amount_ltc || 0),
      at: p.created_at,
      title: 'Withdrawal',
      status: p.status,
      detail: p.destination_address.slice(0, 6) + '…' + p.destination_address.slice(-6),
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
        <div className="cn-balance">{acct.balance ? LTC(available) : '—'} <small>LTC</small></div>
        <div className="cn-sub">
          {price != null ? `≈ ${formatUsd(available * price)}` : 'Waiting for the LTC price'}
          {incoming > 0 ? ` · +${LTC(incoming)} confirming` : ''}
        </div>

        <button className="cn-act primary" style={{ marginTop: 16, width: '100%' }} disabled>
          <ArrowDownToLine size={16} /> New withdrawal
        </button>
        <div className="cn-note">
          Withdrawals aren&apos;t open yet. When they are, this button sends LTC to an address you
          choose. Your balance stays yours until then — nothing here can move it.
        </div>
      </div>

      <div className="cn-tiles" style={{ marginTop: 0 }}>
        <div className="cn-tile">
          <span>Pending</span>
          <b>{LTC(waiting)}</b>
        </div>
        <div className="cn-tile">
          <span>Paid out</span>
          <b className={paid > 0 ? 'good' : undefined}>{LTC(paid)}</b>
        </div>
        <div className="cn-tile">
          <span>Deposits</span>
          <b>{acct.deposits.length}</b>
        </div>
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
            <b>Want bigger payouts?</b>
            <small>More hashrate means more LTC every day.</small>
          </span>
          <button className="cn-act" style={{ padding: '9px 12px' }} onClick={() => onTab('plans')}>
            Plans
          </button>
        </div>
      </div>

      <div className="cn-row" style={{ justifyContent: 'center', border: 0, color: 'var(--muted)', fontSize: 11.5 }}>
        <CheckCircle2 size={13} /> Every figure above is read from your account ledger
      </div>
    </div>
  );
}
