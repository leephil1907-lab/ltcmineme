// Public home (v3). Every figure is a live public feed value with its source;
// anything that does not exist yet is labelled as pending, never simulated.
import type { ReactNode } from 'react';
import {
  Activity, ArrowRight, Blocks, Cpu, DatabaseZap, Gauge, LineChart, Radio, ShieldCheck, Wallet,
} from 'lucide-react';
import { useChainStats, useLtcMarket, usePriceHistory } from '../../engine/live';
import { formatUsd, formatUsdCompact, formatCompact, formatSignedPct, formatInt } from '../../engine/calculator';
import { formatHashrate, networkHashrateFromDifficulty } from '../../engine/economy';
import {
  Fact, Feature, MLink, RiskNotice, SectionHead, StatTile, StatusPill, usePageMeta,
} from '../../components/marketing';
import { FlowRail, Sparkline } from '../../components/diagrams';

const STATUS_ROWS: { component: string; status: ReactNode }[] = [
  { component: 'Live network feeds (Blockchair, CoinPaprika)', status: <StatusPill tone="operational" /> },
  { component: 'Accounts, sessions & password reset', status: <StatusPill tone="operational" /> },
  { component: 'Append-only double-entry ledger', status: <StatusPill tone="operational" /> },
  { component: 'Estimate model (day-by-day difficulty ramp)', status: <StatusPill tone="operational" /> },
  { component: 'Mining capacity (operator inventory)', status: <StatusPill tone="pending" label="Pending — none published" /> },
  { component: 'Deposits, withdrawals & payouts', status: <StatusPill tone="pending" label="Pending — no provider" /> },
  { component: 'Facilities, hardware & pool visibility', status: <StatusPill tone="not-connected" /> },
];

export default function Home() {
  usePageMeta(
    'Hosted Litecoin mining, proven with real data',
    'SilverHash runs hosted Litecoin mining on public chain telemetry, a transparent estimate model and an append-only ledger. Capacity and payouts activate only when verified providers connect.',
  );

  const market = useLtcMarket();
  const chain = useChainStats();
  const history = usePriceHistory(7);

  const price = market.data;
  const diff = chain.data?.difficulty;
  const netHash = chain.data?.networkHashrateHs ?? (diff && diff > 0 ? networkHashrateFromDifficulty(diff) : null);
  const series = history.data?.map(p => p.usd) ?? [];
  const change = price ? price.changePct24h : 0;

  return (
    <>
      {/* ---------------- HERO ---------------- */}
      <section className="sh-hero">
        <div className="sh-wrap">
          <div className="sh-hero-grid">
            <div>
              <span className="sh-eyebrow">Hosted Litecoin mining</span>
              <h1 className="sh-h1">
                Mining you can <em>audit</em>, not just believe
              </h1>
              <p className="sh-lede">
                SilverHash publishes the live network telemetry and the day-by-day estimate model
                the platform actually runs on. Public chain and market feeds, a transparent model
                and an append-only ledger — with capacity and payouts that switch on only when a
                verified provider connects.
              </p>
              <div className="sh-hero-cta">
                <a className="btn primary" href="#/signup">Create an account <ArrowRight size={15} /></a>
                <MLink to="/calculator" className="btn secondary">Open the calculator</MLink>
              </div>
              <p className="sh-hero-note">
                Estimates only. Mining rewards are variable and not guaranteed — nothing here is a
                payout promise, quote, or financial advice.
              </p>
            </div>

            <div className="sh-live">
              <div className="sh-live-head">
                <span className="dot live" style={{ width: 7, height: 7 }} aria-hidden="true" />
                Litecoin · live network
                <span className="spacer" />
                <span style={{ textTransform: 'none', letterSpacing: 0, color: 'var(--sh-silver-500)' }}>
                  {price ? price.source : 'connecting…'}
                </span>
              </div>
              <div className="sh-live-body">
                <div>
                  <div className="sh-live-price">
                    <b>{price ? formatUsd(price.priceUsd) : '—'}</b>
                    {price && (
                      <span className={`sh-delta ${change > 0.05 ? 'up' : change < -0.05 ? 'down' : 'flat'}`}>
                        {formatSignedPct(change)}
                      </span>
                    )}
                  </div>
                  <p className="sh-live-sub">
                    {price?.marketCapUsd
                      ? `${formatUsdCompact(price.marketCapUsd)} market cap · 24h`
                      : 'market price · 24h change'}
                  </p>
                </div>

                {series.length > 1 ? (
                  <Sparkline points={history.data ?? []} height={92} label="Litecoin price, last 7 days" />
                ) : (
                  <div className="sh-spark" style={{ height: 92, display: 'grid', placeItems: 'center' }}>
                    <span className="sh-small">{history.status === 'error' ? 'Price history unavailable' : 'Loading 7-day history…'}</span>
                  </div>
                )}

                <div className="sh-live-rows">
                  <div className="sh-live-row">
                    <span className="k"><Gauge size={13} />Network difficulty</span>
                    <span className="v cyan" title={diff ? diff.toLocaleString('en-US') : undefined}>
                      {diff ? formatCompact(diff) : chain.status === 'error' ? 'feed error' : '—'}
                    </span>
                  </div>
                  <div className="sh-live-row">
                    <span className="k"><Radio size={13} />Implied network hashrate</span>
                    <span className="v cyan">{netHash ? formatHashrate(netHash) : '—'}</span>
                  </div>
                  <div className="sh-live-row">
                    <span className="k"><Blocks size={13} />Latest block</span>
                    <span className="v">{chain.data ? `#${formatInt(chain.data.blockHeight)}` : '—'}</span>
                  </div>
                  <div className="sh-live-row">
                    <span className="k"><Cpu size={13} />Your allocation</span>
                    <span className="v dim">Not connected</span>
                  </div>
                </div>
              </div>
              <div className="sh-live-foot">
                Live values above are fetched by your browser from public APIs. The pending row is a
                real account state, not a demo placeholder.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- TRUST STRIP ---------------- */}
      <section className="sh-band tight">
        <div className="sh-wrap">
          <div className="sh-grid c3">
            <div className="sh-card">
              <Feature icon={<DatabaseZap size={18} />} title="Real data, attributed">
                Difficulty, hashrate and price come straight from Blockchair, CoinPaprika and
                CoinGecko — stamped with their source and fetch time. A failed feed shows an error,
                never a substituted number.
              </Feature>
            </div>
            <div className="sh-card">
              <Feature icon={<ShieldCheck size={18} />} title="Append-only ledger" tone="lime">
                Balances are posted as balanced double-entry transactions in Postgres. History is
                immutable and recomputable; nothing is edited after the fact.
              </Feature>
            </div>
            <div className="sh-card">
              <Feature icon={<Wallet size={18} />} title="No capacity until verified" tone="dim">
                Plans appear only from operator-published inventory. If there is none, the page says
                so and stays empty — the marketplace is never padded to look busy.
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
                title="What runs today — and what doesn't"
                desc="Published state of every component, updated as gates clear."
              />
              <div className="sh-table-wrap">
                <table className="sh-table">
                  <thead>
                    <tr><th>Component</th><th>Status</th></tr>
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
            <h2 className="sh-h2">An account now, capacity when it is real</h2>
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
