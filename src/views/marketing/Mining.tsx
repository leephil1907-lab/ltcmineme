// Mining operations — the honest version of "your balance grows every second".
// It shows the real pipeline that turns capacity into a settled payout, runs the
// accrual model against live network values, and prints every gate that must be
// open before a withdrawal could be sent.
import { useMemo, useState } from 'react';
import {
  Activity, ArrowRight, Blocks, CircleSlash2, Cpu, DatabaseZap, FileCheck2, Gauge, Lock,
  Network, Pickaxe, ShieldCheck, Wallet,
} from 'lucide-react';
import { useChainStats, useLtcMarket } from '../../engine/live';
import { formatUsd, formatInt } from '../../engine/calculator';
import { formatHashrate, formatLtc, networkHashrateFromDifficulty, SCENARIOS } from '../../engine/economy';
import type { Scenario } from '../../engine/types';
import {
  PAYOUT_POLICY, accrualSchedule, withdrawalGates, withdrawalQuote, CONTRACT_TRANSITIONS,
} from '../../engine/mining';
import { MLink, RiskNotice, SectionHead, StatusPill, usePageMeta } from '../../components/marketing';
import { FlowRail } from '../../components/diagrams';
import { Reveal } from '../../components/motion';

const SCENARIO_ORDER: Scenario[] = ['bear', 'base', 'bull'];

