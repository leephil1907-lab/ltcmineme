// Marketing-site shell (v3): fixed status strip + header with real navigation,
// responsive drawer with focus handling, four-column footer with honest link
// states, and the shared primitives every public page uses.
//
// Navigation rule: a link is rendered as a link only if the page exists.
// Everything else carries an explicit "soon" tag instead of a dead href.
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import {
  Activity, AlertTriangle, BookOpen, Calculator as CalcIcon, ChevronDown, ChevronRight, Cpu, Gauge,
  Layers, LifeBuoy, Lock, Menu, Pickaxe, Radio, ServerCog, ShieldCheck, X, Sun, Moon,
} from 'lucide-react';
import { useChainStats, useLtcMarket, formatAge } from '../engine/live';
import { BrandMark, BrandWordmark } from './brand';
import { PageIn, ScrollProgress } from './motion';

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

export function navigate(path: string) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/** Internal clean-path link; hash routes (#/login, #/app/*) pass through. */
export function MLink({ to, children, className, onClick, current }: {
  to: string; children: ReactNode; className?: string; onClick?: () => void; current?: boolean;
}) {
  const handle = (e: MouseEvent) => {
    if (!to.startsWith('#') && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault();
      navigate(to);
    }
    onClick?.();
  };
  return (
    <a href={to} className={className} onClick={handle} aria-current={current ? 'page' : undefined}>
      {children}
    </a>
  );
}

export interface NavItem { href: string; label: string; icon: ReactNode; blurb?: string }

export const PRIMARY_NAV: NavItem[] = [
  { href: '/how-it-works', label: 'How it works', icon: <Layers size={14} /> },
  { href: '/mining-plans', label: 'Plans', icon: <Cpu size={14} /> },
  { href: '/mining', label: 'Mining', icon: <Pickaxe size={14} /> },
  { href: '/pricing', label: 'Pricing', icon: <Gauge size={14} /> },
  { href: '/calculator', label: 'Calculator', icon: <CalcIcon size={14} /> },
  { href: '/transparency', label: 'Live network', icon: <Activity size={14} /> },
];

export const SECONDARY_NAV: NavItem[] = [
  { href: '/infrastructure', label: 'Infrastructure', icon: <ServerCog size={15} />, blurb: 'How our mining service is built.' },
  { href: '/security', label: 'Security', icon: <ShieldCheck size={15} />, blurb: 'How we protect your account and records.' },
  { href: '/about', label: 'About', icon: <BookOpen size={15} />, blurb: 'Our approach to Litecoin mining.' },
  { href: '/legal', label: 'Legal & policies', icon: <Lock size={15} />, blurb: 'Published policies and current status.' },
  { href: '/support', label: 'Support', icon: <LifeBuoy size={15} />, blurb: 'How to get help today.' },
];

export const ALL_NAV = [...PRIMARY_NAV, ...SECONDARY_NAV];

/* ------------------------------------------------------------------ */
/* Document metadata per route                                         */
/* ------------------------------------------------------------------ */

export function usePageMeta(title: string, description: string) {
  useEffect(() => {
    document.title = `${title} · SilverHash`;
    const set = (selector: string, attrs: Record<string, string>) => {
      let el = document.head.querySelector(selector) as HTMLMetaElement | HTMLLinkElement | null;
      if (!el) {
        const tag = selector.startsWith('link') ? 'link' : 'meta';
        el = document.createElement(tag) as HTMLMetaElement | HTMLLinkElement;
        const attr = selector.includes('property=') ? 'property' : selector.includes('name=') ? 'name' : 'rel';
        const value = selector.match(/["']([^"']+)["']/)?.[1] ?? '';
        el.setAttribute(attr, value);
        document.head.appendChild(el);
      }
      Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v));
    };
    set('meta[name="description"]', { name: 'description', content: description });
    set('meta[property="og:title"]', { property: 'og:title', content: `${title} · SilverHash` });
    set('meta[property="og:description"]', { property: 'og:description', content: description });
    set('link[rel="canonical"]', { rel: 'canonical', href: `${window.location.origin}${window.location.pathname}` });
  }, [title, description]);
}

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

