// Transparency — the page the rest of the site points at. It answers three
// questions with real state: where numbers come from, what the model assumes,
// and what is not measured yet.
import { Activity, Clock, DatabaseZap, Eye, FileCheck2, LineChart, ShieldCheck } from 'lucide-react';
import { useChainStats, useLtcMarket, formatAge } from '../../engine/live';
import { formatUsdCompact, formatCompact } from '../../engine/calculator';
import { MLink, RiskNotice, SectionHead, StatusPill, usePageMeta } from '../../components/marketing';
import { ProvenanceDiagram, StackDiagram } from '../../components/diagrams';

export default function Transparency() {
  usePageMeta(
    'Transparency center',
    'Where every SilverHash number comes from: public data sources with fetch times, the estimate model with its exclusions, and the platform components that are not live yet.',
  );

  const market = useLtcMarket();
  const chain = useChainStats();

  return (
    <>
      <section className="sh-page-hero">
        <div className="sh-wrap">
          <span className="sh-eyebrow">Transparency center</span>
          <h1 className="sh-h1">Everything we show, you can check</h1>
          <p className="sh-lede">
            Three claims hold the platform together: the data is real and attributed, the model
            discloses its assumptions, and the ledger is append-only. Here is the evidence for each,
            including what is still missing.
          </p>
          <div className="sh-page-hero-actions">
            <MLink to="/app/proof" className="btn primary">Open the ledger console</MLink>
            <MLink to="/security" className="btn secondary">Security posture</MLink>
          </div>
        </div>
      </section>

      {/* provenance */}
      <section className="sh-band">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Data provenance"
            title="Where the numbers come from"
            desc="Every figure travels one path: a public source, the browser's cached feed, then the page — with its source and fetch time attached."
          />
          <ProvenanceDiagram
            out="Live telemetry · estimate model · console"
            rows={[
              {
                source: 'Blockchair',
                feeds: 'Block height, difficulty, 24h hashrate, mempool, fees, nodes.',
                cadence: 'polled every 5 minutes',
                icon: <DatabaseZap size={17} />,
              },
              {
                source: 'CoinPaprika',
                feeds: 'LTC spot price, 24h change, volume, market cap, rank.',
                cadence: 'polled every 5 minutes',
                icon: <LineChart size={17} />,
              },
              {
                source: 'CoinGecko',
                feeds: 'Fallback market source, and the 7-day price history behind the sparkline.',
                cadence: 'fallback · history every 30 minutes',
                icon: <Activity size={17} />,
              },
            ]}
          />

          <div className="sh-grid c3" style={{ marginTop: 20 }}>
            <div className="sh-panel">
              <div className="sh-panel-head"><Clock size={13} /> Current feed state</div>
              <div className="sh-panel-body">
                <div className="sh-ledger">
                  <div className="sh-ledger-row"><span>Chain feed</span><b>{chain.status}</b></div>
                  <div className="sh-ledger-row"><span>Market feed</span><b>{market.status}</b></div>
                  <div className="sh-ledger-row"><span>Chain read age</span><b>{formatAge(chain.updatedAt)}</b></div>
                  <div className="sh-ledger-row"><span>Market read age</span><b>{formatAge(market.updatedAt)}</b></div>
                  <div className="sh-ledger-row"><span>Source label</span><b>{market.data?.source ?? '—'}</b></div>
                </div>
              </div>
              <div className="sh-panel-foot">
                {chain.fromCache || market.fromCache
                  ? 'At least one value is from cache because an upstream was unreachable — its age is shown above.'
                  : 'Both feeds responded live on this visit.'}
              </div>
            </div>
            <div className="sh-panel">
              <div className="sh-panel-head"><Eye size={13} /> Reported values</div>
              <div className="sh-panel-body">
                <div className="sh-ledger">
                  <div className="sh-ledger-row"><span>LTC price</span><b>{market.data ? formatUsdCompact(market.data.priceUsd) : '—'}</b></div>
                  <div className="sh-ledger-row"><span>Difficulty</span><b>{chain.data ? formatCompact(chain.data.difficulty) : '—'}</b></div>
                  <div className="sh-ledger-row"><span>Block height</span><b>{chain.data ? `#${chain.data.blockHeight.toLocaleString('en-US')}` : '—'}</b></div>
                  <div className="sh-ledger-row"><span>Blocks mined 24h</span><b>{chain.data ? chain.data.blocks24h.toLocaleString('en-US') : '—'}</b></div>
                </div>
              </div>
              <div className="sh-panel-foot">Shown for comparison against the public source itself.</div>
            </div>
            <div className="sh-panel">
              <div className="sh-panel-head"><FileCheck2 size={13} /> Integrity rules</div>
              <div className="sh-panel-body">
                <ul className="sh-list" style={{ gap: 9 }}>
                  <li><ShieldCheck size={14} /><span>No sample, seeded or demo data anywhere in the product.</span></li>
                  <li><ShieldCheck size={14} /><span>Feed failure renders an error state, never a fallback number.</span></li>
                  <li><ShieldCheck size={14} /><span>Estimates are labelled as estimates wherever they appear.</span></li>
                  <li><ShieldCheck size={14} /><span>Cached values are marked with their real age.</span></li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* model */}
      <section className="sh-band alt">
        <div className="sh-wrap">
          <div className="sh-grid c2" style={{ gap: 28, alignItems: 'start' }}>
            <div>
              <SectionHead
                eyebrow="The model"
                title="Published assumptions"
                desc="These are the constants and rates the estimate model applies. Nothing else is applied silently."
              />
              <div className="sh-table-wrap">
                <table className="sh-table">
                  <thead>
                    <tr><th>Assumption</th><th>Value</th></tr>
                  </thead>
                  <tbody>
                    <tr><td data-label="Assumption">Block reward</td><td data-label="Value" className="num">6.25 LTC</td></tr>
                    <tr><td data-label="Assumption">Target block time</td><td data-label="Value" className="num">150 s</td></tr>
                    <tr><td data-label="Assumption">Blocks per day</td><td data-label="Value" className="num">576</td></tr>
                    <tr><td data-label="Assumption">Difficulty ramp</td><td data-label="Value" className="num">per scenario</td></tr>
                    <tr><td data-label="Assumption">Scenario weights</td><td data-label="Value" className="num">50 / 30 / 20</td></tr>
                    <tr><td data-label="Assumption">Uptime</td><td data-label="Value" className="num">user-set</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div style={{ display: 'grid', gap: 14 }}>
              <div className="sh-panel">
                <div className="sh-panel-head">Excluded, and disclosed</div>
                <div className="sh-panel-body">
                  <ul className="sh-list">
                    <li><span>Pool fees and pool luck variance</span></li>
                    <li><span>Transaction and network fees</span></li>
                    <li><span>Halving events inside the term</span></li>
                    <li><span>Hardware failure and curtailment</span></li>
                    <li><span>Price drift beyond the selected scenario</span></li>
                  </ul>
                </div>
                <div className="sh-panel-foot">
                  A model that hid these would be more flattering and less honest.
                </div>
              </div>
              <RiskNotice title="The claim boundary">
                Estimates are projections, never payouts. Actual rewards depend on difficulty, price
                and pool performance, and can be lower than every scenario shown.
              </RiskNotice>
            </div>
          </div>
        </div>
      </section>

      {/* what is not live */}
      <section className="sh-band">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Still missing"
            title="What is not measured or live"
            desc="The list below is the reason capacity and payments are gated. Each row stays empty until it can be substantiated."
          />
          <StackDiagram
            layers={[
              {
                name: 'Facility & hardware verification',
                detail: 'No facility appears in a public registry before an independent check.',
                items: ['facility audit', 'uptime attestation', 'hardware inventory'],
                tone: 'pending',
              },
              {
                name: 'Pool & reward reporting',
                detail: 'Actual accepted shares and pool rewards require a connected pool API.',
                items: ['pool api', 'accepted shares', 'reward reconciliation'],
                tone: 'pending',
              },
              {
                name: 'Payments & withdrawals',
                detail: 'No money movement exists until a provider is connected and disclosed.',
                items: ['payment provider', 'withdrawal policy', 'fee schedule'],
                tone: 'pending',
              },
            ]}
          />
          <div style={{ marginTop: 18, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <StatusPill tone="operational" label="Data feeds" />
            <StatusPill tone="operational" label="Accounts" />
            <StatusPill tone="operational" label="Ledger" />
            <StatusPill tone="operational" label="Estimate model" />
            <StatusPill tone="pending" label="Capacity" />
            <StatusPill tone="not-connected" label="Payouts" />
          </div>
        </div>
      </section>
    </>
  );
}
