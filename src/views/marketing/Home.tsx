// Public home (v3). Every figure is a live public feed value with its source;
// anything that does not exist yet is labelled as pending, never simulated.
import type { ReactNode } from 'react';
import {
  Activity, ArrowRight, Blocks, Cpu, DatabaseZap, Gauge, LineChart, Radio, ShieldCheck, Wallet,
} from 'lucide-react';
import { useChainStats, useLtcMarket } from '../../engine/live';
import { formatUsd, formatUsdCompact, formatCompact, formatSignedPct, formatInt } from '../../engine/calculator';
import { formatHashrate, networkHashrateFromDifficulty } from '../../engine/economy';
import {
  Fact, Feature, MLink, RiskNotice, SectionHead, StatTile, StatusPill, usePageMeta,
} from '../../components/marketing';
import { FlowRail } from '../../components/diagrams';
import { InstrumentPanel, Readout, Ticker } from '../../components/telemetry';
import MiningIllustration from '../../components/MiningIllustration';

const STATUS_ROWS: { component: string; status: ReactNode }[] = [
  { component: 'Live Litecoin market and network data', status: <StatusPill tone="operational" /> },
  { component: 'Account access and password recovery', status: <StatusPill tone="operational" /> },
  { component: 'Account balance history', status: <StatusPill tone="operational" /> },
  { component: 'Reward estimates', status: <StatusPill tone="operational" /> },
  { component: 'Mining plans and available capacity', status: <StatusPill tone="pending" label="Pending — none published" /> },
  { component: 'Payments and withdrawals', status: <StatusPill tone="pending" label="Pending — no provider" /> },
  { component: 'Mining equipment and facility updates', status: <StatusPill tone="not-connected" /> },
];

