// Earnings calculator — a working, inspectable model. It is the only
// interactive surface on the public site, and it exists to make the claim
// "the model is auditable" checkable rather than rhetorical.
//
// Live network values (price, difficulty) come from the public feeds; every
// other input is yours. Nothing is pre-filled with a made-up plan.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Calculator as CalcIcon, Gauge, Info, Zap } from 'lucide-react';
import { useChainStats, useLtcMarket } from '../../engine/live';
import { formatUsd, formatInt } from '../../engine/calculator';
import {
  SCENARIOS, dailyElectricityUsd, formatHashrate, formatLtc, formatPct, minerDailyLtc,
  networkHashrateFromDifficulty, termEstimate, LTC_BLOCK_REWARD,
} from '../../engine/economy';
import type { Scenario } from '../../engine/types';
import { MLink, RiskNotice, SectionHead, usePageMeta } from '../../components/marketing';
import { AreaChart } from '../../components/charts';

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

export default function Calculator() {
  usePageMeta(
    'Earnings calculator',
    'Estimate potential Litecoin rewards using current network data and your chosen mining power, uptime, duration and running costs.',
  );

  const market = useLtcMarket();
  const chain = useChainStats();
  const price = market.data?.priceUsd ?? 0;
  const liveDifficulty = chain.data?.difficulty ?? 0;

  const [hashrateGh, setHashrateGh] = useState(50);
  const [uptime, setUptime] = useState(97);
  const [days, setDays] = useState(90);
  const [maintenance, setMaintenance] = useState(1.85);
  const [powerWatts, setPowerWatts] = useState(3250);
  const [electricity, setElectricity] = useState(0.11);
  const [upfront, setUpfront] = useState(0);
  const [scenario, setScenario] = useState<Scenario>('base');

  const assumptions = useMemo(() => ({
    hashrateHs: hashrateGh * 1e9,
    ltcPriceUsd: price,
    difficulty: liveDifficulty,
    uptimePct: uptime,
    maintenanceUsdPerDay: maintenance,
    electricityUsdPerKwh: electricity,
    powerWatts,
    durationDays: days,
  }), [hashrateGh, price, liveDifficulty, uptime, maintenance, electricity, powerWatts, days]);

  const ready = price > 0 && liveDifficulty > 0;

  const result = useMemo(
    () => (ready ? termEstimate(assumptions, { scenario, upfrontUsd: upfront }) : null),
    [assumptions, scenario, upfront, ready],
  );

  // Cumulative net USD, integrated exactly as economy.ts integrates it.
  const series = useMemo(() => {
    if (!ready) return [];
    const tuning = SCENARIOS[scenario];
    const opex = Math.max(0, maintenance) + dailyElectricityUsd(assumptions);
    const total = Math.max(1, Math.round(days));
    let cum = -Math.max(0, upfront);
    const out: number[] = [];
    for (let d = 0; d < total; d++) {
      const diff = liveDifficulty * Math.pow(1 + tuning.difficultyGrowthPerDay, d);
      const dayLtc = minerDailyLtc({ ...assumptions, difficulty: diff });
      cum += dayLtc * price * tuning.priceFactor - opex;
      out.push(Math.round(cum * 100) / 100);
    }
    return out;
  }, [ready, assumptions, scenario, maintenance, days, price, liveDifficulty, upfront]);

  const labels = useMemo(
    () => Array.from({ length: series.length }, (_, i) => `Day ${i + 1}`),
    [series.length],
  );

  const netHash = liveDifficulty > 0 ? networkHashrateFromDifficulty(liveDifficulty) : null;
  const breakEven = series.findIndex(v => v >= 0);

  return (
    <>
      <section className="sh-page-hero">
        <div className="sh-wrap">
          <span className="sh-eyebrow">Reward calculator</span>
          <h1 className="sh-h1">Run the numbers yourself</h1>
          <p className="sh-lede">
            Use current Litecoin price and network difficulty as a starting point. Adjust the values to explore different outcomes.
            come from public feeds; hashrate, uptime, power and costs are yours. Every exclusion is
            listed under the result.
          </p>
        </div>
      </section>

      <section className="sh-band">
        <div className="sh-wrap">
          {!ready ? (
            <div className="sh-panel" style={{ maxWidth: 720 }}>
              <div className="sh-panel-head"><Gauge size={13} /> Waiting on live network values</div>
              <div className="sh-panel-body">
                <p className="sh-small" style={{ margin: 0 }}>
                  The calculator needs the latest Litecoin price and network difficulty. Both are
                  {market.status === 'error' || chain.status === 'error' ? ' currently erroring' : ' still connecting'}.
                  We will not substitute an invented value to make the calculator look complete.
                </p>
                <div className="sh-facts">
                  <span className="sh-fact">Price feed <b>{market.status}</b></span>
                  <span className="sh-fact">Chain feed <b>{chain.status}</b></span>
                </div>
              </div>
              <div className="sh-panel-foot">Reload the page, or check the transparency page for feed state.</div>
            </div>
          ) : (
            <div className="sh-calc">
              {/* inputs */}
              <div className="sh-panel">
                <div className="sh-panel-head"><CalcIcon size={13} /> Your assumptions</div>
                <div className="sh-panel-body">
                  <div className="sh-seg" role="group" aria-label="Scenario">
                    {SCENARIO_ORDER.map(s => (
                      <button key={s} type="button" aria-pressed={scenario === s} onClick={() => setScenario(s)}>
                        {s === 'base' ? 'Base' : s === 'bull' ? 'Bull' : 'Bear'}
                      </button>
                    ))}
                  </div>
                  <p className="sh-small" style={{ margin: 0 }}>{SCENARIOS[scenario].label}</p>

                  <Field label="Allocated hashrate" value={hashrateGh} min={1} max={2000} step={1}
                    onChange={setHashrateGh} format={v => `${formatInt(v)} GH/s`} />
                  <Field label="Uptime applied" value={uptime} min={80} max={100} step={0.5}
                    onChange={setUptime} format={v => `${v.toFixed(1)}%`} />
                  <Field label="Mining period" value={days} min={30} max={365} step={5}
                    onChange={setDays} format={v => `${v} days`} />
                  <Field label="Maintenance per day" value={maintenance} min={0} max={20} step={0.05}
                    onChange={setMaintenance} format={v => formatUsd(v)} />
                  <Field label="Power draw" value={powerWatts} min={0} max={8000} step={50}
                    onChange={setPowerWatts} format={v => `${formatInt(v)} W`} />
                  <Field label="Electricity rate" value={electricity} min={0} max={0.4} step={0.005}
                    onChange={setElectricity} format={v => `$${v.toFixed(3)}/kWh`} />
                  <Field label="Plan price" value={upfront} min={0} max={20000} step={50}
                    onChange={setUpfront} format={v => (v === 0 ? 'none' : formatUsd(v))} />
                </div>
                <div className="sh-panel-foot">
                  Enter a plan price if you already have one. Leave it at zero to explore before choosing a plan.
                </div>
              </div>

              {/* results */}
              <div style={{ display: 'grid', gap: 14 }}>
                <div className="sh-panel">
                  <div className="sh-panel-head">
                    <span style={{ display: 'inline-flex', gap: 7, alignItems: 'center' }}><Zap size={13} /> Estimated result · {scenario} scenario</span>
                    <span style={{ textTransform: 'none', letterSpacing: 0, color: 'var(--sh-silver-500)' }}>estimate only</span>
                  </div>
                  <div className="sh-panel-body">
                    <div className="sh-kpis">
                      <div className="sh-kpi">
                        <span>Daily LTC</span>
                        <b>{formatLtc(result!.dailyLtcAvg, 5)}</b>
                      </div>
                      <div className="sh-kpi">
                        <span>Term gross</span>
                        <b>{formatUsd(result!.termGrossUsd)}</b>
                      </div>
                      <div className="sh-kpi">
                        <span>Term net</span>
                        <b className={result!.termNetUsd >= 0 ? 'pos' : 'neg'}>{formatUsd(result!.termNetUsd)}</b>
                      </div>
                    </div>

                    <div style={{ marginTop: 4 }}>
                      <AreaChart
                        data={series}
                        labels={labels}
                        height={190}
                        color="#22D3EE"
                        valueFormat={v => formatUsd(v)}
                        xFormat={i => `Day ${i + 1}`}
                      />
                      <p className="sh-small" style={{ margin: '6px 0 0' }}>
                        Cumulative net USD after maintenance and power, starting below zero when an
                        upfront price is entered.
                      </p>
                    </div>
                  </div>
                  <div className="sh-panel-foot">
                    This is an estimate, not a guaranteed return. Actual rewards change with network conditions and mining performance.
                  </div>
                </div>

                <div className="sh-panel">
                  <div className="sh-panel-head"><Info size={13} /> Where the number comes from</div>
                  <div className="sh-panel-body">
                    <div className="sh-ledger">
                      <div className="sh-ledger-row"><span>Network difficulty (live)</span><b>{formatInt(liveDifficulty)}</b></div>
                      <div className="sh-ledger-row"><span>Implied network hashrate</span><b>{netHash ? formatHashrate(netHash) : '—'}</b></div>
                      <div className="sh-ledger-row"><span>LTC price (live)</span><b>{formatUsd(price)}</b></div>
                      <div className="sh-ledger-row"><span>Block reward</span><b>{LTC_BLOCK_REWARD} LTC</b></div>
                      <div className="sh-ledger-row"><span>Gross mined over term</span><b>{formatLtc(result!.termGrossLtc, 4)}</b></div>
                      <div className="sh-ledger-row"><span>Maintenance + power over term</span><b>−{formatUsd(result!.termCostUsd)}</b></div>
                      {upfront > 0 && <div className="sh-ledger-row"><span>Upfront contract price</span><b>−{formatUsd(upfront)}</b></div>}
                      <div className="sh-ledger-row"><span>Return on invested</span><b>{formatPct(result!.roiPct)}</b></div>
                      <div className="sh-ledger-row">
                        <span>Break-even</span>
                        <b>{breakEven >= 0 ? `day ${breakEven + 1}` : 'beyond term'}</b>
                      </div>
                      <div className="sh-ledger-row total"><span>Weighted estimated net</span><b>{formatUsd(result!.riskAdjustedNetUsd)}</b></div>
                    </div>
                  </div>
                  <div className="sh-panel-foot">
                    Risk-adjusted net weights the base, bull and bear scenarios as published.
                  </div>
                </div>

                <RiskNotice title="What this estimate cannot predict">
                  Pool fees and variance, transaction and network fees, halving events, hardware
                  failure, and price drift beyond the selected scenario. Difficulty grows at the
                  published scenario rate. Do not treat any figure here as a payout promise.
                </RiskNotice>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <MLink to="/mining-plans" className="btn secondary">Compare published plans</MLink>
                  <MLink to="/transparency" className="btn ghost">How estimates are calculated <ArrowRight size={14} /></MLink>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="sh-band alt tight">
        <div className="sh-wrap mid">
          <SectionHead eyebrow="Assumptions" title="How this estimate works" />
          <ul className="sh-list">
            {(result?.assumptions ?? [
              `Block reward ${LTC_BLOCK_REWARD} LTC on 150-second blocks`,
              'Difficulty compounded daily at the selected scenario rate',
              'Issuance scaled by your uptime',
              'Fees, pool variance, halving events and price drift excluded',
            ]).map(a => (
              <li key={a}><Info size={14} /><span>{a}</span></li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
