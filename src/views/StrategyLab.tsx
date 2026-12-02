import { useEffect, useMemo, useRef, useState } from 'react';
import { Beaker } from 'lucide-react';
import { AreaChart, Sparkline } from '../components/charts';
import { LiveTag } from '../components/LiveTag';
import { Badge, EmptyState, Panel, Slider, Tabs } from '../components/ui';
import { formatNumber, formatUsd, planStrategies } from '../engine';
import type { Scenario } from '../engine/types';
import { useChainStats, useLtcMarket } from '../engine/live';

export default function StrategyLab() {
  const market = useLtcMarket();
  const chain = useChainStats();

  const [hashrateGH, setHashrateGH] = useState(0);
  const [costUsd, setCostUsd] = useState(0);
  const [uptimePct, setUptimePct] = useState(97.5);
  const [horizon, setMining period] = useState(180);
  const [scenario, setScenario] = useState<Scenario>('base');
  const [reinvestPerGH, setReinvest] = useState(50);
  const [priceOverride, setPriceOverride] = useState<number | null>(null);
  const [diffOverride, setDiffOverride] = useState<number | null>(null);
  const [sel, setSel] = useState('compound');
  const priceInit = useRef(false);
  const diffInit = useRef(false);

  useEffect(() => {
    if (market.data && !priceInit.current) { setPriceOverride(null); priceInit.current = true; }
  }, [market.data]);
  useEffect(() => {
    if (chain.data && !diffInit.current) { setDiffOverride(null); diffInit.current = true; }
  }, [chain.data]);

  const priceUsd = priceOverride ?? market.data?.priceUsd ?? 0;
  const difficulty = diffOverride ?? chain.data?.difficulty ?? 0;

  const results = useMemo(() => {
    if (hashrateGH <= 0 || priceUsd <= 0 || difficulty <= 0) return null;
    return planStrategies({
      hashrateHs: hashrateGH * 1e9,
      costUsd,
      uptimePct,
      horizonDays: horizon,
      scenario,
      priceUsd,
      difficulty,
      reinvestUsdPerGH: reinvestPerGH,
    });
  }, [hashrateGH, costUsd, uptimePct, horizon, scenario, priceUsd, difficulty, reinvestPerGH]);

  const baseline = results?.find(r => r.id === 'withdraw')?.finalUsd ?? 0;
  const selected = results?.find(r => r.id === sel) ?? results?.[1] ?? results?.[0] ?? null;

  return (
    <div className="split" style={{ gridTemplateColumns: 'minmax(300px, 380px) 1fr' }}>
      <div className="stack">
        <Panel title="Your mining details" sub="Add your mining power and costs to compare possible outcomes."
          action={<Beaker size={15} className="muted" />}>
          <div className="assume-grid">
            <Slider label="Mining power" value={hashrateGH} min={0} max={2000} step={5}
              onChange={setHashrateGH} format={v => `${formatNumber(v, 0)} GH/s`} />
            <Slider label="Total plan cost" value={costUsd} min={0} max={200000} step={250}
              onChange={setCostUsd} format={v => formatUsd(v)} />
            <Slider label="Expected uptime" value={uptimePct} min={50} max={100} step={0.5}
              onChange={setUptimePct} format={v => `${v.toFixed(1)}%`} />
            <Slider label="Horizon" value={horizon} min={30} max={365} step={15}
              onChange={setHorizon} format={v => `${v} days`} />
            <Slider label="Reinvestment cost" value={reinvestPerGH} min={10} max={200} step={1}
              onChange={setReinvest} format={v => `$${v} / GH`} />
          </div>
        </Panel>

        <Panel title="Litecoin market conditions" sub="Live data by default. Adjust values to explore alternatives.">
          <div className="stack" style={{ gap: 12 }}>
            <div>
              <span className="slider-label" style={{ display: 'block', marginBottom: 8 }}>Market outlook</span>
              <Tabs items={[{ id: 'bull', label: 'Bull' }, { id: 'base', label: 'Base' }, { id: 'bear', label: 'Bear' }]}
                value={scenario} onChange={setScenario} />
            </div>
            <div className="row wrap" style={{ gap: 14 }}>
              <span className="row" style={{ gap: 8 }}>
                <LiveTag feed={market} source={market.data?.source} compact />
                <button className="btn ghost sm" style={{ padding: '3px 9px', fontSize: 10.5 }}
                  onClick={() => { setPriceOverride(null); priceInit.current = true; }}>price: live</button>
              </span>
              <span className="row" style={{ gap: 8 }}>
                <LiveTag feed={chain} source={chain.data?.source} compact />
                <button className="btn ghost sm" style={{ padding: '3px 9px', fontSize: 10.5 }}
                  onClick={() => { setDiffOverride(null); diffInit.current = true; }}>difficulty: live</button>
              </span>
            </div>
            {priceOverride != null && (
              <Slider label="Price override" value={priceOverride} min={10} max={300} step={0.5}
                onChange={setPriceOverride} format={v => `$${v.toFixed(2)}`} />
            )}
            {diffOverride != null && (
              <Slider label="Difficulty override" value={diffOverride} min={1_000_000} max={400_000_000} step={500_000}
                onChange={setDiffOverride} format={v => formatNumber(v / 1e6, 1) + 'M'} />
            )}
            {priceOverride != null && (
              <button className="btn ghost sm" onClick={() => setPriceOverride(null)}>Clear price override</button>
            )}
            {diffOverride != null && (
              <button className="btn ghost sm" onClick={() => setDiffOverride(null)}>Clear difficulty override</button>
            )}
          </div>
        </Panel>
      </div>

      <div className="stack">
        {!results ? (
          <Panel title="Compare your options" sub="Withdraw · Compound · Expand · Extend · Diversify"
            action={<Badge tone="warn">awaiting inputs</Badge>}>
            <EmptyState
              title="Add your mining details to compare different approaches"
              desc="Set your hashrate (and cost/uptime if you hold contracts). Price and difficulty load from the live feeds. The lab then projects five reward-handling strategies side by side under identical market assumptions — the only difference between them is what you do with the rewards."
            />
          </Panel>
        ) : (
          <>
            <Panel title={selected ? `${selected.label} — projection` : 'Projection'} sub={selected?.description}
              action={<Badge tone="info">planning model</Badge>}>
              {selected && (
                <AreaChart data={selected.series} labels={selected.series.map((_, i) => `Day ${i + 1}`)}
                  height={230} valueFormat={v => formatUsd(v)} />
              )}
            </Panel>

            <Panel title="Side-by-side comparison" sub={`Cumulative reward cash-flow at day ${horizon} — click a row to chart it`}>
              <div className="strategy-compare">
                {results.map(r => (
                  <button key={r.id} className="strategy-row"
                    style={{ cursor: 'pointer', borderColor: sel === r.id ? 'rgba(163,230,53,.45)' : undefined, background: sel === r.id ? 'rgba(163,230,53,.04)' : undefined }}
                    onClick={() => setSel(r.id)}>
                    <div>
                      <b>{r.label}</b>
                      <div className="tx-ref" style={{ marginTop: 3 }}>{r.description}</div>
                    </div>
                    <Sparkline data={r.series.filter((_, i) => i % Math.max(1, Math.ceil(r.series.length / 40)) === 0)}
                      width={240} height={40}
                      color={r.id === 'withdraw' ? '#5b9bea' : r.id === 'compound' ? '#A3E635' : r.id === 'expand' ? '#EF4444' : r.id === 'extend' ? '#b48cf2' : '#3ddc97'} />
                    <span className="val">
                      {formatUsd(r.finalUsd)}
                      <small>{r.finalUsd >= baseline ? '+' : '−'}{formatUsd(Math.abs(r.finalUsd - baseline))} vs withdraw</small>
                    </span>
                  </button>
                ))}
              </div>
              <div className="methodology mt-16" style={{ fontSize: 11.8 }}>
                All strategies model the same position under identical live-network assumptions; they differ only in
                reward handling. Compounding uses your reinvestment price input; expansion prices new capacity at 25%
                of your stated cost. Outputs are planning models — not forecasts, not payouts.
              </div>
            </Panel>
          </>
        )}
      </div>
    </div>
  );
}