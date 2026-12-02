// How it works — the contract lifecycle with a responsive stage diagram, the
// model explained in four steps, and the exact public inputs the model reads.
import {
  Activity, ArrowRight, Blocks, Check, CircleSlash2, Cpu, DatabaseZap, Gauge, LineChart,
  Radio, ShieldCheck, Wallet,
} from 'lucide-react';
import { useChainStats, useLtcMarket } from '../../engine/live';
import { formatUsd, formatCompact } from '../../engine/calculator';
import { formatHashrate, networkHashrateFromDifficulty, LTC_BLOCK_REWARD, LTC_BLOCKS_PER_DAY } from '../../engine/economy';
import { MLink, RiskNotice, SectionHead, StatusPill, usePageMeta } from '../../components/marketing';
import { FlowRail } from '../../components/diagrams';

export default function HowItWorks() {
  usePageMeta(
    'How hosted Litecoin mining works',
    'How a SilverHash contract maps to hashrate: reserve capacity, estimate with a visible model, accrue real rewards into an append-only ledger, and verify independently.',
  );

  const market = useLtcMarket();
  const chain = useChainStats();
  const price = market.data;
  const diff = chain.data?.difficulty;
  const netHash = chain.data?.networkHashrateHs ?? (diff && diff > 0 ? networkHashrateFromDifficulty(diff) : null);

  return (
    <>
      <section className="sh-page-hero">
        <div className="sh-wrap">
          <span className="sh-eyebrow">How it works</span>
          <h1 className="sh-h1">From live network data to transparent estimates</h1>
          <p className="sh-lede">
            SilverHash allocates hosted Litecoin mining capacity to customer contracts. The data,
            account and estimate layers run live today. Capacity, payments and payouts activate only
            when verified providers connect — and every stage below is labelled with its real status.
          </p>
          <div className="sh-page-hero-actions">
            <MLink to="/mining-plans" className="btn primary">View mining plans <ArrowRight size={15} /></MLink>
            <MLink to="/calculator" className="btn secondary">Try the calculator</MLink>
          </div>
        </div>
      </section>

      {/* lifecycle diagram */}
      <section className="sh-band">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Allocation lifecycle"
            title="How a contract maps to hashrate"
            desc="A plan reserves a defined share of hosted capacity for a fixed term. Two of these stages are live, three are pending — drawn exactly as they are."
          />
          <FlowRail
            label="Contract allocation lifecycle"
            stages={[
              { icon: <LineChart size={16} />, title: 'Read the network', sub: 'Difficulty, hashrate and price', tone: 'live' },
              { icon: <Cpu size={16} />, title: 'Reserve capacity', sub: 'Allocation recorded against a term', tone: 'pending' },
              { icon: <Activity size={16} />, title: 'Estimate', sub: 'Day-by-day difficulty ramp', tone: 'live' },
              { icon: <Blocks size={16} />, title: 'Rewards accrue', sub: 'Actual pool rewards, not projections', tone: 'pending' },
              { icon: <ShieldCheck size={16} />, title: 'Verify', sub: 'Recompute from the audit trail', tone: 'live' },
            ]}
            caption="Pending stages activate when a verified facility and payment provider connect. Until then no capacity can be sold and no payout can be posted."
          />

          <div className="sh-grid c2" style={{ marginTop: 22 }}>
            <div className="sh-panel">
              <div className="sh-panel-head"><Radio size={13} /> Live today</div>
              <div className="sh-panel-body">
                <ul className="sh-list">
                  <li><Check size={14} /><span><b>Accounts and sessions.</b> Email confirmation, password reset and a private console.</span></li>
                  <li><Check size={14} /><span><b>Network and market feeds.</b> Blockchair for chain data, CoinPaprika with a CoinGecko fallback for price.</span></li>
                  <li><Check size={14} /><span><b>Estimate model.</b> Integrates rewards day by day with a difficulty ramp and your assumptions.</span></li>
                  <li><Check size={14} /><span><b>Double-entry ledger.</b> Append-only postings in Postgres that you can recompute.</span></li>
                </ul>
              </div>
            </div>
            <div className="sh-panel">
              <div className="sh-panel-head"><CircleSlash2 size={13} /> Pending or not connected</div>
              <div className="sh-panel-body">
                <ul className="sh-list">
                  <li className="dim"><CircleSlash2 size={14} /><span><b>Mining capacity.</b> No operator inventory is published, so the plan page is empty by design.</span></li>
                  <li className="dim"><CircleSlash2 size={14} /><span><b>Deposits and withdrawals.</b> No payment provider is connected — no charge is possible.</span></li>
                  <li className="dim"><CircleSlash2 size={14} /><span><b>Payouts.</b> Nothing is owed because nothing can be bought.</span></li>
                  <li className="dim"><CircleSlash2 size={14} /><span><b>Facilities and pool visibility.</b> Published only after independent verification.</span></li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* steps */}
      <section className="sh-band alt">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="The model"
            title="Four steps, every input visible"
            desc="The estimate model is not a black box. Each stage exposes the values it used and the assumptions it applied."
          />
          <div className="sh-steps">
            <div className="sh-step">
              <span className="sh-step-num">1</span>
              <b>Read the network</b>
              <p>
                Public APIs feed live difficulty, implied Scrypt hashrate and the LTC price —
                {diff ? ` currently ${formatCompact(diff)} difficulty` : ' currently connecting'}
                {price ? ` at ${formatUsd(price.priceUsd)}` : ''}.
              </p>
            </div>
            <div className="sh-step">
              <span className="sh-step-num">2</span>
              <b>Reserve capacity</b>
              <p>
                A plan reserves a share of hosted capacity for a fixed term. Terms, fees and limits
                are published before purchase — never after.
              </p>
            </div>
            <div className="sh-step">
              <span className="sh-step-num">3</span>
              <b>Estimate transparently</b>
              <p>
                Rewards integrate day by day with a difficulty ramp, applying the uptime and cost
                assumptions you set. Exclusions are listed beside the result.
              </p>
            </div>
            <div className="sh-step">
              <span className="sh-step-num">4</span>
              <b>Verify independently</b>
              <p>
                The console exposes data sources, model assumptions and an append-only audit trail
                you can recompute balances against.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* live inputs */}
      <section className="sh-band">
        <div className="sh-wrap">
          <div className="sh-grid c2" style={{ gap: 30, alignItems: 'start' }}>
            <div>
              <SectionHead
                eyebrow="Verify it yourself"
                title="Inputs the model reads"
                desc="Every input is public. Check them on the source before you trust any estimate built from them."
              />
              <ul className="sh-list">
                <li><DatabaseZap size={15} /><span>Network difficulty and 24h hashrate — <b>Blockchair</b> Litecoin API</span></li>
                <li><DatabaseZap size={15} /><span>LTC spot price, 24h change and market cap — <b>CoinPaprika</b>, CoinGecko fallback</span></li>
                <li><Gauge size={15} /><span>Block reward <b>{LTC_BLOCK_REWARD} LTC</b> and <b>{LTC_BLOCKS_PER_DAY}</b> blocks/day — documented protocol constants</span></li>
                <li><Wallet size={15} /><span>Uptime, power draw, electricity and maintenance — <b>your</b> inputs, never ours</span></li>
              </ul>
            </div>

            <div style={{ display: 'grid', gap: 14 }}>
              <div className="sh-panel">
                <div className="sh-panel-head">Right now</div>
                <div className="sh-panel-body">
                  <div className="sh-ledger">
                    <div className="sh-ledger-row"><span>LTC price</span><b>{price ? formatUsd(price.priceUsd) : '—'}</b></div>
                    <div className="sh-ledger-row"><span>Network difficulty</span><b>{diff ? formatCompact(diff) : '—'}</b></div>
                    <div className="sh-ledger-row"><span>Implied hashrate</span><b>{netHash ? formatHashrate(netHash) : '—'}</b></div>
                    <div className="sh-ledger-row"><span>Block reward</span><b>{LTC_BLOCK_REWARD} LTC</b></div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <StatusPill tone={chain.status === 'error' ? 'degraded' : 'operational'} label="Chain feed" />
                    <StatusPill tone={market.status === 'error' ? 'degraded' : 'operational'} label="Market feed" />
                  </div>
                </div>
                <div className="sh-panel-foot">Values are read in your browser directly from the public source.</div>
              </div>
              <RiskNotice title="Projections, not promises">
                Estimates are model output, never payout promises. Difficulty, price and pool
                performance move at any time and can reduce or eliminate projected returns.
              </RiskNotice>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
