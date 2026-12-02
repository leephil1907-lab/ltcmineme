// How it works — explainer + inline SVG allocation diagram. Diagram shows the
// designed flow with stages honestly marked: data/estimate stages run today,
// capacity/money stages are pending (never drawn as active).
import { useChainStats, useLtcMarket } from '../../engine/live';
import { formatUsd } from '../../engine/calculator';
import { MLink, RiskNotice, StatusPill } from '../../components/marketing';

function Stage({ x, w, title, sub, tone }: { x: number; w: number; title: string; sub: string; tone: 'live' | 'pending' }) {
  const stroke = tone === 'live' ? 'rgba(34,211,238,0.55)' : 'rgba(148,163,184,0.3)';
  const fill = tone === 'live' ? 'rgba(34,211,238,0.08)' : 'rgba(148,163,184,0.05)';
  const text = tone === 'live' ? '#F8FAFC' : '#94A3B8';
  return (
    <g>
      <rect x={x} y={30} width={w} height={92} rx={12} fill={fill} stroke={stroke} />
      <text x={x + w / 2} y={64} textAnchor="middle" fill={text} fontSize="14" fontWeight="700" fontFamily="Inter, sans-serif">{title}</text>
      <text x={x + w / 2} y={88} textAnchor="middle" fill="#94A3B8" fontSize="11" fontFamily="Inter, sans-serif">{sub}</text>
      <text x={x + w / 2} y={108} textAnchor="middle" fill={tone === 'live' ? '#22D3EE' : '#F59E0B'} fontSize="10" fontWeight="700" letterSpacing="1.5" fontFamily="JetBrains Mono, monospace">
        {tone === 'live' ? 'LIVE' : 'PENDING'}
      </text>
    </g>
  );
}

function Arrow({ x1, x2 }: { x1: number; x2: number }) {
  return (
    <g stroke="#334155" strokeWidth="1.5">
      <line x1={x1} y1={76} x2={x2 - 8} y2={76} />
      <path d={`M ${x2 - 12} 71 L ${x2 - 4} 76 L ${x2 - 12} 81`} fill="none" />
    </g>
  );
}

