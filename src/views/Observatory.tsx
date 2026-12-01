import { Coins, Cpu, Database, Gauge, Layers, Timer, TrendingDown, TrendingUp, Waves } from 'lucide-react';
import { AreaChart } from '../components/charts';
import { LiveTag } from '../components/LiveTag';
import { Badge, Panel, SkeletonBlock, Stat } from '../components/ui';
import { formatHashrate, formatNumber, networkHashrateFromDifficulty } from '../engine';
import { useChainStats, useLtcMarket, usePriceHistory } from '../engine/live';
import { LTC_BLOCKS_PER_DAY, LTC_BLOCK_REWARD, LTC_BLOCK_SECONDS, LTC_DAILY_ISSUANCE } from '../engine/economy';

function FeedError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="empty-state">
      <strong>Feed unavailable</strong>
      <p>{message}. No figures are shown rather than invented ones.</p>
      <button className="btn ghost sm" onClick={onRetry}>Retry</button>
    </div>
  );
}

export default function Observatory() {
  const market = useLtcMarket();
  const chain = useChainStats();
  const history = usePriceHistory(90);

  const m = market.data;
  const c = chain.data;
  const changeUp = (m?.changePct24h ?? 0) >= 0;

  const pts = history.data ?? [];
  const step = Math.max(1, Math.ceil(pts.length / 180));
  const chart = pts.filter((_, i) => i % step === 0);
  const labels = chart.map(p => new Date(p.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));

  const impliedHs = c ? networkHashrateFromDifficulty(c.difficulty) : null;

  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '76ch' }}>
          The Litecoin network as it is — not as anyone would like it to look. Every figure below is fetched live
          from public sources, timestamped and attributed.
        </p>
        <span className="row" style={{ gap: 12 }}>
          <LiveTag feed={market} source={m?.source} />
          <LiveTag feed={chain} source={c?.source} />
        </span>
      </div>

      {/* ---- Market ---- */}
      <Panel title="Market" sub="CoinPaprika primary · CoinGecko fallback"
        action={<LiveTag feed={market} source={m?.source} compact />}>
        {market.status === 'error' && !m
          ? <FeedError message={market.error ?? 'request failed'} onRetry={market.reload} />
          : (
            <div className="grid-4">
              <Stat label="LTC / USD" icon={<Coins size={15} />}
                value={m ? <span className="num">${m.priceUsd.toFixed(2)}</span> : <SkeletonBlock style={{ width: 90, height: 26 }} />}
                trend={m ? `${changeUp ? '+' : ''}${m.changePct24h.toFixed(2)}% 24h` : undefined}
                tone={changeUp ? 'good' : 'bad'} />
              <Stat label="Market cap" icon={<Layers size={15} />}
                value={m?.marketCapUsd != null ? <span className="num">${formatNumber(m.marketCapUsd / 1e9, 2)}B</span> : <SkeletonBlock style={{ width: 80, height: 26 }} />} />
              <Stat label="24h volume" icon={<Waves size={15} />}
                value={m?.volumeUsd24h != null ? <span className="num">${formatNumber(m.volumeUsd24h / 1e6, 1)}M</span> : <SkeletonBlock style={{ width: 80, height: 26 }} />} />
              <Stat label="Rank" icon={<TrendingUp size={15} />}
                value={m?.rank != null ? <span className="num">#{m.rank}</span> : <SkeletonBlock style={{ width: 44, height: 26 }} />}
                detail="by market cap" />
            </div>
          )}
      </Panel>

      {/* ---- Chain ---- */}
      <Panel title="Chain" sub="Blockchair public API — Litecoin mainnet"
        action={<LiveTag feed={chain} source={c?.source} compact />}>
        {chain.status === 'error' && !c
          ? <FeedError message={chain.error ?? 'request failed'} onRetry={chain.reload} />
          : (
            <div className="grid-4">
              <Stat label="Block height" icon={<Layers size={15} />}
                value={c ? <span className="num">{formatNumber(c.blockHeight, 0)}</span> : <SkeletonBlock style={{ width: 100, height: 26 }} />}
                detail={c ? `latest block ${c.bestBlockTime.slice(11, 19)} UTC` : undefined} />
              <Stat label="Difficulty" icon={<Gauge size={15} />}
                value={c ? <span className="num">{formatNumber(c.difficulty, 0)}</span> : <SkeletonBlock style={{ width: 100, height: 26 }} />}
                detail={c?.nextDifficultyEstimate != null ? `next est. ${formatNumber(c.nextDifficultyEstimate, 0)}` : undefined} />
              <Stat label="Network hashrate (24h)" icon={<Cpu size={15} />}
                value={c && (c.networkHashrateHs != null || impliedHs != null)
                  ? <span className="num">{formatHashrate(c.networkHashrateHs ?? impliedHs ?? 0)}</span>
                  : <SkeletonBlock style={{ width: 90, height: 26 }} />}
                detail={c?.networkHashrateHs != null && impliedHs != null
                  ? `24h average · implied by difficulty: ${formatHashrate(impliedHs)}`
                  : c ? 'derived from difficulty — 24h average field unavailable' : undefined} />
              <Stat label="Mempool" icon={<Timer size={15} />}
                value={c ? <span className="num">{formatNumber(c.mempoolTx, 0)}</span> : <SkeletonBlock style={{ width: 60, height: 26 }} />}
                detail={c ? `${formatNumber(c.mempoolBytes / 1e6, 1)} MB · ${c.mempoolTps.toFixed(1)} tx/s` : undefined} />
              <Stat label="Blocks / 24h" icon={<Layers size={15} />}
                value={c ? <span className="num">{formatNumber(c.blocks24h, 0)}</span> : <SkeletonBlock style={{ width: 60, height: 26 }} />}
                detail={c ? 'target 576' : undefined} />
              <Stat label="Transactions / 24h" icon={<Waves size={15} />}
                value={c ? <span className="num">{formatNumber(c.tx24h, 0)}</span> : <SkeletonBlock style={{ width: 70, height: 26 }} />} />
              <Stat label="Fees (24h median)" icon={<Coins size={15} />}
                value={c?.medianFeeUsd24h != null ? <span className="num">${c.medianFeeUsd24h.toFixed(4)}</span> : <SkeletonBlock style={{ width: 70, height: 26 }} />}
                detail={c?.suggestedFeePerByteSat != null ? `suggested ${formatNumber(c.suggestedFeePerByteSat, 0)} sat/vB` : undefined} />
              <Stat label="Advertising nodes" icon={<Database size={15} />}
                value={c?.nodes != null ? <span className="num">{formatNumber(c.nodes, 0)}</span> : <SkeletonBlock style={{ width: 50, height: 26 }} />}
                detail={c?.nextRetargetEstimate ? `retarget in ${c.nextRetargetEstimate}` : undefined} />
            </div>
          )}
      </Panel>

      {/* ---- Price history ---- */}
      <Panel title="LTC / USD — 90 days" sub="CoinGecko market chart · hourly resolution, downsampled for display"
        action={<LiveTag feed={history} source="CoinGecko" compact />}>
        {history.status === 'error' && !history.data
          ? <FeedError message={history.error ?? 'request failed'} onRetry={history.reload} />
          : chart.length > 1
            ? <AreaChart
                data={chart.map(p => p.usd)}
                labels={labels}
                height={240}
                valueFormat={v => `$${v.toFixed(2)}`}
                xFormat={i => labels[i] ?? ''}
              />
            : <SkeletonBlock style={{ width: '100%', height: 220 }} /> }
      </Panel>

      {/* ---- Mechanics ---- */}
      <div className="grid-2">
        <Panel title="Issuance mechanics" sub="Protocol constants — Litecoin mainnet, Scrypt">
          <div className="kv-row"><span className="kv-key">Block reward</span><span className="kv-val num">{LTC_BLOCK_REWARD} LTC</span></div>
          <div className="kv-row"><span className="kv-key">Target block time</span><span className="kv-val num">{LTC_BLOCK_SECONDS}s</span></div>
          <div className="kv-row"><span className="kv-key">Blocks per day</span><span className="kv-val num">{LTC_BLOCKS_PER_DAY}</span></div>
          <div className="kv-row"><span className="kv-key">Daily issuance</span><span className="kv-val num">{formatNumber(LTC_DAILY_ISSUANCE, 0)} LTC</span></div>
          <div className="kv-row"><span className="kv-key">Hashrate ↔ difficulty</span><span className="kv-val mono" style={{ fontSize: 11.5 }}>H/s = D × 2³² ÷ {LTC_BLOCK_SECONDS}</span></div>
          <div className="methodology mt-16" style={{ fontSize: 11.8 }}>
            Issuance is a protocol constant, not a prediction. What any miner actually earns additionally depends on
            their share of network hashrate, pool fees, downtime and the LTC price at the moment rewards are sold.
          </div>
        </Panel>
        <Panel title="Cross-check" sub="Two independent estimates of the same quantity — shown side by side">
          <div className="kv-row"><span className="kv-key">Blockchair 24h average</span>
            <span className="kv-val num">{c?.networkHashrateHs != null ? formatHashrate(c.networkHashrateHs) : '—'}</span></div>
          <div className="kv-row"><span className="kv-key">Implied by current difficulty</span>
            <span className="kv-val num">{impliedHs != null ? formatHashrate(impliedHs) : '—'}</span></div>
          {c && impliedHs != null && c.networkHashrateHs != null && (
            <div className="kv-row"><span className="kv-key">Divergence</span>
              <span className="kv-val num">{Math.abs((impliedHs - c.networkHashrateHs) / c.networkHashrateHs * 100).toFixed(1)}%</span></div>
          )}
          <div className="methodology mt-16" style={{ fontSize: 11.8 }}>
            Difficulty is a lagging average over the retarget window while hashrate moves constantly — a divergence
            between the two is expected and is itself information. We show both rather than pick the flattering one.
          </div>
          <div className="row mt-16" style={{ gap: 8 }}>
            <Badge tone="info">source: Blockchair</Badge>
            {c?.bestBlockHash && <span className="tx-ref" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>head {c.bestBlockHash.slice(0, 18)}…</span>}
          </div>
        </Panel>
      </div>

      {(market.status === 'error' || chain.status === 'error' || history.status === 'error') && (
        <div className="methodology" style={{ fontSize: 11.8 }}>
          {changeUp ? <TrendingUp size={13} /> : <TrendingDown size={13} />} One or more feeds failed above. Affected
          panels show their last successfully fetched value (marked <b>cached</b>) or an explicit error — this
          platform never fills gaps with simulated data.
        </div>
      )}
    </div>
  );
}