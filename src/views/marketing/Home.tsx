// Marketing Home (Phase 1). Every number shown is pulled from the real live
// feed; everything that does not exist yet renders as an honest pending state.
// No invented hashrate, balances, earnings, or uptime — ever.
import { useChainStats, useLtcMarket } from '../../engine/live';
import { formatUsd } from '../../engine/calculator';
import { formatHashrate, networkHashrateFromDifficulty } from '../../engine/economy';
import { MLink, MetricCard, RiskNotice, StatusPill } from '../../components/marketing';

function LoadingCards({ labels }: { labels: string[] }) {
  return (
    <>
      {labels.map(l => (
        <div className="metric-card" key={l}>
          <span className="metric-label">{l}</span>
          <span className="metric-value" style={{ color: 'var(--faint)' }}>—</span>
          <span className="metric-hint">Connecting to feed…</span>
        </div>
      ))}
    </>
  );
}

export default function Home() {
  const market = useLtcMarket();
  const chain = useChainStats();
  const price = market.data;
  const diff = chain.data?.difficulty;
  // Prefer the feed's own network-hashed figure; fall back to the documented
  // difficulty→hashrate relation (D * 2^32 / 150s) when it's absent.
  const netHash =
    chain.data?.networkHashrateHs ??
    (diff && diff > 0 ? networkHashrateFromDifficulty(diff) : null);

  return (
    <>
      {/* ============ HERO ============ */}
      <section className="mkt-section tight">
        <div className="container">
          <div className="hero-mkt">
            <div>
              <span className="eyebrow">Hosted Litecoin mining · Real data only</span>
              <h1>Hosted Litecoin mining, <em>proven with real data</em></h1>
              <p className="hero-sub">
                SilverHash shows the same live network telemetry and estimate models our
                platform runs on — public chain statistics, market pricing and a day-by-day
                earnings model you can inspect. Mining capacity, payments and payouts
                activate only when verified providers connect. No simulated numbers, ever.
              </p>
              <div className="hero-cta-row">
                <a className="btn primary" href="#/signup">Create account</a>
                <MLink to="/mining-plans" className="btn secondary">Explore mining plans</MLink>
              </div>
              <p className="hero-risk">
                Mining rewards are variable and are not guaranteed. Nothing on this site is a
                payout promise, quote or financial advice.
              </p>
            </div>

            {/* Labeled preview panel: live values where real, honest states elsewhere */}
            <div className="hero-panel">
              <div className="hero-panel-head">
                <span className="dot live" style={{ width: 7, height: 7 }} aria-hidden="true" />
                Platform preview · live network data
              </div>
              <div className="hero-panel-body">
                <div className="hero-panel-row">
                  <span className="k">LTC price (CoinPaprika)</span>
                  {price ? <span className="v cyan">{formatUsd(price.priceUsd)}</span>
                    : <span className="v pending">{market.status === 'error' ? 'feed error — see status' : '—'}</span>}
                </div>
                <div className="hero-panel-row">
                  <span className="k">Network difficulty (Blockchair)</span>
                  {diff ? <span className="v cyan">{diff.toLocaleString('en-US')}</span>
                    : <span className="v pending">{chain.status === 'error' ? 'feed error — see status' : '—'}</span>}
                </div>
                <div className="hero-panel-row">
                  <span className="k">Implied network hashrate</span>
                  {netHash ? <span className="v cyan">{formatHashrate(netHash)}</span>
                    : <span className="v pending">from difficulty</span>}
                </div>
                <div className="hero-panel-row">
                  <span className="k">Your hashrate allocation</span>
                  <span className="v pending">Pending — capacity not connected</span>
                </div>
                <div className="hero-panel-row">
                  <span className="k">Today&apos;s earnings</span>
                  <span className="v pending">Pending — no active contracts</span>
                </div>
                <div className="hero-panel-row">
                  <span className="k">Next payout</span>
                  <span className="v pending">Pending — payouts not enabled</span>
                </div>
              </div>
              <div className="hero-panel-foot">
                Preview reflects this page&apos;s real feeds and a real (empty) account state —
                no demo metrics are injected.
              </div>
            </div>
          </div>

          {/* Trust strip — only substantiated statements */}
          <div className="trust-strip">
            <div className="trust-item">
              <StatusPill tone="operational" label="Real data" />
              <div>
                <b>Public chain &amp; market telemetry</b>
                <p>Difficulty, hashrate and price come straight from public APIs on this page — inspect them yourself.</p>
              </div>
            </div>
            <div className="trust-item">
              <StatusPill tone="operational" label="Immutable ledger" />
              <div>
                <b>Double-entry by design</b>
                <p>Financial history is append-only in Postgres: balances are recomputable, never edited.</p>
              </div>
            </div>
            <div className="trust-item">
              <StatusPill tone="not-connected" label="Capacity pending" />
              <div>
                <b>Verified before published</b>
                <p>No facility, uptime or audit claims go live until an operator can substantiate them.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ LIVE NETWORK NOW ============ */}
      <section className="mkt-section">
        <div className="container">
          <div className="mkt-section-head">
            <h2 className="section-title">Litecoin network, right now</h2>
            <p className="section-desc">
              Pulled from public sources every few minutes and cached when upstream is unreachable.
              This is the same telemetry the platform&apos;s estimate models consume.
            </p>
          </div>
          <div className="grid-4">
            {market.status === 'connecting' && chain.status === 'connecting' && (
              <LoadingCards labels={['LTC price (USD)', '24 h change', 'Network difficulty', 'Latest block']} />
            )}
            {price && (
              <>
                <MetricCard
                  label="LTC price"
                  value={formatUsd(price.priceUsd)}
                  hint={price.source}
                  cyan
                />
                <MetricCard
                  label="24 h change"
                  value={`${price.changePct24h >= 0 ? '+' : ''}${price.changePct24h.toFixed(2)}%`}
                  hint={price.marketCapUsd != null ? `market cap ${formatUsd(price.marketCapUsd)}` : 'CoinPaprika'}
                />
              </>
            )}
            {chain.data && (
              <>
                <MetricCard
                  label="Difficulty"
                  value={chain.data.difficulty.toLocaleString('en-US')}
                  hint={netHash ? `≈ ${formatHashrate(chain.data.networkHashrateHs ?? networkHashrateFromDifficulty(chain.data.difficulty))} Scrypt` : 'Blockchair'}
                  cyan
                />
                <MetricCard
                  label="Latest block"
                  value={`#${chain.data.blockHeight.toLocaleString('en-US')}`}
                  hint={chain.data.bestBlockHash ? `${chain.data.bestBlockHash.slice(0, 10)}…${chain.data.bestBlockHash.slice(-6)}` : 'Blockchair'}
                />
              </>
            )}
          </div>
          {(market.status === 'error' || chain.status === 'error') && (
            <div style={{ marginTop: 16 }}>
              <RiskNotice title="Feed degraded">
                A public data source failed to respond. Affected figures show their error state
                instead of stale values — the platform never fabricates a fallback number.
              </RiskNotice>
            </div>
          )}
          <div style={{ marginTop: 22, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <MLink to="/how-it-works" className="btn secondary">How it works</MLink>
            <MLink to="/pricing" className="btn secondary">See pricing structure</MLink>
          </div>
        </div>
      </section>

      {/* ============ WHAT YOU CAN TRUST TODAY ============ */}
      <section className="mkt-section">
        <div className="container two-col">
          <div>
            <div className="mkt-section-head" style={{ marginBottom: 18 }}>
              <h2 className="section-title">What runs today — and what doesn&apos;t</h2>
              <p className="section-desc">
                Honest status beats marketing. Here is the platform exactly as it stands.
              </p>
            </div>
            <div className="table-scroll">
              <table className="table-mkt">
                <thead>
                  <tr><th>Component</th><th>Status</th></tr>
                </thead>
                <tbody>
                  <tr><td>Live network feeds (Blockchair, CoinPaprika)</td><td><StatusPill tone="operational" /></td></tr>
                  <tr><td>Accounts, sessions &amp; password reset</td><td><StatusPill tone="operational" /></td></tr>
                  <tr><td>Double-entry ledger &amp; RLS policies</td><td><StatusPill tone="operational" /></td></tr>
                  <tr><td>Estimate models (day-by-day difficulty ramp)</td><td><StatusPill tone="operational" /></td></tr>
                  <tr><td>Mining capacity (marketplace offers)</td><td><StatusPill tone="pending" label="Pending — no plans published" /></td></tr>
                  <tr><td>Deposits, withdrawals, payouts</td><td><StatusPill tone="pending" label="Pending — provider not connected" /></td></tr>
                  <tr><td>Facilities, hardware &amp; pool visibility</td><td><StatusPill tone="not-connected" /></td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="stack">
            <div className="hero-panel" style={{ boxShadow: 'none' }}>
              <div className="hero-panel-head">Estimate model · base scenario</div>
              <div className="hero-panel-body" style={{ gap: 12 }}>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.65, color: 'var(--soft)' }}>
                  Every earnings figure on SilverHash is an <b>estimate</b> computed day-by-day
                  with a difficulty ramp from the live network — never a guaranteed payout.
                  The model shows its inputs, its assumptions and its exclusions.
                </p>
                <div className="chip-row" style={{ margin: 0 }}>
                  <span className="chip">Block reward <b>6.25 LTC</b></span>
                  <span className="chip">Blocks/day <b>576</b></span>
                  <span className="chip">Uptime applied <b>user-set</b></span>
                  <span className="chip live">Difficulty <b>live</b></span>
                </div>
              </div>
              <div className="hero-panel-foot">
                Fees, pool variance, halving events and price drift are excluded and disclosed.
              </div>
            </div>
            <RiskNotice>
              Estimated earnings depend on network difficulty, Litecoin price and uptime —
              all of which move. Actual rewards can be lower than every scenario shown.
            </RiskNotice>
          </div>
        </div>
      </section>

      {/* ============ CTA ============ */}
      <section className="mkt-section tight">
        <div className="container">
          <div className="cta-band">
            <h2>Start with a real account</h2>
            <p>
              Create an account to get a private console with live telemetry, ledger and
              estimate tools. When verified capacity is published, it will appear there —
              not before.
            </p>
            <div className="hero-cta-row" style={{ marginTop: 4 }}>
              <a className="btn primary" href="#/signup">Create account</a>
              <a className="btn secondary" href="#/login">Log in</a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