function Field({ label, value, min, max, step, onChange, format }: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; format: (v: number) => string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="sh-field">
      <span className="sh-field-top">
        <span>{label}</span>
        <span className="sh-field-out">{format(value)}</span>
      </span>
      <input
        className="rng" type="range" min={min} max={max} step={step} value={value}
        style={{ '--pct': `${pct}%` } as React.CSSProperties}
        onChange={e => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export default function Mining() {
  usePageMeta(
    'Mining operations',
    'How a SilverHash contract becomes a settled payout: real pool work, a daily accrual posting, an append-only ledger entry, and a withdrawal gated by published policy.',
  );

  const market = useLtcMarket();
  const chain = useChainStats();
  const price = market.data?.priceUsd ?? 0;
  const difficulty = chain.data?.difficulty ?? 0;
  const ready = price > 0 && difficulty > 0;

  const [hashrateGh, setHashrateGh] = useState(100);
  const [termDays, setTermDays] = useState(90);
  const [uptime, setUptime] = useState(97);
  const [maintenance, setMaintenance] = useState(1.85);
  const [powerWatts, setPowerWatts] = useState(3250);
  const [electricity, setElectricity] = useState(0.11);
  const [upfront, setUpfront] = useState(0);
  const [scenario, setScenario] = useState<Scenario>('base');

  const schedule = useMemo(() => {
    if (!ready) return null;
    return accrualSchedule({
      hashrateGh,
      termDays,
      startDate: new Date().toISOString().slice(0, 10),
      uptimePct: uptime,
      maintenanceUsdPerDay: maintenance,
      powerWatts,
      electricityUsdPerKwh: electricity,
      priceUsd: price,
      difficulty,
      scenario,
      upfrontUsd: upfront,
    });
  }, [ready, hashrateGh, termDays, uptime, maintenance, powerWatts, electricity, price, difficulty, scenario, upfront]);

  // No account is signed in on the public site, so the context is genuinely empty.
  const gates = withdrawalGates({
    accountConfirmed: false,
    kycVerified: false,
    addressAllowlisted: false,
    balanceLtc: 0,
  });
  const quote = withdrawalQuote(0.5, { accountConfirmed: false, kycVerified: false, addressAllowlisted: false, balanceLtc: 0.5 });
  const openGates = gates.filter(g => g.state === 'open').length;

  const netHash = difficulty > 0 ? networkHashrateFromDifficulty(difficulty) : null;

  return (
    <>
      <section className="sh-page-hero">
        <div className="sh-wrap">
          <span className="sh-eyebrow">Mining operations</span>
          <h1 className="sh-h1">Capacity in, settled payout out</h1>
          <p className="sh-lede">
            A reward only exists once a pool credits real accepted work. This page shows that
            pipeline end to end, the accrual it produces day by day, and the exact gates that stand
            between a balance and a withdrawal.
          </p>
          <div className="sh-page-hero-actions">
            <MLink to="/mining-plans" className="btn primary">See published capacity <ArrowRight size={15} /></MLink>
            <MLink to="/calculator" className="btn secondary">Estimate first</MLink>
          </div>
        </div>
      </section>

      {/* pipeline */}
      <section className="sh-band">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="The pipeline"
            title="Five systems, in order"
            desc="Each arrow is a hand-off that can fail. Nothing downstream is allowed to assume the step upstream succeeded."
          />
          <Reveal>
            <FlowRail
              label="Mining revenue pipeline"
              stages={[
                { icon: <Cpu size={16} />, title: 'Capacity', sub: 'Contracted hashrate at a facility', tone: 'pending' },
                { icon: <Network size={16} />, title: 'Pool', sub: 'Accepted shares, credited rewards', tone: 'pending' },
                { icon: <Activity size={16} />, title: 'Accrual', sub: 'Per-contract daily settlement', tone: 'live', tag: 'Model live' },
                { icon: <Blocks size={16} />, title: 'Ledger', sub: 'Balanced, append-only posting', tone: 'live' },
                { icon: <Wallet size={16} />, title: 'Payout', sub: 'Gated withdrawal to your wallet', tone: 'pending' },
              ]}
              caption="Accrual and ledger logic run today. Two stages need a facility and a payment provider before capacity can be sold or value can move."
            />
          </Reveal>
        </div>
      </section>

      {/* accrual model */}
      <section className="sh-band alt">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Daily accrual"
            title="What a posting day looks like"
            desc="Run your own allocation through the same integration the platform uses. Live difficulty and price; your assumptions."
          />

          {!ready ? (
            <div className="sh-panel" style={{ maxWidth: 720 }}>
              <div className="sh-panel-head"><Gauge size={13} /> Waiting on live network values</div>
              <div className="sh-panel-body">
                <p className="sh-small" style={{ margin: 0 }}>
                  Accrual is computed from live difficulty and price. {market.status === 'error' || chain.status === 'error'
                    ? 'A feed is currently erroring.'
                    : 'They are still connecting.'} We will not substitute an invented value.
                </p>
              </div>
            </div>
          ) : (
            <div className="sh-calc">
              <div className="sh-panel">
                <div className="sh-panel-head"><Pickaxe size={13} /> Allocation</div>
                <div className="sh-panel-body">
                  <div className="sh-seg" role="group" aria-label="Scenario">
                    {SCENARIO_ORDER.map(s => (
                      <button key={s} type="button" aria-pressed={scenario === s} onClick={() => setScenario(s)}>
                        {s === 'base' ? 'Base' : s === 'bull' ? 'Bull' : 'Bear'}
                      </button>
                    ))}
                  </div>
                  <Field label="Allocated hashrate" value={hashrateGh} min={1} max={2000} step={1} onChange={setHashrateGh} format={v => `${formatInt(v)} GH/s`} />
                  <Field label="Contract term" value={termDays} min={30} max={365} step={5} onChange={setTermDays} format={v => `${v} days`} />
                  <Field label="Uptime applied" value={uptime} min={80} max={100} step={0.5} onChange={setUptime} format={v => `${v.toFixed(1)}%`} />
                  <Field label="Maintenance per day" value={maintenance} min={0} max={20} step={0.05} onChange={setMaintenance} format={v => formatUsd(v)} />
                  <Field label="Power draw" value={powerWatts} min={0} max={8000} step={50} onChange={setPowerWatts} format={v => `${formatInt(v)} W`} />
                  <Field label="Electricity rate" value={electricity} min={0} max={0.4} step={0.005} onChange={setElectricity} format={v => `$${v.toFixed(3)}/kWh`} />
                  <Field label="Upfront contract price" value={upfront} min={0} max={20000} step={50} onChange={setUpfront} format={v => (v === 0 ? 'none' : formatUsd(v))} />
                </div>
                <div className="sh-panel-foot">{SCENARIOS[scenario].label}</div>
              </div>

              <div style={{ display: 'grid', gap: 14 }}>
                <div className="sh-kpis">
                  <div className="sh-kpi">
                    <span>Day 1 posting</span>
                    <b>{formatLtc(schedule!.dailyLtcFirstDay, 6)}</b>
                  </div>
                  <div className="sh-kpi">
                    <span>Term total</span>
                    <b>{formatLtc(schedule!.totalLtc, 4)}</b>
                  </div>
                  <div className="sh-kpi">
                    <span>Term net</span>
                    <b className={schedule!.totalNetUsd >= 0 ? 'pos' : 'neg'}>{formatUsd(schedule!.totalNetUsd)}</b>
                  </div>
                </div>

                <div className="sh-panel">
                  <div className="sh-panel-head">
                    <span style={{ display: 'inline-flex', gap: 7, alignItems: 'center' }}><DatabaseZap size={13} /> Posting schedule · first 7 days</span>
                    <span style={{ textTransform: 'none', letterSpacing: 0 }}>model</span>
                  </div>
                  <div className="sh-panel-body" style={{ padding: 0 }}>
                    <div className="sh-table-wrap" style={{ border: 0, borderRadius: 0 }}>
                      <table className="sh-table">
                        <thead>
                          <tr><th>Day</th><th>LTC</th><th>Gross</th><th>Cost</th><th>Cumulative</th></tr>
                        </thead>
                        <tbody>
                          {schedule!.days.slice(0, 7).map(d => (
                            <tr key={d.day}>
                              <td data-label="Day" className="num">{d.date}</td>
                              <td data-label="LTC" className="num">{d.ltc.toFixed(6)}</td>
                              <td data-label="Gross" className="num">{formatUsd(d.grossUsd)}</td>
                              <td data-label="Cost" className="num">−{formatUsd(d.maintenanceUsd + d.powerUsd)}</td>
                              <td data-label="Cumulative" className="num">{formatLtc(d.cumulativeLtc, 5)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div className="sh-panel-foot">
                    Share of network hashrate: {schedule!.networkSharePct.toExponential(2)}% · network {netHash ? formatHashrate(netHash) : '—'} ·
                    break-even {schedule!.breakEvenDay ? `day ${schedule!.breakEvenDay}` : 'beyond term'}
                  </div>
                </div>

                <RiskNotice title="Why this is a model, not a balance">
                  No capacity is connected, so no pool receipt exists to accrue from. These rows come
                  from the published integration — the moment capacity is live, the same rows are
                  produced from real pool receipts instead of assumptions.
                </RiskNotice>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* gates */}
      <section className="sh-band">
        <div className="sh-wrap">
          <div className="sh-grid c2" style={{ gap: 28, alignItems: 'start' }}>
            <div>
              <SectionHead
                eyebrow="Withdrawal gates"
                title="Can this balance be withdrawn?"
                desc="Evaluated live by the payout policy. A gate with no published value is closed, never skipped."
              />
              <div className="sh-gates">
                {gates.map(g => (
                  <div className="sh-gate" data-state={g.state} key={g.key}>
                    <span className="sh-gate-icon" aria-hidden="true">
                      {g.state === 'open' ? <ShieldCheck size={15} /> : <Lock size={15} />}
                    </span>
                    <div>
                      <b>{g.label}</b>
                      <p>{g.detail}</p>
                    </div>
                    <span className={`sh-gate-tag ${g.state}`}>{g.state === 'open' ? 'open' : 'closed'}</span>
                  </div>
                ))}
              </div>
              <p className="sh-small" style={{ marginTop: 12 }}>
                {openGates} of {gates.length} gates open. A quote for 0.5 LTC returns{' '}
                <b style={{ color: 'var(--sh-silver-100)' }}>{quote.allowed ? 'allowed' : `blocked by ${quote.blockers.length} condition${quote.blockers.length === 1 ? '' : 's'}`}</b>
                {' '}— and no fee, because none is published.
              </p>
            </div>

            <div style={{ display: 'grid', gap: 14 }}>
              <div className="sh-panel">
                <div className="sh-panel-head"><FileCheck2 size={13} /> Published payout policy</div>
                <div className="sh-panel-body">
                  <div className="sh-ledger">
                    <div className="sh-ledger-row"><span>Posting cadence</span><b>{PAYOUT_POLICY.postingCadence}</b></div>
                    <div className="sh-ledger-row"><span>Minimum withdrawal</span><b>{PAYOUT_POLICY.minimumWithdrawalLtc ?? 'not published'}</b></div>
                    <div className="sh-ledger-row"><span>Network fee</span><b>{PAYOUT_POLICY.networkFeeLtc ?? 'not published'}</b></div>
                    <div className="sh-ledger-row"><span>Confirmations</span><b>{PAYOUT_POLICY.confirmationsRequired ?? 'not published'}</b></div>
                    <div className="sh-ledger-row"><span>Hold after address change</span><b>{PAYOUT_POLICY.holdHours ?? 'not published'}</b></div>
                    <div className="sh-ledger-row"><span>Payouts enabled</span><b>{PAYOUT_POLICY.payoutsEnabled ? 'yes' : 'no'}</b></div>
                  </div>
                </div>
                <div className="sh-panel-foot">
                  Unpublished values are printed as unpublished. They cannot be charged or applied until published.
                </div>
              </div>
              <div className="sh-card" style={{ padding: 18 }}>
                <span className="sh-icon-tile lime" aria-hidden="true"><CircleSlash2 size={17} /></span>
                <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>No fee-before-payout, ever</b>
                <p className="sh-small" style={{ margin: 0 }}>
                  A network fee is deducted from the amount being sent, from the published schedule.
                  Nothing is ever charged to release a withdrawal you already earned.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* lifecycle */}
      <section className="sh-band alt">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Contract state"
            title="Every transition needs a precondition"
            desc="A contract moves forward only when the step before it can be evidenced. There is no transition on a timer."
          />
          <div className="sh-table-wrap">
            <table className="sh-table">
              <thead>
                <tr><th>From</th><th>To</th><th>Requires</th></tr>
              </thead>
              <tbody>
                {CONTRACT_TRANSITIONS.map(t => (
                  <tr key={`${t.from}-${t.to}`}>
                    <td data-label="From" className="num">{t.from}</td>
                    <td data-label="To" className="num">{t.to}</td>
                    <td data-label="Requires">{t.requires}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <StatusPill tone="operational" label="Accrual model" />
            <StatusPill tone="operational" label="Ledger postings" />
            <StatusPill tone="pending" label="Capacity" />
            <StatusPill tone="not-connected" label="Payouts" />
          </div>
        </div>
      </section>
    </>
  );
}
