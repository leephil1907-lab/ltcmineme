import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity, ArrowRight, Blocks, BrainCircuit, CheckCircle2, CreditCard,
  Database, ExternalLink, Globe2, LineChart, Lock, Radio, Server, ShieldCheck, Wallet,
} from 'lucide-react';
import { LiveTag } from '../components/LiveTag';
import { NetworkViz } from '../components/NetworkViz';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { Badge, Button, SkeletonBlock } from '../components/ui';
import { formatHashrate, formatNumber, networkHashrateFromDifficulty } from '../engine';
import { useChainStats, useLtcMarket } from '../engine/live';
import { DISCLOSURES } from '../engine/policy';

const NAV_LINKS = [
  { href: '#platform', label: 'Platform' },
  { href: '#sources', label: 'Data sources' },
  { href: '#how', label: 'How it works' },
  { href: '#faq', label: 'FAQ' },
];

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: 'Is the data on this platform live?',
    a: (<>
      Yes. Chain figures (block height, difficulty, hashrate, mempool) are fetched from Blockchair and market
      figures (price, volume, market cap) from CoinPaprika with a CoinGecko fallback. Every number is shown with
      its source and fetch time. If a feed fails, the platform shows an error state — it never substitutes invented
      numbers. {DISCLOSURES.dataSources}
    </>),
  },
  {
    q: 'Are mining projections payouts?',
    a: <>{DISCLOSURES.estimates}</>,
  },
  {
    q: 'How is the Contract Health Score computed?',
    a: (<>
      The score is a transparent weighted formula — uptime 30%, hashrate consistency 25%, share acceptance 20%,
      payout consistency 15%, contract age 10% — computed from measured operational events. The full methodology is
      published in the console and no badge is ever arbitrary or cosmetic.
    </>),
  },
  {
    q: 'What does it cost?',
    a: (<>
      Maintenance fees and loyalty discounts follow a published schedule (Foundation 0% up to Institution −8% on
      qualifying renewals). Plan pricing is operator-configured against real mining capacity and is only published
      once inventory is live — the platform never lists invented plans.
    </>),
  },
  {
    q: 'What about facilities?',
    a: <>{DISCLOSURES.facilities}</>,
  },
  {
    q: 'How are funds protected?',
    a: (<>
      Every movement of value is recorded in an immutable double-entry ledger with tamper-evident triggers — the
      ledger is applied to the production database and verified: balanced postings only, idempotent retries,
      impossible to mutate after posting, and anonymous keys cannot write. When withdrawals go live they will be
      subject to a published security delay and address whitelisting. No funds actions exist today.
    </>),
  },
];

