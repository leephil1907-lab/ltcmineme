import { useEffect, useRef, useState } from 'react';
import { BrainCircuit, RefreshCw } from 'lucide-react';
import { LiveTag } from '../components/LiveTag';
import { Badge, Panel, PreviewTag, Slider, Stat, Tabs } from '../components/ui';
import { formatLtc, formatNumber, formatPct, formatUsd, termEstimate } from '../engine';
import { SCENARIOS } from '../engine/economy';
import type { Assumptions, Scenario } from '../engine/types';
import { useChainStats, useLtcMarket } from '../engine/live';

const ZERO_ASSUMPTIONS: Assumptions = {
  hashrateHs: 0,
  ltcPriceUsd: 0,
  difficulty: 0,
  uptimePct: 97.5,
  maintenanceUsdPerDay: 0,
  electricityUsdPerKwh: 0,
  powerWatts: 0,
  durationDays: 90,
};

function NumberField({ label, value, onChange, suffix, hint }: {
  label: string; value: number; onChange: (v: number) => void; suffix?: string; hint?: React.ReactNode;
}) {
  return (
    <div>
      <span className="slider-label" style={{ display: 'block', marginBottom: 6 }}>{label}</span>
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <input
          className="mono"
          type="number"
          min={0}
          step="any"
          value={Number.isFinite(value) ? value : ''}
          onChange={e => onChange(Math.max(0, Number(e.target.value) || 0))}
          style={{
            width: 150, background: 'var(--bg-2)', border: '1px solid var(--line)', borderRadius: 8,
            color: 'var(--text)', padding: '8px 10px', fontSize: 13, fontVariantNumeric: 'tabular-nums',
          }}
        />
        {suffix && <span className="muted" style={{ fontSize: 12 }}>{suffix}</span>}
      </div>
      {hint && <div className="slider-hint" style={{ marginTop: 5 }}>{hint}</div>}
    </div>
  );
}