export type PillTone = 'operational' | 'pending' | 'degraded' | 'maintenance' | 'not-connected';
const PILL_LABEL: Record<PillTone, string> = {
  operational: 'Operational',
  pending: 'Pending',
  degraded: 'Degraded',
  maintenance: 'Maintenance',
  'not-connected': 'Not connected',
};

export function StatusPill({ tone, label }: { tone: PillTone; label?: string }) {
  return <span className={`status-pill ${tone}`}>{label ?? PILL_LABEL[tone]}</span>;
}

export function RiskNotice({ children, title = 'Risk notice' }: { children: ReactNode; title?: string }) {
  return (
    <div className="risk-notice" role="note">
      <AlertTriangle size={15} aria-hidden="true" />
      <span><b>{title}.</b> {children}</span>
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

export function StatTile({ label, value, hint, icon, accent = 'default', title }: {
  label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode;
  accent?: 'default' | 'cyan'; title?: string;
}) {
  return (
    <div className="sh-stat" title={title}>
      <div className="sh-stat-top">
        <span className="sh-stat-label">{label}</span>
        {icon}
      </div>
      <span className={`sh-stat-value ${accent === 'cyan' ? 'cyan' : ''}`}>{value}</span>
      {hint && <span className="sh-stat-hint">{hint}</span>}
    </div>
  );
}

export function Feature({ icon, title, children, tone = 'cyan' }: {
  icon: ReactNode; title: string; children: ReactNode; tone?: 'cyan' | 'lime' | 'dim';
}) {
  return (
    <div className="sh-feature">
      <span className={`sh-icon-tile ${tone === 'cyan' ? '' : tone}`} aria-hidden="true">{icon}</span>
      <b>{title}</b>
      <p>{children}</p>
    </div>
  );
}

export function SectionHead({ eyebrow, title, desc, action }: {
  eyebrow?: string; title: ReactNode; desc?: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="sh-sec-head">
      <div>
        {eyebrow && <span className="sh-eyebrow">{eyebrow}</span>}
        <h2 className="sh-h2">{title}</h2>
        {desc && <p className="sh-lede">{desc}</p>}
      </div>
      {action && <div className="sh-sec-action">{action}</div>}
    </div>
  );
}

export function Fact({ label, value }: { label: string; value: ReactNode }) {
  return <span className="sh-fact">{label} <b>{value}</b></span>;
}

/* ------------------------------------------------------------------ */
/* Status strip — always rendered so the header offset never shifts.   */
/* ------------------------------------------------------------------ */

function StatusStrip() {
  const market = useLtcMarket();
  const chain = useChainStats();
  const waiting = market.status === 'connecting' && chain.status === 'connecting';
  const error = market.status === 'error' || chain.status === 'error';
  const stale = market.fromCache || chain.fromCache;
  const age = formatAge(Math.max(market.updatedAt ?? 0, chain.updatedAt ?? 0) || null);

  const tone = waiting ? 'wait' : error || stale ? 'warn' : '';
  const message = waiting
    ? 'Loading Litecoin market data…'
    : error
      ? 'Some Litecoin data is temporarily unavailable'
      : stale
        ? 'Showing the latest available market data'
        : 'Litecoin market data is up to date';

  return (
    <div className="sh-status" role="status" aria-live="polite">
      <div className="sh-status-inner">
        <span className={`sh-status-dot ${tone}`} aria-hidden="true" />
        <span>{message}</span>
        {!waiting && !error && (
          <>
            <span className="sh-status-sep">·</span>
            <span>Blockchair <span className="sh-status-sep">+</span> CoinPaprika</span>
            <span className="sh-status-sep">·</span>
            <span>updated {age}</span>
          </>
        )}
        <span className="sh-status-right">
          <Radio size={11} aria-hidden="true" />
          <a href="/transparency">Data sources</a>
        </span>
      </div>
    </div>
  );
}


/** Shared accessible theme control. Preference is persisted across public and account pages. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
  );
  useEffect(() => {
    const saved = window.localStorage.getItem('silverhash-theme');
    const next = saved === 'light' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
  }, []);
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    window.localStorage.setItem('silverhash-theme', next);
  };
  return <button type="button" className="theme-toggle" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} aria-pressed={theme === 'light'} title={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
    {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
  </button>;
}

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */

export function MarketingShell({ path, children }: { path: string; children: ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const [more, setMore] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  const isCurrent = useCallback((href: string) => path === href, [path]);
  const moreActive = useMemo(() => SECONDARY_NAV.some(i => i.href === path), [path]);

  useEffect(() => { setDrawer(false); setMore(false); }, [path]);

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawer]);

  // Escape closes the drawer; focus moves into it on open and back on close.
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', onKey);
    drawerRef.current?.querySelector<HTMLElement>('a, button')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  useEffect(() => {
    if (!more) return;
    const onDown = (e: globalThis.MouseEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMore(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMore(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [more]);

  return (
    <div className="sh-site">
      <a className="sh-skip" href="#main">Skip to content</a>
      <ScrollProgress />
      <StatusStrip />

      <header className="sh-head">
        <div className="sh-head-inner">
          <MLink to="/" className="sh-lockup" onClick={() => setDrawer(false)}>
            <BrandMark size={32} />
            <BrandWordmark />
          </MLink>

          <nav className="sh-nav" aria-label="Primary">
            {PRIMARY_NAV.map(item => (
              <MLink key={item.href} to={item.href} className="sh-nav-link" current={isCurrent(item.href)}>
                {item.icon}
                {item.label}
              </MLink>
            ))}
            <div className="sh-nav-more" ref={moreRef}>
              <button
                type="button"
                className="sh-nav-link"
                aria-expanded={more}
                aria-haspopup="true"
                onClick={() => setMore(v => !v)}
                style={{ background: moreActive && !more ? 'rgba(34,211,238,0.1)' : undefined, color: moreActive && !more ? 'var(--sh-cyan)' : undefined }}
              >
                More
                <ChevronDown size={13} style={{ transform: more ? 'rotate(180deg)' : undefined, transition: 'transform .18s' }} />
              </button>
              {more && (
                <div className="sh-drop" role="menu">
                  {SECONDARY_NAV.map(item => (
                    <MLink key={item.href} to={item.href} onClick={() => setMore(false)}>
                      {item.icon}
                      <span>
                        <b>{item.label}</b>
                        {item.blurb && <small>{item.blurb}</small>}
                      </span>
                    </MLink>
                  ))}
                </div>
              )}
            </div>
          </nav>

          <div className="sh-head-actions">
            <a className="sh-login" href="#/login">Log in</a>
            <a className="btn primary sm" href="#/signup">Create account</a>
            <button
              className="sh-burger"
              onClick={() => setDrawer(true)}
              aria-label="Open menu"
              aria-expanded={drawer}
            >
              <Menu size={19} />
            </button>
          </div>
        </div>
      </header>

      {drawer && (
        <div className="sh-drawer" role="dialog" aria-modal="true" aria-label="Site menu" ref={drawerRef}>
          <div className="sh-drawer-head">
            <span className="sh-lockup">
              <BrandMark size={30} />
              <BrandWordmark />
            </span>
            <button className="sh-burger" style={{ display: 'inline-flex' }} onClick={() => setDrawer(false)} aria-label="Close menu">
              <X size={20} />
            </button>
          </div>
          <nav aria-label="Mobile">
            <MLink to="/" onClick={() => setDrawer(false)}>
              Home <small>Overview</small>
            </MLink>
            {ALL_NAV.map(item => (
              <MLink key={item.href} to={item.href} onClick={() => setDrawer(false)} current={isCurrent(item.href)}>
                {item.icon}
                {item.label}
              </MLink>
            ))}
            <a href="#/app/command">Open console <small>Sign-in required</small></a>
          </nav>
          <div className="sh-drawer-cta"><ThemeToggle />
            <a className="btn secondary block" href="#/login">Log in</a>
            <a className="btn primary block" href="#/signup">Create account</a>
          </div>
        </div>
      )}

      <main className="sh-main" id="main">
        <Crumbs path={path} />
        <PageIn key={path}>{children}</PageIn>
      </main>

      <Footer />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Breadcrumbs                                                         */
/* ------------------------------------------------------------------ */

function Crumbs({ path }: { path: string }) {
  if (path === '/') return null;
  const item = ALL_NAV.find(i => i.href === path);
  return (
    <nav className="sh-crumbbar" aria-label="Breadcrumb">
      <div className="sh-crumbbar-inner">
        <MLink to="/">Home</MLink>
        <ChevronRight size={11} aria-hidden="true" />
        <span aria-current="page">{item?.label ?? 'Page'}</span>
      </div>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Footer                                                              */
/* ------------------------------------------------------------------ */

function Footer() {
  return (
    <footer className="sh-foot">
      <div className="sh-foot-top">
        <div className="sh-foot-brand">
          <MLink to="/" className="sh-lockup">
            <BrandMark size={34} />
            <BrandWordmark />
          </MLink>
          <p>
            A clearer way to explore Litecoin mining. Follow live network data, understand potential rewards and manage your account in one place.
          </p>
          <div className="sh-foot-pills">
            <StatusPill tone="operational" label="Data feeds" />
            <StatusPill tone="operational" label="Accounts" />
            <StatusPill tone="not-connected" label="Capacity" />
          </div>
        </div>

        <div className="sh-foot-col">
          <h4>Platform</h4>
          <MLink to="/how-it-works">How it works</MLink>
          <MLink to="/mining-plans">Mining plans</MLink>
          <MLink to="/mining">Mining operations</MLink>
          <MLink to="/pricing">Pricing</MLink>
          <MLink to="/calculator">Earnings calculator</MLink>
          <MLink to="/infrastructure">Infrastructure</MLink>
          <MLink to="/security">Security</MLink>
        </div>

        <div className="sh-foot-col">
          <h4>Explore</h4>
          <MLink to="/transparency">Live network data</MLink>
          <MLink to="/app/proof">Mining records</MLink>
          <MLink to="/app/achievements">Rewards policy</MLink>
          <MLink to="/about">About SilverHash</MLink>
          <MLink to="/support">Support</MLink>
        </div>

        <div className="sh-foot-col">
          <h4>Legal</h4>
          <MLink to="/legal">Policies &amp; status</MLink>
          <span className="soon">Terms of service <em>soon</em></span>
          <span className="soon">Privacy policy <em>soon</em></span>
          <span className="soon">Withdrawal policy <em>soon</em></span>
          <span className="soon">Complaints <em>soon</em></span>
        </div>
      </div>

      <div className="sh-foot-risk">
        <div className="risk-notice">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>
            <b>Risk disclosure.</b> Cryptocurrency mining returns are variable and not guaranteed.
            Network difficulty, electricity costs, fees and market conditions can reduce or
            eliminate returns. Cryptocurrency involves risk, including loss of value. Do not
            invest funds you cannot afford to lose. We will never ask for your seed phrase,
            private keys, or one-time codes.
          </span>
        </div>
      </div>

      <div className="sh-foot-bottom">
        <div className="sh-foot-bottom-inner">
          <span>© {new Date().getFullYear()} SilverHash. All rights reserved.</span>
          <span>Company registration details publish before any payment is enabled.</span>
          <span>
            <a href="#/login">Log in</a> · <a href="#/signup">Create account</a>
          </span>
        </div>
      </div>
    </footer>
  );
}