export default function Landing({ onLaunch }: { onLaunch: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  const market = useLtcMarket();
  const chain = useChainStats();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const m = market.data;
  const c = chain.data;
  const changeUp = (m?.changePct24h ?? 0) >= 0;

  const tickerItems: { k: string; v: string; cls?: string }[] = m || c
    ? [
        ...(m ? [{ k: 'LTC/USD', v: `$${m.priceUsd.toFixed(2)}`, cls: changeUp ? 'up' : 'down' }, { k: '24H', v: `${changeUp ? '+' : ''}${m.changePct24h.toFixed(2)}%`, cls: changeUp ? 'up' : 'down' }] : []),
        ...(c ? [
          { k: 'BLOCK', v: formatNumber(c.blockHeight, 0) },
          { k: 'DIFFICULTY', v: formatNumber(c.difficulty, 0) },
          { k: 'HASHRATE', v: c.networkHashrateHs != null ? formatHashrate(c.networkHashrateHs) : '—' },
          { k: 'MEMPOOL', v: `${formatNumber(c.mempoolTx, 0)} tx` },
          { k: 'BLOCKS/24H', v: formatNumber(c.blocks24h, 0) },
          { k: 'NODES', v: c.nodes != null ? formatNumber(c.nodes, 0) : '—' },
        ] : []),
      ]
    : [];

  return (
    <div className="site">
      <nav className={`site-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="container nav-inner row" style={{ width: '100%' }}>
          <a className="brand" href="#/" style={{ textDecoration: 'none' }}>
            <span className="brand-mark">Ł</span>
            <span className="brand-word">SilverHash</span>
          </a>
          <div className="site-nav-links">
            {NAV_LINKS.map(l => <a key={l.href} href={l.href}>{l.label}</a>)}
            <a href="#/login">Sign in</a>
          </div>
          <Button variant="secondary" className="sm" onClick={onLaunch}>
            Open console <ArrowRight size={14} />
          </Button>
        </div>
      </nav>

      {/* ================= HERO ================= */}
      <header className="hero">
        <NetworkViz density={22} className="hero-viz" />
        <div className="container hero-inner">
          <div>
            <div className="hero-eyebrow eyebrow">Litecoin · Scrypt · Mainnet — live network data</div>
            <h1 className="hero-title">
              The mining platform built on <em>real data</em>, not theatre.
            </h1>
            <p className="hero-sub">
              SilverHash shows the actual Litecoin network — block height, difficulty, hashrate and price pulled
              live from public chain sources — and models mining economics with assumptions you control.
              Nothing is simulated. Nothing is promised.
            </p>
            <div className="hero-cta-row">
              <Button onClick={onLaunch}>Open the console <ArrowRight size={15} /></Button>
              <a className="btn ghost" href="#sources">See what's live</a>
            </div>
            <p className="hero-note">
              Chain data: Blockchair · Market data: CoinPaprika / CoinGecko · Every figure timestamped and attributed.
            </p>
          </div>

          <div className="hero-visual">
            <div className="hero-stats glass">
              <div className="row" style={{ justifyContent: 'space-between', padding: '4px 4px 12px' }}>
                <span className="eyebrow" style={{ margin: 0 }}>Live network</span>
                <span className="row" style={{ gap: 10 }}>
                  <LiveTag feed={market} source={m?.source} compact />
                  <LiveTag feed={chain} source={c?.source} compact />
                </span>
              </div>

              {market.status === 'error' && chain.status === 'error' && (
                <div className="hero-stat" style={{ flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
                  <span className="k">Feeds unavailable</span>
                  <span style={{ fontSize: 12.5, color: 'var(--soft)' }}>
                    Public data sources could not be reached. No numbers are shown rather than invented ones.
                  </span>
                  <button className="btn ghost sm" onClick={() => { market.reload(); chain.reload(); }}>Retry feeds</button>
                </div>
              )}

              <div className="hero-stat">
                <span className="k">LTC / USD</span>
                <span className="v">
                  {m ? <AnimatedNumber value={m.priceUsd} decimals={2} prefix="$" /> : <SkeletonBlock style={{ width: 92, height: 21 }} />}
                  {m && <small className={changeUp ? 'up' : 'down'} style={{ color: changeUp ? 'var(--emerald)' : 'var(--bad)' }}>
                    {changeUp ? '+' : ''}{m.changePct24h.toFixed(2)}% 24h
                  </small>}
                </span>
              </div>
              <div className="hero-stat">
                <span className="k">Network hashrate</span>
                <span className="v">
                  {c?.networkHashrateHs != null
                    ? formatHashrate(c.networkHashrateHs)
                    : c
                      ? <>{formatHashrate(networkHashrateFromDifficulty(c.difficulty))} <small>derived</small></>
                      : <SkeletonBlock style={{ width: 110, height: 21 }} />}
                </span>
              </div>
              <div className="hero-stat">
                <span className="k">Difficulty</span>
                <span className="v">
                  {c ? formatNumber(c.difficulty, 0) : <SkeletonBlock style={{ width: 100, height: 21 }} />}
                  {c?.nextRetargetEstimate && <small>retarget {c.nextRetargetEstimate}</small>}
                </span>
              </div>
              <div className="hero-stat">
                <span className="k">Block height</span>
                <span className="v">
                  {c ? formatNumber(c.blockHeight, 0) : <SkeletonBlock style={{ width: 96, height: 21 }} />}
                  {c && <small>{c.bestBlockTime.slice(11, 16)} UTC</small>}
                </span>
              </div>
              <div className="hero-stat">
                <span className="k">Mempool</span>
                <span className="v">
                  {c ? formatNumber(c.mempoolTx, 0) : <SkeletonBlock style={{ width: 70, height: 21 }} />}
                  {c && <small>tx pending</small>}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ================= TICKER ================= */}
      <div className="ticker-strip">
        {tickerItems.length > 0 ? (
          <div className="ticker-inner">
            {[...tickerItems, ...tickerItems].map((t, i) => (
              <span className="ticker-item" key={i}>
                <span style={{ color: 'var(--faint)' }}>{t.k}</span>
                <b className={t.cls}>{t.v}</b>
                <span style={{ color: 'var(--faint)' }}>·</span>
              </span>
            ))}
          </div>
        ) : (
          <div className="ticker-item" style={{ borderRight: 0 }}>Connecting to live network feeds — Blockchair · CoinPaprika…</div>
        )}
      </div>

      {/* ================= PLATFORM ================= */}
      <section className="section" id="platform">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="eyebrow">Platform</div>
              <h2 className="section-title">Institutional tooling, honest labels</h2>
              <p className="section-desc">
                Every surface states what is live, what is modelled, and what activates with platform deployment.
                No decorative metrics, no invented inventory, no fake urgency.
              </p>
            </div>
          </div>
          <div className="bento">
            {[
              { icon: <Activity size={18} />, title: 'Mining Command Center', desc: 'Live network context today; hashrate, efficiency, uptime and reward history the moment pool integrations connect.', state: 'live context' },
              { icon: <BrainCircuit size={18} />, title: 'Intelligence Engine', desc: 'Term projections, break-even and risk scenarios computed from live network values and assumptions you set. Model output — never a payout promise.', state: 'model-ready' },
              { icon: <LineChart size={18} />, title: 'Contract Marketplace', desc: 'Comparison engine and custom allocation builder. Inventory is operator-configured against real capacity — nothing is listed until it exists.', state: 'activation pending' },
              { icon: <Wallet size={18} />, title: 'Smart Wallet', desc: 'Available / pending / locked balances, confirmation tracking, statements and a 24h withdrawal security delay — ledger-backed, not cosmetic.', state: 'activation pending' },
              { icon: <ShieldCheck size={18} />, title: 'Proof of Mining', desc: 'Pool identity, worker records, share acceptance and blockchain transaction references. References display as verified only after real chain matching.', state: 'activation pending' },
              { icon: <Globe2 size={18} />, title: 'Transparency Center', desc: 'Published methodology for health scores, loyalty rules and fee schedules — plus a facility registry that lists only independently verified sites.', state: 'policy published' },
            ].map((f, i) => (
              <motion.div className="bento-card" key={f.title} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.4, delay: i * 0.05 }}>
                <div className="bento-icon">{f.icon}</div>
                <div className="bento-title">{f.title}</div>
                <div className="bento-desc">{f.desc}</div>
                <div style={{ marginTop: 'auto', paddingTop: 12 }}>
                  <Badge tone={f.state === 'live context' ? 'good' : f.state === 'policy published' ? 'info' : f.state === 'model-ready' ? 'info' : 'warn'}>{f.state}</Badge>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= DATA SOURCES ================= */}
      <section className="section" id="sources" style={{ background: 'var(--bg-2)' }}>
        <div className="container">
          <div className="section-head">
            <div>
              <div className="eyebrow">Transparency</div>
              <h2 className="section-title">What is real today</h2>
              <p className="section-desc">
                This is the complete, current state of the platform — the same honesty we apply inside the console.
              </p>
            </div>
          </div>
          <div className="split" style={{ gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div className="panel">
              <div className="panel-head"><span className="panel-title">Live now</span><Badge tone="good">verified sources</Badge></div>
              <div className="panel-body stack">
                {[
                  { icon: <Blocks size={15} />, name: 'Litecoin chain data', detail: 'Block height, difficulty, 24h hashrate, mempool, fees, node count — Blockchair public API.', href: 'https://api.blockchair.com/litecoin/stats' },
                  { icon: <Radio size={15} />, name: 'Market data', detail: 'LTC price, 24h change, volume, market cap — CoinPaprika primary, CoinGecko fallback.', href: 'https://www.coingecko.com/en/coins/litecoin' },
                  { icon: <LineChart size={15} />, name: 'Price history', detail: 'Up to 90 days of LTC/USD history for charting — CoinGecko market chart.', href: 'https://www.coingecko.com/en/coins/litecoin' },
                ].map(s => (
                  <div className="rule-row" key={s.name} style={{ borderTop: 0 }}>
                    <span className="accent">{s.icon}</span>
                    <div className="rule-body"><b>{s.name}</b><p>{s.detail}</p></div>
                    <a className="icon-btn" href={s.href} target="_blank" rel="noreferrer" title="Open source"><ExternalLink size={14} /></a>
                  </div>
                ))}
              </div>
            </div>
            <div className="panel">
              <div className="panel-head"><span className="panel-title">Activates with deployment</span><Badge tone="warn">pending</Badge></div>
              <div className="panel-body stack">
                {[
                  { icon: <Database size={15} />, name: 'Accounts & database', detail: 'Live: the production database runs the core schema, the immutable double-entry ledger, email/password accounts with confirmation and recovery, and the marketplace inventory table.' },
                  { icon: <Server size={15} />, name: 'Mining pool integration', detail: 'Pool API credentials and worker-level hashrate/reward streaming. No pool is connected — no pool figures are shown.' },
                  { icon: <Activity size={15} />, name: 'Synchronized chain node', detail: 'Self-hosted Litecoin Core RPC for address validation and transaction verification beyond public explorers.' },
                  { icon: <CreditCard size={15} />, name: 'Payments & withdrawals', detail: 'Payout provider, reconciliation and withdrawal processing. Not configured — no payment actions are offered.' },
                  { icon: <Lock size={15} />, name: 'Contract inventory', detail: 'Plans are priced against real mining capacity and published only once operations are live.' },
                ].map(s => (
                  <div className="rule-row" key={s.name} style={{ borderTop: 0 }}>
                    <span className="muted">{s.icon}</span>
                    <div className="rule-body"><b>{s.name}</b><p>{s.detail}</p></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section className="section" id="how">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="eyebrow">How it works</div>
              <h2 className="section-title">From connected operations to withdrawable LTC</h2>
            </div>
          </div>
          <div className="grid-3">
            {[
              { n: '01', t: 'Connect operations', d: 'The platform is wired to a verified mining pool, a synchronized Litecoin node and the immutable ledger. This is the current deployment gate.' },
              { n: '02', t: 'Create an account & allocate', d: 'Sign up, choose hashrate from published inventory, pay in LTC or stablecoin. Contracts activate on payment confirmation — recorded in the ledger.' },
              { n: '03', t: 'Mine, track & withdraw', d: 'Rewards accrue against measured pool performance, every movement is double-entry recorded, and withdrawals follow the published security policy.' },
            ].map(s => (
              <div className="panel" key={s.n}>
                <div className="panel-body">
                  <div className="eyebrow" style={{ marginBottom: 10 }}>{s.n}</div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 17 }}>{s.t}</h3>
                  <p className="section-desc" style={{ margin: 0 }}>{s.d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= FAQ ================= */}
      <section className="section" id="faq" style={{ background: 'var(--bg-2)' }}>
        <div className="container" style={{ maxWidth: 860 }}>
          <div className="section-head">
            <div>
              <div className="eyebrow">Knowledge base</div>
              <h2 className="section-title">Questions, answered plainly</h2>
            </div>
          </div>
          <div className="faq">
            {FAQ.map(f => (
              <details className="faq-item" key={f.q}>
                <summary>{f.q}</summary>
                <div className="faq-body">{f.a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section className="cta-band">
        <div className="container" style={{ textAlign: 'center' }}>
          <h2 className="section-title" style={{ margin: '0 0 10px' }}>See the network as it is</h2>
          <p className="section-desc" style={{ margin: '0 auto 22px', maxWidth: '58ch' }}>
            The console is open: live chain and market data, the intelligence engine and the full transparency
            center. Create an account to personalise it; mining services go live when verified providers connect.
          </p>
          <Button onClick={onLaunch}>Open the console <ArrowRight size={15} /></Button>
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="site-footer">
        <div className="container">
          <div className="footer-cols">
            <div>
              <a className="brand" href="#/" style={{ textDecoration: 'none' }}>
                <span className="brand-mark">Ł</span>
                <span className="brand-word">SilverHash</span>
              </a>
              <p className="section-desc" style={{ margin: '12px 0 0', maxWidth: '38ch' }}>
                Litecoin mining infrastructure with institutional-grade transparency.
              </p>
            </div>
            <div>
              <h4>Platform</h4>
              <a href="#platform">Overview</a>
              <a href="#how">How it works</a>
              <a href="#/app/command">Console</a>
            </div>
            <div>
              <h4>Data & policy</h4>
              <a href="#sources">Data sources</a>
              <a href="#faq">FAQ</a>
              <a href="#/app/proof">Transparency center</a>
              <a href="#/app/achievements">Fees & rewards policy</a>
            </div>
          </div>
          <div className="disclaimer">
            <b>Risk disclosure.</b> {DISCLOSURES.estimates} Cryptocurrency mining involves substantial risk of loss;
            returns depend on network conditions, energy costs and equipment performance that no operator controls.
            Live network and market figures are provided by third-party public sources (Blockchair, CoinPaprika,
            CoinGecko) and may be delayed or inaccurate. Nothing on this site is investment advice. Mining services
            and payouts activate only upon successful deployment of the verified platform integrations described
            above; until then no customer funds are accepted. Accounts store only your email address, display name
            and a password hash managed by the authentication provider.
          </div>
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 18 }}>
            <span className="muted" style={{ fontSize: 11.5 }}>© {new Date().getFullYear()} SilverHash. All rights reserved.</span>
            <span className="muted" style={{ fontSize: 11.5 }}>Built on real data — {DISCLOSURES.rewards.split('.')[0]}.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** Convenience re-export used by the status checklist. */
export const LANDING_CHECKS = [CheckCircle2];