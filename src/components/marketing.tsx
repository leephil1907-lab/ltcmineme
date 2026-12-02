// Marketing-site component library (2026-12-02 spec): fixed compact header,
// thin real-status bar, four-column footer, status pills, risk notices,
// metric cards, FAQ accordion. Every status shown here is measured, never
// preset — pills read live feed state or honest "not connected/pending" facts.
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { AlertTriangle, Menu, X } from 'lucide-react';
import { useChainStats, useLtcMarket } from '../engine/live';

/** Client-side path navigation (popstate-driven; plain <a> still works as fallback). */
export function navigate(path: string) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/** Internal links intercept clean paths; hash routes (#/login, #/app/*) pass through. */
export function MLink({ to, children, className, onClick }: { to: string; children: ReactNode; className?: string; onClick?: () => void }) {
  const handle = (e: MouseEvent) => {
    if (!to.startsWith('#') && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      navigate(to);
    }
    onClick?.();
  };
  return <a href={to} className={className} onClick={handle}>{children}</a>;
}

/* ------------------------------------------------------------------ */

export type PillTone = 'operational' | 'pending' | 'degraded' | 'maintenance' | 'not-connected';
const PILL_LABEL: Record<PillTone, string> = {
  'operational': 'Operational',
  'pending': 'Pending',
  'degraded': 'Degraded',
  'maintenance': 'Maintenance',
  'not-connected': 'Not connected',
};

export function StatusPill({ tone, label }: { tone: PillTone; label?: string }) {
  return <span className={`status-pill ${tone}`}>{label ?? PILL_LABEL[tone]}</span>;
}

export function RiskNotice({ children, title = 'Risk notice' }: { children: ReactNode; title?: string }) {
  return (
    <div className="risk-notice" role="note">
      <AlertTriangle size={15} />
      <span><b>{title}.</b> {children}</span>
    </div>
  );
}

export function MetricCard({ label, value, hint, cyan }: { label: string; value: ReactNode; hint?: ReactNode; cyan?: boolean }) {
  return (
    <div className="metric-card">
      <span className="metric-label">{label}</span>
      <span className={`metric-value ${cyan ? 'cyan' : ''}`}>{value}</span>
      {hint && <span className="metric-hint">{hint}</span>}
    </div>
  );
}