export default function Home() {
  usePageMeta(
    'Litecoin mining, made clear.',
    'Explore Litecoin mining, compare plans, understand estimated rewards and follow live network data with SilverHash.',
  );

  const market = useLtcMarket();
  const chain = useChainStats();

  const price = market.data;
  const diff = chain.data?.difficulty;
  const netHash = chain.data?.networkHashrateHs ?? (diff && diff > 0 ? networkHashrateFromDifficulty(diff) : null);
  const change = price ? price.changePct24h : 0;

  return (
    <>
      {/* ---------------- HERO ---------------- */}
      <section className="sh-hero">
        <div className="sh-wrap">
          <div className="sh-hero-grid">
            <div>
              <span className="sh-eyebrow">A clearer way to explore Litecoin mining</span>
              <h1 className="sh-h1">
                Your path into <em>Litecoin mining</em>
              </h1>
              <p className="sh-lede">
                Understand how hosted mining works, compare the numbers before you commit, and keep your account activity in one place. SilverHash brings the Litecoin network, clear estimates and account tools together.
              </p>
              <div className="sh-hero-cta">
                <a className="btn primary" href="#/signup">Create an account <ArrowRight size={15} /></a>
                <MLink to="/calculator" className="btn secondary">Estimate potential rewards</MLink>
              </div>
              <p className="sh-hero-note">
                Estimates only. Mining rewards are variable and not guaranteed — nothing here is a
                payout promise, quote, or financial advice.
              </p>
            </div>

            <MiningIllustration price={price ? formatUsd(price.priceUsd) : 'Loading'} change={price ? formatSignedPct(change) : 'Live market'} hashrate={netHash ? formatHashrate(netHash) : 'Updating'} />
          </div>
        </div>
      </section>

      {/* ---------------- INSTRUMENT STRIP ---------------- */}
      <section className="sh-band" style={{ paddingTop: 0, paddingBottom: 0 }}>
        <div className="sh-wrap">
          <Ticker
            caption={`Live public feeds · ${price?.source ?? 'connecting'} / ${chain.data?.source ?? 'connecting'}`}
            items={[
              { label: 'Litecoin price', value: price ? formatUsd(price.priceUsd) : '—', tone: 'cyan' },
              { label: 'Last 24 hours', value: price ? formatSignedPct(change) : '—', tone: change >= 0 ? 'up' : 'down' },
              { label: 'Mining difficulty', value: diff ? formatCompact(diff) : '—', title: diff ? diff.toLocaleString('en-US') : undefined },
              { label: 'Total mining power', value: netHash ? formatHashrate(netHash) : '—' },
              { label: 'Latest block', value: chain.data ? `#${formatInt(chain.data.blockHeight)}` : '—' },
              { label: 'Waiting transfers', value: chain.data ? formatInt(chain.data.mempoolTx) : '—' },
              { label: 'Difficulty change', value: chain.data?.nextRetargetEstimate ?? '—', tone: 'dim' },
            ]}
          />
        </div>
      </section>

      {/* ---------------- TRUST STRIP ---------------- */}
      <section className="sh-band tight">
        <div className="sh-wrap">
          <div className="sh-grid c3">
            <div className="sh-card">
              <Feature icon={<DatabaseZap size={18} />} title="Live Litecoin information">
                See current Litecoin market and network information with its source clearly identified.
              </Feature>
            </div>
            <div className="sh-card">
              <Feature icon={<ShieldCheck size={18} />} title="Clear account history" tone="lime">
                Your account history is recorded consistently so you can review changes over time.
              </Feature>
            </div>
            <div className="sh-card">
              <Feature icon={<Wallet size={18} />} title="Plans shown honestly" tone="dim">
                Mining plans will appear when availability has been confirmed. We do not display invented offers.
              </Feature>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- LIVE BAND ---------------- */}
      <section className="sh-band alt">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Network telemetry"
            title="Litecoin, right now"
            desc="Polled every few minutes and cached when an upstream is unreachable. This is the same telemetry the estimate model consumes."
            action={<MLink to="/transparency" className="btn secondary">Where the data comes from</MLink>}
          />
          <div className="sh-grid c4">
            <StatTile
              label="LTC price"
              value={price ? formatUsd(price.priceUsd) : '—'}
              hint={price ? `24h ${formatSignedPct(change)}` : market.status === 'error' ? 'feed error' : 'connecting…'}
              icon={<LineChart size={15} />}
              accent="cyan"
            />
            <StatTile
              label="Market cap"
              value={price?.marketCapUsd ? formatUsdCompact(price.marketCapUsd) : '—'}
              hint={price ? price.source : 'CoinPaprika'}
              title={price?.marketCapUsd ? formatUsd(price.marketCapUsd) : undefined}
            />
            <StatTile
              label="Difficulty"
              value={diff ? formatCompact(diff) : '—'}
              hint={netHash ? `≈ ${formatHashrate(netHash)} Scrypt` : 'Blockchair'}
              title={diff ? diff.toLocaleString('en-US') : undefined}
              accent="cyan"
            />
            <StatTile
              label="Latest block"
              value={chain.data ? `#${formatInt(chain.data.blockHeight)}` : '—'}
              hint={chain.data?.bestBlockHash ? `${chain.data.bestBlockHash.slice(0, 10)}…${chain.data.bestBlockHash.slice(-6)}` : 'Blockchair'}
            />
          </div>
          <div style={{ marginTop: 18 }}>
            <InstrumentPanel
              title="The network right now"
              status={
                <StatusPill
                  tone={chain.status === 'live' ? 'operational' : 'pending'}
                  label={chain.status === 'live' ? 'polling' : chain.status === 'error' ? 'feed error' : 'connecting'}
                />
              }
              footer={
                chain.data?.updatedAt
                  ? `Updated ${new Date(chain.data.updatedAt).toISOString().slice(11, 19)} UTC · from ${chain.data.source}`
                  : 'Waiting for the first reading'
              }
            >
              <div className="sh-readouts">
                <Readout
                  label="Transfers waiting"
                  value={chain.data ? formatInt(chain.data.mempoolTx) : '—'}
                  hint={chain.data ? `${formatInt(chain.data.mempoolBytes)} bytes in the queue` : 'waiting for data'}
                />
                <Readout
                  label="Typical fee (24h)"
                  value={chain.data?.medianFeeUsd24h != null ? `$${chain.data.medianFeeUsd24h.toFixed(4)}` : '—'}
                  hint="per transfer"
                />
                <Readout
                  label="Public nodes"
                  value={chain.data?.nodes != null ? formatInt(chain.data.nodes) : '—'}
                  hint="best estimate"
                />
                <Readout
                  label="Next difficulty"
                  value={chain.data?.nextDifficultyEstimate ? formatCompact(chain.data.nextDifficultyEstimate) : '—'}
                  tone="cyan"
                  hint="expected adjustment"
                />
              </div>
            </InstrumentPanel>
          </div>

          {(market.status === 'error' || chain.status === 'error') && (
            <div style={{ marginTop: 16 }}>
              <RiskNotice title="Feed degraded">
                A public data source did not respond. Affected figures show their error state rather
                than a stale or invented value.
              </RiskNotice>
            </div>
          )}
        </div>
      </section>

      {/* ---------------- FLOW DIAGRAM ---------------- */}
      <section className="sh-band">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="The lifecycle"
            title="From contract to dashboard"
            desc="Five stages take a plan to a reporting console. Two run today; three wait on verified capacity and a payment provider."
            action={<MLink to="/how-it-works" className="btn secondary">Full explanation</MLink>}
          />
          <FlowRail
            label="Contract to hashrate lifecycle"
            stages={[
              { icon: <LineChart size={16} />, title: 'Read the network', sub: 'Difficulty and price from public APIs', tone: 'live' },
              { icon: <Cpu size={16} />, title: 'Reserve capacity', sub: 'A plan reserves a share for a fixed term', tone: 'pending' },
              { icon: <Activity size={16} />, title: 'Estimate transparently', sub: 'Day-by-day model with visible assumptions', tone: 'live' },
              { icon: <Blocks size={16} />, title: 'Rewards accrue', sub: 'Actual pool rewards posted to the ledger', tone: 'pending' },
              { icon: <ShieldCheck size={16} />, title: 'Verify independently', sub: 'Recompute balances from the audit trail', tone: 'live' },
            ]}
            caption="Stages marked pending activate only when verified capacity and payment providers connect. Nothing is drawn as live that is not."
          />
        </div>
      </section>

      {/* ---------------- STATUS ---------------- */}
      <section className="sh-band alt">
        <div className="sh-wrap">
          <div className="sh-grid c2" style={{ gap: 24, alignItems: 'start' }}>
            <div>
              <SectionHead
                eyebrow="Honest status"
                title="What you can use today"
                desc="A clear view of what is available now and what is still being prepared."
              />
              <div className="sh-table-wrap">
                <table className="sh-table">
                  <thead>
                    <tr><th>Service</th><th>Availability</th></tr>
                  </thead>
                  <tbody>
                    {STATUS_ROWS.map(r => (
                      <tr key={r.component}>
                        <td data-label="Component">{r.component}</td>
                        <td data-label="Status">{r.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ display: 'grid', gap: 14 }}>
              <div className="sh-panel">
                <div className="sh-panel-head">Estimate model · base scenario</div>
                <div className="sh-panel-body">
                  <p className="sh-small">
                    Every earnings figure is an <b style={{ color: 'var(--sh-silver-100)' }}>estimate</b>,
                    integrated day by day with a difficulty ramp from the live network. The model
                    publishes its inputs, assumptions and exclusions.
                  </p>
                  <div className="sh-facts">
                    <Fact label="Block reward" value="6.25 LTC" />
                    <Fact label="Blocks/day" value="576" />
                    <Fact label="Difficulty" value="live" />
                    <Fact label="Uptime" value="user-set" />
                  </div>
                </div>
                <div className="sh-panel-foot">
                  Fees, pool variance, halving events and price drift are excluded and disclosed.
                </div>
              </div>
              <RiskNotice title="Estimates, not payouts">
                Reward estimates depend on network difficulty, Litecoin price and uptime — all of
                which move. Actual rewards can be lower than any scenario shown.
              </RiskNotice>
              <MLink to="/calculator" className="btn secondary block">Run your own numbers <ArrowRight size={14} /></MLink>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- CTA ---------------- */}
      <section className="sh-band tight">
        <div className="sh-wrap">
          <div className="sh-cta">
            <span className="sh-eyebrow" style={{ marginBottom: 0 }}>Start here</span>
            <h2 className="sh-h2">Start with the facts. Choose when you are ready.</h2>
            <p>
              Create an account to get a private console with live telemetry, the ledger and the
              estimate tools. When verified capacity is published it appears there first — never
              before.
            </p>
            <div className="sh-hero-cta" style={{ marginTop: 4, justifyContent: 'center' }}>
              <a className="btn primary" href="#/signup">Create account</a>
              <a className="btn secondary" href="#/login">Log in</a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