export default function Intelligence() {
  const market = useLtcMarket();
  const chain = useChainStats();
  const [a, setA] = useState<Assumptions>(ZERO_ASSUMPTIONS);
  const [scenario, setScenario] = useState<Scenario>('base');
  const priceTouched = useRef(false);
  const diffTouched = useRef(false);

  // Load live network values into the model as defaults — the user can
  // override any field, after which live updates no longer touch it.
  useEffect(() => {
    if (market.data && !priceTouched.current) setA(prev => ({ ...prev, ltcPriceUsd: market.data!.priceUsd }));
  }, [market.data]);
  useEffect(() => {
    if (chain.data && !diffTouched.current) setA(prev => ({ ...prev, difficulty: chain.data!.difficulty }));
  }, [chain.data]);

  const set = (patch: Partial<Assumptions>) => setA(prev => ({ ...prev, ...patch }));
  const useLivePrice = () => { priceTouched.current = false; if (market.data) set({ ltcPriceUsd: market.data.priceUsd }); };
  const useLiveDifficulty = () => { diffTouched.current = false; if (chain.data) set({ difficulty: chain.data.difficulty }); };

  const ready = a.hashrateHs > 0 && a.ltcPriceUsd > 0 && a.difficulty > 0;
  const est = ready ? termEstimate(a, { scenario }) : null;

  return (
    <div className="split" style={{ gridTemplateColumns: 'minmax(320px, 420px) 1fr' }}>
      <div className="stack">
        <Panel title="Your inputs" sub="Costs and capacity are yours to state — the model never invents them"
          action={<BrainCircuit size={15} className="muted" />}>
          <div className="assume-grid">
            <Slider label="Your hashrate" value={a.hashrateHs / 1e9} min={0} max={2000} step={1}
              onChange={v => set({ hashrateHs: v * 1e9 })} format={v => `${formatNumber(v, 0)} GH/s`} />
            <NumberField label="LTC price" value={a.ltcPriceUsd} suffix="USD"
              onChange={v => { priceTouched.current = true; set({ ltcPriceUsd: v }); }}
              hint={<>
                <span className="row" style={{ gap: 8 }}>
                  <LiveTag feed={market} source={market.data?.source} compact />
                  <button className="btn ghost sm" style={{ padding: '2px 8px', fontSize: 10.5 }} onClick={useLivePrice}>
                    <RefreshCw size={10} /> use live
                  </button>
                </span>
              </>} />
            <NumberField label="Network difficulty" value={a.difficulty}
              onChange={v => { diffTouched.current = true; set({ difficulty: v }); }}
              hint={<>
                <span className="row" style={{ gap: 8 }}>
                  <LiveTag feed={chain} source={chain.data?.source} compact />
                  <button className="btn ghost sm" style={{ padding: '2px 8px', fontSize: 10.5 }} onClick={useLiveDifficulty}>
                    <RefreshCw size={10} /> use live
                  </button>
                </span>
              </>} />
            <Slider label="Expected uptime" value={a.uptimePct} min={50} max={100} step={0.5}
              onChange={v => set({ uptimePct: v })} format={v => formatPct(v)} />
            <NumberField label="Maintenance fee" value={a.maintenanceUsdPerDay} suffix="USD / day"
              onChange={v => set({ maintenanceUsdPerDay: v })} />
            <Slider label="Electricity price" value={a.electricityUsdPerKwh} min={0} max={0.5} step={0.005}
              onChange={v => set({ electricityUsdPerKwh: v })} format={v => `$${v.toFixed(3)} / kWh`} />
            <NumberField label="Equipment power draw" value={a.powerWatts} suffix="watts"
              onChange={v => set({ powerWatts: v })} />
            <Slider label="Horizon" value={a.durationDays} min={7} max={730} step={1}
              onChange={v => set({ durationDays: v })} format={v => `${v} days`} />
          </div>
        </Panel>

        <Panel title="Market scenario" sub="Difficulty ramp and price factor — disclosed, symmetric">
          <Tabs items={[{ id: 'bull', label: 'Bull' }, { id: 'base', label: 'Base' }, { id: 'bear', label: 'Bear' }]}
            value={scenario} onChange={setScenario} />
          <p className="methodology mt-16" style={{ fontSize: 12.2, margin: '14px 0 0' }}>{SCENARIOS[scenario].label}</p>
        </Panel>
      </div>

      <div className="stack">
        <Panel title="Term projection" sub={ready ? `${formatNumber(a.durationDays, 0)}-day horizon · ${scenario} scenario` : 'Awaiting inputs'}
          action={<PreviewTag>Model estimate — not a payout</PreviewTag>}>
          {!ready && (
            <div className="empty-state">
              <strong>Enter your position to model it</strong>
              <p>
                Set your hashrate above. Price and difficulty load automatically from the live feeds
                {market.data || chain.data ? '' : ' (currently connecting)'}; every other input is yours.
                The model computes day-by-day with a difficulty ramp — it does not extrapolate a straight line.
              </p>
            </div>
          )}
          {est && (
            <>
              <div className="grid-3">
                <Stat label="Term gross" value={<span className="num">{formatUsd(est.termGrossUsd)}</span>}
                  detail={`${formatLtc(est.termGrossLtc)} LTC`} />
                <Stat label="Term costs" value={<span className="num">{formatUsd(est.termCostUsd)}</span>}
                  detail="maintenance + electricity" />
                <Stat label="Net result" value={<span className="num" style={{ color: est.termNetUsd >= 0 ? 'var(--emerald)' : 'var(--bad)' }}>{formatUsd(est.termNetUsd)}</span>}
                  detail={`ROI ${formatPct(est.roiPct)}`} tone={est.termNetUsd >= 0 ? 'good' : 'bad'} />
              </div>
              <div className="hr" />
              <div className="grid-3">
                <Stat label="Break-even" value={<span className="num">{est.breakEvenDay != null ? `day ${est.breakEvenDay}` : 'beyond horizon'}</span>} />
                <Stat label="Daily average" value={<span className="num">{formatUsd(est.dailyUsdAvg)}</span>}
                  detail={`${formatLtc(est.dailyLtcAvg)} LTC/day`} />
                <Stat label="Risk-adjusted net" value={<span className="num">{formatUsd(est.riskAdjustedNetUsd)}</span>}
                  detail="bull / base / bear blend" />
              </div>
              <div className="hr" />
              <div className="eyebrow" style={{ marginBottom: 8 }}>Assumptions used</div>
              <ul className="check-list">
                {est.assumptions.map(x => <li key={x}>{x}</li>)}
              </ul>
            </>
          )}
        </Panel>

        <Panel title="Model transparency" sub="What this engine does and does not claim">
          <div className="methodology" style={{ fontSize: 12.3 }}>
            <b>Method.</b> Rewards integrate the Scrypt issuance constant (3,600 LTC/day at 6.25 LTC per 150-second
            block) against your share of network hashrate implied by difficulty, with a per-day difficulty ramp per
            the selected scenario, uptime weighting, and day-by-day compounding of costs. Price scenarios scale the
            live price by disclosed factors.
            <br /><br />
            <b>Excluded.</b> Halvings, pool fee variability, equipment failure, difficulty shocks beyond the ramp,
            fee markets, jurisdictional energy changes and exchange-rate movement beyond the scenario factors.
            <br /><br />
            <b>Claim boundary.</b> Every output is an estimate under stated assumptions. It is not a payout, a
            forecast, or a guarantee. Actual results depend on conditions no model controls.
          </div>
          <div className="row mt-16" style={{ gap: 8 }}>
            <Badge tone="info">live: price · difficulty</Badge>
            <Badge tone="warn">estimates only</Badge>
          </div>
        </Panel>
      </div>
    </div>
  );
}