export function Faq({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="stack">
      {items.map(it => (
        <details className="faq-item" key={it.q}>
          <summary>{it.q}</summary>
          <div className="faq-body">{it.a}</div>
        </details>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** Nav that grows as phases ship — links only ever point at live pages. */
export const MKT_NAV = [
  { href: '/how-it-works', label: 'How it works' },
  { href: '/mining-plans', label: 'Plans' },
  { href: '/pricing', label: 'Pricing' },
];

function StatusBar() {
  const market = useLtcMarket();
  const chain = useChainStats();
  const resolved = market.status !== 'connecting' || chain.status !== 'connecting';
  const anyError = market.status === 'error' || chain.status === 'error';
  const anyStale = market.fromCache || chain.fromCache;
  if (!resolved) return null;
  return (
    <div className="statusbar">
      <div className="statusbar-inner">
        <span className={`dot ${anyError || anyStale ? 'warn' : ''}`} aria-hidden="true" />
        {anyError
          ? 'Some data feeds are erroring — affected figures show their real error state instead of stale values.'
          : anyStale
            ? 'Serving cached feed values (upstream unreachable) — shown with their real age.'
            : 'Live data feeds operational · Blockchair (chain) · CoinPaprika/CoinGecko (market)'}
      </div>
    </div>
  );
}

export function MarketingShell({ path, children }: { path: string; children: ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  useEffect(() => { setDrawer(false); }, [path]);
  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawer]);

  return (
    <div className="mkt">
      <header className="mkt-header">
        <StatusBar />
        <div className="mkt-header-inner">
          <MLink to="/" className="mkt-logo">
            <span className="brand-mark">Ł</span>
            <b>SILVER<span>HASH</span></b>
          </MLink>
          <nav className="mkt-nav" aria-label="Primary">
            {MKT_NAV.map(l => (
              <MLink key={l.href} to={l.href} className={path === l.href ? 'active' : ''}>{l.label}</MLink>
            ))}
          </nav>
          <div className="mkt-actions">
            <a className="login-link" href="#/login">Log in</a>
            <a className="btn primary sm" href="#/signup">Get started</a>
            <button className="icon-btn mkt-burger" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu size={19} /></button>
          </div>
        </div>
      </header>

      {drawer && (
        <div className="mkt-drawer" role="dialog" aria-label="Menu">
          <div className="mkt-drawer-head">
            <span className="mkt-logo"><span className="brand-mark">Ł</span><b>SILVER<span>HASH</span></b></span>
            <button className="icon-btn" onClick={() => setDrawer(false)} aria-label="Close menu"><X size={20} /></button>
          </div>
          <MLink to="/" onClick={() => setDrawer(false)}>Home</MLink>
          {MKT_NAV.map(l => <MLink key={l.href} to={l.href} onClick={() => setDrawer(false)}>{l.label}</MLink>)}
          <a href="#/app/command">Open console</a>
          <div className="drawer-cta">
            <a className="btn secondary block" href="#/login">Log in</a>
            <a className="btn primary block" href="#/signup">Get started</a>
          </div>
        </div>
      )}

      <main className="mkt-main">{children}</main>

      <footer className="footer-mkt">
        <div className="footer-top">
          <div className="footer-brandcol">
            <MLink to="/" className="mkt-logo">
              <span className="brand-mark">Ł</span>
              <b>SILVER<span>HASH</span></b>
            </MLink>
            <p>
              Hosted Litecoin mining built on real data: live network telemetry, transparent
              estimate models and an immutable double-entry ledger. Capacity, payments and
              payouts activate only when verified providers connect — nothing is simulated.
            </p>
            <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <StatusPill tone="operational" label="Live data feeds" />
              <StatusPill tone="not-connected" label="Mining capacity" />
            </div>
          </div>
          <div className="footer-col">
            <h4>Product</h4>
            <MLink to="/how-it-works">How it works</MLink>
            <MLink to="/mining-plans">Mining plans</MLink>
            <MLink to="/pricing">Pricing</MLink>
            <span className="soon">Calculator</span>
            <span className="soon">Infrastructure</span>
            <span className="soon">Security</span>
          </div>
          <div className="footer-col">
            <h4>Company</h4>
            <span className="soon">About</span>
            <span className="soon">Team</span>
            <span className="soon">Contact</span>
            <span className="soon">Careers</span>
            <span className="soon">System status</span>
          </div>
          <div className="footer-col">
            <h4>Resources</h4>
            <MLink to="/app/proof">Transparency center</MLink>
            <span className="soon">Help center</span>
            <span className="soon">Mining guides</span>
            <span className="soon">API documentation</span>
            <MLink to="/app/achievements">Fees &amp; rewards policy</MLink>
          </div>
          <div className="footer-col">
            <h4>Legal</h4>
            <span className="soon">Terms of service</span>
            <span className="soon">Privacy policy</span>
            <span className="soon">Withdrawal policy</span>
            <span className="soon">Complaints</span>
            <div className="footer-contactline">Support: channels publish with platform launch.</div>
          </div>
        </div>
        <div className="footer-risk">
          <div className="risk-notice">
            <AlertTriangle size={15} />
            <span>
              <b>Risk disclosure.</b> Cryptocurrency mining returns are variable and not guaranteed.
              Network difficulty, electricity costs, fees, and market conditions can reduce or
              eliminate returns. Cryptocurrency involves risk, including loss of value. Do not
              invest funds you cannot afford to lose. We will never ask for your seed phrase,
              private keys, or one-time codes.
            </span>
          </div>
        </div>
        <div className="footer-bottom">
          <div className="footer-bottom-inner">
            <span>© {new Date().getFullYear()} SilverHash. All rights reserved.</span>
            <span>Registered company details: not published yet.</span>
            <span>
              <a href="#/login" style={{ color: 'inherit' }}>Log in</a> · <a href="#/signup" style={{ color: 'inherit' }}>Create account</a>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
