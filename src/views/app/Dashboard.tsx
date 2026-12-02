import { ArrowDownToLine, Clock3, History, QrCode, Sparkles, Store, Wallet } from 'lucide-react';
import { useLtcMarket } from '../../engine/live';
import { useFeed } from '../../engine/live';
import { fetchOffers } from '../../engine/catalog';
import { formatNumber, formatUsd } from '../../engine';
import { latestPlan, payoutTotals, pendingDepositLtc, useAccountData } from '../../engine/account';
import { useWithdrawals } from '../../engine/payouts';
import { useMiningRate } from '../../engine/rewards';
import type { Tab } from '../../Workspace';

const LTC = (n: number) => n.toFixed(8);

function pendingLabel(deposits: { status: string }[]) {
  return deposits.some((d) => d.status === 'detected' || d.status === 'confirming');
}

export default function Dashboard({ onTab }: { onTab: (t: Tab) => void }) {
  const acct = useAccountData();
  const market = useLtcMarket();
  const price = market.data?.priceUsd ?? null;
  const catalog = useFeed('catalog.v1', fetchOffers, 600_000);
  const withdrawals = useWithdrawals();
  const daily = withdrawals.summary;
  const rate = useMiningRate();

  const ltc = acct.balance?.LTC ?? 0;
  const usdt = acct.balance?.USDT ?? 0;
  const plan = latestPlan(acct.plans);
  const planEnded = Boolean(plan?.ends_at && new Date(plan.ends_at).getTime() < Date.now()) || plan?.status === 'completed';
  // What this contract earns per day, from the same rate the ledger credits use.
  const perDay = plan && rate.data ? plan.hashrate * rate.data.ltcPerGhPerDay : null;
  const { waiting, paid } = payoutTotals(acct.payouts);
  const incoming = pendingDepositLtc(acct.deposits);

  // Cheapest published plan with capacity — the honest "grow your hashrate" nudge.
  const upgrade = (catalog.data ?? [])
    .filter((o) => o.price_usd != null && o.hashrate_gh != null && (o.available_slots == null || o.available_slots > 0))
    .sort((a, b) => (a.price_usd ?? 0) - (b.price_usd ?? 0))[0] ?? null;

  return (
    <div className="cn-stack">
      <div className="cn-card hero">
        <div className="cn-label">Total balance</div>
        <div className="cn-balance">
          {acct.balance ? LTC(ltc) : acct.ready ? '0.00000000' : '—'} <small>LTC</small>
        </div>
        <div className="cn-sub">
          {price != null && acct.balance
            ? `≈ ${formatUsd(ltc * price)} · LTC ${formatUsd(price)}`
            : price != null
              ? `LTC ${formatUsd(price)}`
              : 'Waiting for the LTC price'}
          {usdt > 0 ? ` · ${usdt.toFixed(2)} USDT` : ''}
        </div>

        <div className="cn-tiles">
          <div className="cn-tile">
            <span>Mined today</span>
            <b className={acct.minedTodayLtc ? 'good' : undefined}>
              {acct.minedTodayLtc == null ? '—' : `${acct.minedTodayLtc > 0 ? '+' : ''}${LTC(acct.minedTodayLtc)}`}
            </b>
          </div>
          <div className="cn-tile">
            <span>Withdrawing</span>
            <b>{LTC(waiting)}</b>
          </div>
          <div className="cn-tile">
            <span>Paid out</span>
            <b className={paid > 0 ? 'good' : undefined}>{LTC(paid)}</b>
          </div>
        </div>

        {daily && (
          <div className="cn-meter">
            <div className="cn-meter-row">
              <span>Today&apos;s withdrawal allowance</span>
              <b>{LTC(daily.remainingTodayLtc)} left of {daily.dailyLtc}</b>
            </div>
            <div className="cn-bar">
              <i style={{ width: daily.dailyLtc > 0 ? `${Math.min(100, (daily.remainingTodayLtc / daily.dailyLtc) * 100)}%` : '0%' }} />
            </div>
          </div>
        )}

        <div className="cn-actions">
          <button className="cn-act primary" onClick={() => onTab('payouts')}>
            <ArrowDownToLine size={16} /> Withdraw
          </button>
          <button className="cn-act" onClick={() => onTab('payouts')}>
            <History size={16} /> History
          </button>
          <button className="cn-act" onClick={() => onTab('plans')}>
            <Store size={16} /> Plans
          </button>
        </div>
      </div>

      <div className="cn-card tight">
        <div className="cn-row" style={{ border: 0, padding: 0 }}>
          <span className="cn-row-icon" style={{ color: 'var(--cyan)' }}><QrCode size={17} /></span>
          <span className="cn-row-main">
            <b>Add funds</b>
            <small>Send LTC to your own address — it credits automatically</small>
          </span>
          <button className="cn-act" style={{ padding: '9px 12px' }} onClick={() => onTab('deposit')}>Deposit</button>
        </div>
      </div>

      {incoming > 0 && (
        <div className="cn-card tight">
          <div className="cn-row" style={{ border: 0, padding: 0 }}>
            <span className="cn-row-icon"><Wallet size={17} /></span>
            <span className="cn-row-main">
              <b>Deposit on the way</b>
              <small>{pendingLabel(acct.deposits) ? 'Waiting for network confirmations' : 'Confirming'}</small>
            </span>
            <span className="cn-row-end"><b>+{LTC(incoming)}</b><small>LTC</small></span>
          </div>
        </div>
      )}

      <div className={plan ? 'cn-card' : 'cn-card tight'}>
        {plan ? (
          <>
            <div className="cn-plan-head">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="cn-label">Your plan</div>
                <h2>{plan.name}</h2>
                <div className="cn-sub" style={{ marginTop: 4 }}>
                  {formatNumber(plan.hashrate, 2)} {plan.hashrate_unit}
                  {plan.ends_at ? ` · ends ${new Date(plan.ends_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
                </div>
                <div className="cn-sub" style={{ marginTop: 2, color: planEnded ? 'var(--soft)' : 'var(--emerald)' }}>
                  {planEnded
                    ? 'This plan finished — add hashrate to keep earning.'
                    : perDay != null
                      ? `≈ ${perDay.toFixed(8)} LTC a day at today's network`
                      : 'Reading the current network rate…'}
                </div>
              </div>
              <span className={`cn-chip ${planEnded ? '' : plan.status === 'active' ? 'good' : 'warn'}`}>
                <span className="led" />
                {planEnded ? 'Ended' : plan.status === 'active' ? 'Mining now' : plan.status}
              </span>
            </div>

            <div className="cn-duo">
              <div>
                <span>Hashrate</span>
                <b>{formatNumber(plan.hashrate, 2)} {plan.hashrate_unit}</b>
              </div>
              <div>
                <span>Started</span>
                <b>{plan.starts_at ? new Date(plan.starts_at).toLocaleDateString() : '—'}</b>
              </div>
              <div>
                <span>Paid</span>
                <b>{plan.principal_ltc ? `${Number(plan.principal_ltc).toFixed(8)} LTC` : '—'}</b>
              </div>
              <div>
                <span>Ends</span>
                <b>{plan.ends_at ? new Date(plan.ends_at).toLocaleDateString() : '—'}</b>
              </div>
            </div>

            <button className="cn-act" style={{ marginTop: 14, width: '100%' }} onClick={() => onTab('plans')}>
              <Sparkles size={15} /> Add more hashrate
            </button>
          </>
        ) : (
          <>
            <div className="cn-plan-head">
              <div style={{ flex: 1 }}>
                <div className="cn-label">Your plan</div>
                <h2>No plan yet</h2>
                <div className="cn-sub" style={{ marginTop: 4 }}>Pick a plan and your mining starts straight away.</div>
              </div>
              <span className="cn-chip"><Clock3 size={12} /> idle</span>
            </div>
            <button className="cn-act primary" style={{ marginTop: 14, width: '100%' }} onClick={() => onTab('plans')}>
              <Store size={15} /> See plans
            </button>
          </>
        )}
      </div>

      {upgrade && (
        <div className="cn-card cta">
          <div className="cn-label">More hashrate</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 160 }}>
              <h2 style={{ font: '700 22px/1.15 var(--font-display)', letterSpacing: '-0.02em', margin: 0 }}>{upgrade.name}</h2>
              <div className="cn-sub" style={{ marginTop: 4 }}>
                {formatNumber(upgrade.hashrate_gh ?? 0, 0)} GH/s · {upgrade.duration_days ?? '—'} days
              </div>
            </div>
            <b className="num" style={{ font: '700 22px/1 var(--font-mono)' }}>{formatUsd(upgrade.price_usd ?? 0)}</b>
          </div>
          <button className="cn-act" style={{ marginTop: 14, width: '100%' }} onClick={() => onTab('plans')}>
            View plan
          </button>
        </div>
      )}
    </div>
  );
}
