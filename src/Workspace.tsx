import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award, Bell, Blocks, ChevronLeft, ChevronRight, Gauge, Globe2, LineChart,
  LogOut, Menu, PieChart, Radio, Search, Settings, ShieldCheck, Store, Beaker, Wallet, X,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { AppRoute } from './engine/types';
import { PageTransition } from './components/Transition';
import Landing from './views/Landing';
import CommandCenter from './views/CommandCenter';
import Observatory from './views/Observatory';
import Facilities from './views/Facilities';
import Intelligence from './views/Intelligence';
import StrategyLab from './views/StrategyLab';
import Marketplace from './views/Marketplace';
import Portfolio from './views/Portfolio';
import WalletView from './views/Wallet';
import ProofMining from './views/ProofMining';
import Achievements from './views/Achievements';
import AlertsView from './views/AlertsView';
import SettingsView from './views/Settings';

interface NavItem { id: AppRoute; label: string; icon: typeof Gauge; caption: string; }
const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Operations', items: [
    { id: 'command', label: 'Command Center', icon: Gauge, caption: 'Live operations terminal' },
    { id: 'observatory', label: 'Network Observatory', icon: Radio, caption: 'Litecoin network telemetry' },
    { id: 'facilities', label: 'Facility Explorer', icon: Globe2, caption: 'Infrastructure map' },
  ]},
  { group: 'Analysis', items: [
    { id: 'intelligence', label: 'Intelligence Engine', icon: LineChart, caption: 'Scenario modeling' },
    { id: 'strategy', label: 'Strategy Lab', icon: Beaker, caption: 'Reinvestment comparison' },
    { id: 'marketplace', label: 'Marketplace', icon: Store, caption: 'Build an allocation' },
  ]},
  { group: 'Holdings', items: [
    { id: 'portfolio', label: 'Portfolio', icon: PieChart, caption: 'Allocation & performance' },
    { id: 'wallet', label: 'Smart Wallet', icon: Wallet, caption: 'Balances & statements' },
    { id: 'proof', label: 'Proof of Mining', icon: ShieldCheck, caption: 'Operational records' },
  ]},
  { group: 'Account', items: [
    { id: 'achievements', label: 'Achievements', icon: Award, caption: 'Milestones & loyalty' },
    { id: 'alerts', label: 'Alerts', icon: Bell, caption: 'Notification rules' },
    { id: 'settings', label: 'Settings', icon: Settings, caption: 'Preferences' },
  ]},
];

const ALL_ITEMS = NAV.flatMap(g => g.items);
const TITLES: Record<AppRoute, string> = Object.fromEntries(ALL_ITEMS.map(i => [i.id, i.label])) as Record<AppRoute, string>;
const BOTTOM_TABS: AppRoute[] = ['command', 'marketplace', 'portfolio', 'wallet'];

function viewFor(route: AppRoute) {
  switch (route) {
    case 'command': return <CommandCenter />;
    case 'observatory': return <Observatory />;
    case 'facilities': return <Facilities />;
    case 'intelligence': return <Intelligence />;
    case 'strategy': return <StrategyLab />;
    case 'marketplace': return <Marketplace />;
    case 'portfolio': return <Portfolio />;
    case 'wallet': return <WalletView />;
    case 'proof': return <ProofMining />;
    case 'achievements': return <Achievements />;
    case 'alerts': return <AlertsView />;
    case 'settings': return <SettingsView />;
  }
}