export default function HowItWorks() {
  const market = useLtcMarket();
  const chain = useChainStats();
  const price = market.data;
  const diff = chain.data?.difficulty;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">How it works</span>
          <h1>From live network data to transparent mining estimates</h1>
          <p>
            SilverHash allocates hosted Litecoin mining capacity to customer contracts. Today
            the data, account and estimate layers run live; capacity, payments and payouts
            activate only when verified providers connect.
          </p>
          <div className="hero-cta-row">
            <a className="btn primary" href="#/signup">Create account</a>
            <MLink to="/mining-plans" className="btn secondary">View mining plans</MLink>
          </div>
          <p className="hero-risk" style={{ marginTop: 18 }}>
            Mining rewards are variable and are not guaranteed.
          </p>
        </div>
      </section>

      {/* ---------- Allocation diagram ---------- */}
      <section className="mkt-section">
        <div className="container">
          <div className="mkt-section-head">
            <h2 className="section-title">How a contract maps to hashrate</h2>
            <p className="section-desc">
              A plan reserves a share of hosted capacity for a fixed term. Every stage below is
              marked with its real status — nothing is drawn as active that isn&apos;t.
            </p>
          </div>
          <div className="flow-wrap">
            <svg viewBox="0 0 960 170" width="100%" height="170" role="img" aria-label="Contract to hashrate allocation flow">
              <Stage x={0} w={170} title="You choose a plan" sub="capacity share · term" tone="pending" />
              <Arrow x1={170} x2={210} />
              <Stage x={210} w={170} title="Allocation reserved" sub="recorded in ledger" tone="pending" />
              <Arrow x1={380} x2={420} />
              <Stage x={420} w={170} title="Hosted capacity mines" sub="facility · pool" tone="pending" />
              <Arrow x1={590} x2={630} />
              <Stage x={630} w={170} title="Rewards accrue" sub="actual pool rewards" tone="pending" />
              <Arrow x1={800} x2={840} />
              <Stage x={840} w={120} title="Dashboard" sub="live reporting" tone="pending" />
              {/* live rail underneath */}
              <g>
                <line x1={0} y1={150} x2={960} y2={150} stroke="rgba(34,211,238,0.35)" strokeWidth="1.5" strokeDasharray="5 5" />
                <text x={8} y={142} fill="#22D3EE" fontSize="10" fontWeight="700" letterSpacing="1.5" fontFamily="JetBrains Mono, monospace">
                  LIVE TODAY:
                </text>
                <text x={150} y={142} fill="#94A3B8" fontSize="11" fontFamily="Inter, sans-serif">
                  account &amp; sessions · estimate models fed by live difficulty/price feeds · immutable double-entry ledger · append-only audit trail
                </text>
              </g>
            </svg>
            <div className="flow-note">
              Diagram shows the designed flow. Stages marked PENDING activate only when verified
              capacity and payment providers connect.
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Steps ---------- */}
      <section className="mkt-section">
        <div className="container">
          <div className="mkt-section-head">
            <h2 className="section-title">The model, step by step</h2>
          </div>
          <div className="step-grid">
            <div className="step-card">
              <span className="step-num">1</span>
              <b>Read the network</b>
              <p>
                Public chain and market APIs feed difficulty, implied Scrypt hashrate and the LTC
                price right now —
                {diff ? ` currently ≈ ${diff.toLocaleString('en-US')} difficulty` : ' connecting…'}
                {price ? <> at {formatUsd(price.priceUsd)}</> : null}.
              </p>
            </div>
            <div className="step-card">
              <span className="step-num">2</span>
              <b>Reserve capacity</b>
              <p>
                A mining plan reserves a defined share of hosted capacity for a fixed contract
                term. Terms, fees and limits are published before purchase.
              </p>
            </div>
            <div className="step-card">
              <span className="step-num">3</span>
              <b>Estimate transparently</b>
              <p>
                Estimated earnings integrate day-by-day with a difficulty ramp and apply the
                uptime, power and cost assumptions you set. Every input is visible and every
                assumption disclosed.
              </p>
            </div>
            <div className="step-card">
              <span className="step-num">4</span>
              <b>Report what actually happens</b>
              <p>
                When capacity is live, the dashboard reports actual pool rewards, accepted shares
                and maintenance impact — real accruals in the ledger, not projections.
              </p>
            </div>
            <div className="step-card">
              <span className="step-num">5</span>
              <b>Verify independently</b>
              <p>
                The transparency center exposes the platform&apos;s real state: data sources, model
                assumptions, and an append-only audit trail you can recompute against.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Live values panel ---------- */}
      <section className="mkt-section tight">
        <div className="container two-col">
          <div>
            <div className="mkt-section-head" style={{ marginBottom: 16 }}>
              <h2 className="section-title">Inputs you can verify right now</h2>
              <p className="section-desc">
                The estimate model consumes exactly these public values — you can check them on
                Blockchair and CoinPaprika yourself.
              </p>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--muted)', fontSize: 13.5, lineHeight: 1.9 }}>
              <li>Network difficulty &amp; implied hashrate — Blockchair Litecoin API</li>
              <li>LTC spot price &amp; market cap — CoinPaprika (CoinGecko fallback, labeled)</li>
              <li>Block reward 6.25 LTC, 576 blocks/day — documented assumptions, flagged as assumptions</li>
              <li>Scenario weights (base 50 / bull 30 / bear 20) — disclosed, adjustable in the model</li>
            </ul>
          </div>
          <div className="stack">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <StatusPill tone="operational" label="Chain feed" />
              <StatusPill tone="operational" label="Market feed" />
            </div>
            <RiskNotice>
              Estimates are model projections, never payout promises. Network difficulty,
              Litecoin price and pool performance move at any time and can reduce or eliminate
              projected returns.
            </RiskNotice>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <MLink to="/mining-plans" className="btn secondary">View mining plans</MLink>
              <a className="btn primary" href="#/signup">Create account</a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