export default function Workspace({ route, onRoute, onSite, user, notice, onNoticeDismiss, onSignOut }: {
  route: AppRoute; onRoute: (r: AppRoute) => void; onSite: () => void;
  user: User | null; notice: string | null; onNoticeDismiss: () => void; onSignOut: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [notif, setNotif] = useState(false);
  const [acct, setAcct] = useState(false);
  const [q, setQ] = useState('');
  const paletteInput = useRef<HTMLInputElement | null>(null);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? ALL_ITEMS.filter(i => i.label.toLowerCase().includes(t) || i.caption.toLowerCase().includes(t)) : ALL_ITEMS;
  }, [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(v => !v); }
      if (e.key === 'Escape') { setPalette(false); setNotif(false); setDrawer(false); setAcct(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => { if (palette) setTimeout(() => paletteInput.current?.focus(), 40); }, [palette]);
  useEffect(() => { setDrawer(false); setNotif(false); setAcct(false); }, [route]);

  const crumb = NAV.find(g => g.items.some(i => i.id === route))?.group ?? 'Operations';
  // Contract badge counter: measured from real contracts once accounts exist.
  // There are none today, so the badge stays hidden rather than showing fiction.
  const activeContracts = 0;

  return (
    <div className="shell">
      {/* mobile top bar */}
      <div className="mobile-topbar">
        <button className="icon-btn" onClick={() => setDrawer(true)} aria-label="Open navigation"><Menu size={18} /></button>
        <span className="brand-word grow">SILVER<span>HASH</span></span>
        <button className="icon-btn" onClick={() => setPalette(true)} aria-label="Search"><Search size={17} /></button>
      </div>

      {/* sidebar */}
      <AnimatePresence>
        {drawer && <motion.div className="drawer-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />}
      </AnimatePresence>
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${drawer ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">Ł</span>
          {!collapsed && <span className="brand-word grow">SILVER<span>HASH</span><small>Mining Ops</small></span>}
          <button className="icon-btn" style={{ padding: 6, border: 0, background: 'transparent' }}
            onClick={() => (window.innerWidth <= 980 ? setDrawer(false) : setCollapsed(!collapsed))}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        </div>
        <nav className="grow" style={{ overflowY: 'auto' }}>
          {NAV.map(g => (
            <div key={g.group}>
              {!collapsed && <div className="nav-caption">{g.group}</div>}
              {g.items.map(item => (
                <button key={item.id} className={`nav-item ${route === item.id ? 'active' : ''}`} onClick={() => onRoute(item.id)}
                  title={collapsed ? item.label : undefined}>
                  <item.icon size={17} />
                  {!collapsed && <span className="nav-label grow">{item.label}</span>}
                  {!collapsed && item.id === 'command' && activeContracts > 0 && <span className="nav-badge">{activeContracts}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          {!collapsed && (
            <div className="integration-card">
              <b><span className="led" /> Integrations offline</b>
              <small>Pool, chain and payout adapters are not connected. Everything shown comes from live public feeds and your real account records — nothing is simulated.</small>
            </div>
          )}
          <button className="nav-item" onClick={onSite}><Globe2 size={16} />{!collapsed && <span className="nav-label">Public site</span>}</button>
        </div>
      </aside>

      {/* main */}
      <div className="main">
        <header className="topbar">
          <div className="grow">
            <div className="crumb">SilverHash · {crumb}</div>
            <h1>{TITLES[route]}</h1>
          </div>
          <button className="search-btn" onClick={() => setPalette(true)}>
            <Search size={15} /><span className="search-text">Search or jump to…</span><span className="kbd">⌘K</span>
          </button>
          <div className="notif-wrap">
            <button className="icon-btn" onClick={() => setNotif(v => !v)} aria-label="Notifications"><Bell size={17} /></button>
            <AnimatePresence>
              {notif && (
                <motion.div className="notif-panel glass" initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.98 }} transition={{ duration: 0.16 }}>
                  <header>Activity</header>
                  <div className="notif-item">
                    <div className="grow"><b>No activity</b><p>Alert delivery requires connected providers (email/Telegram) — nothing fires until delivery is real. The rule catalog is published in the Alerts view, and live data feeds are checked continuously; any feed issue surfaces in Settings with its real status.</p></div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="notif-wrap">
            <button className="avatar avatar-btn" onClick={() => setAcct(v => !v)}
              title={user?.email ?? 'Signed-out session'} aria-label="Account menu">
              {(user?.email?.[0] ?? '–').toUpperCase()}
            </button>
            <AnimatePresence>
              {acct && (
                <motion.div className="acct-panel glass" initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.98 }} transition={{ duration: 0.16 }}>
                  <div className="acct-head">
                    <b>{user?.email ?? 'Signed out'}</b>
                    <span className={`badge ${user?.email_confirmed_at ? 'good' : 'warn'}`}>
                      {user?.email_confirmed_at ? 'Email confirmed' : 'Email not confirmed'}
                    </span>
                  </div>
                  <button className="nav-item" onClick={() => { setAcct(false); onRoute('settings'); }}>
                    <Settings size={15} /><span className="nav-label">Account settings</span>
                  </button>
                  <button className="nav-item" onClick={onSignOut}>
                    <LogOut size={15} /><span className="nav-label">Sign out</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        {notice && (
          <div className="auth-banner" role="status">
            <ShieldCheck size={15} />
            <span className="grow">{notice}</span>
            <button type="button" onClick={onNoticeDismiss} aria-label="Dismiss">Dismiss</button>
          </div>
        )}

        <main className="page">
          <PageTransition routeKey={route}>{viewFor(route)}</PageTransition>
        </main>
      </div>

      {/* mobile bottom nav */}
      <nav className="bottom-nav">
        {BOTTOM_TABS.map(id => {
          const item = ALL_ITEMS.find(i => i.id === id)!;
          return (
            <button key={id} className={`bottom-nav-item ${route === id ? 'active' : ''}`} onClick={() => onRoute(id)}>
              <item.icon size={19} /><span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
        <button className={`bottom-nav-item ${!BOTTOM_TABS.includes(route) ? 'active' : ''}`} onClick={() => setDrawer(true)}>
          <Menu size={19} /><span>More</span>
        </button>
      </nav>

      {/* command palette */}
      <AnimatePresence>
        {palette && (
          <motion.div className="palette-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPalette(false)}>
            <motion.div className="palette glass" initial={{ opacity: 0, y: 14, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.99 }} transition={{ duration: 0.18 }} onClick={e => e.stopPropagation()}>
              <input ref={paletteInput} value={q} onChange={e => setQ(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && results[0]) { onRoute(results[0].id); setPalette(false); setQ(''); } }}
                placeholder="Jump to a workspace…" />
              <div className="palette-list">
                {results.map((r, i) => (
                  <button key={r.id} className={`palette-item ${i === 0 ? 'sel' : ''}`} onClick={() => { onRoute(r.id); setPalette(false); setQ(''); }}>
                    <r.icon size={16} />{r.label}<small>{r.caption}</small>
                  </button>
                ))}
                {!results.length && <div className="empty-state"><strong>No matches</strong></div>}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* Landing is re-exported here so App can lazy-import a single module. */
export { Landing };
export type { AppRoute };