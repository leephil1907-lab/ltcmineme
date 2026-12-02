import { useMemo } from 'react';
import { Boxes, LayoutGrid, User as UserIcon, Wallet } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { BrandMark } from './components/brand';
import { ThemeToggle } from './components/marketing';
import Dashboard from './views/app/Dashboard';
import Plans from './views/app/Plans';
import Payouts from './views/app/Payouts';
import Account from './views/app/Account';

export type Tab = 'dashboard' | 'plans' | 'payouts' | 'account';

const TABS: { id: Tab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'plans', label: 'Plans', icon: Boxes },
  { id: 'payouts', label: 'Payouts', icon: Wallet },
  { id: 'account', label: 'Account', icon: UserIcon },
];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Workspace({ tab, onTab, user, notice, onNoticeDismiss, onSignOut }: {
  tab: Tab;
  onTab: (t: Tab) => void;
  user: User | null;
  notice: string | null;
  onNoticeDismiss: () => void;
  onSignOut: () => void;
}) {
  const title = useMemo(() => (tab === 'dashboard' ? greeting() : TABS.find((t) => t.id === tab)?.label ?? ''), [tab]);

  return (
    <div className="cn-shell">
      <div className="cn-app">
        <header className="cn-top">
          <BrandMark size={34} />
          <div className="cn-top-title">
            <b>{title}</b>
            <small>{user?.email ?? 'Your Litecoin account'}</small>
          </div>
          <div className="cn-top-actions">
            <ThemeToggle />
            <button
              className="cn-round"
              onClick={() => onTab('account')}
              aria-label="Account"
              style={tab === 'account' ? { borderColor: 'var(--cyan)', color: 'var(--cyan)' } : undefined}
            >
              {(user?.email?.[0] ?? '?').toUpperCase()}
            </button>
          </div>
        </header>

        {notice && (
          <div className="cn-card tight" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ color: 'var(--emerald)', fontSize: 12.5, flex: 1 }}>{notice}</span>
            <button className="cn-act" style={{ padding: '7px 10px' }} onClick={onNoticeDismiss}>OK</button>
          </div>
        )}

        <nav className="cn-tabs-desktop">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => onTab(t.id)}>{t.label}</button>
          ))}
        </nav>

        {tab === 'dashboard' && <Dashboard onTab={onTab} />}
        {tab === 'plans' && <Plans onDone={() => onTab('dashboard')} />}
        {tab === 'payouts' && <Payouts onTab={onTab} />}
        {tab === 'account' && <Account onSignOut={onSignOut} />}
      </div>

      <nav className="cn-bottom">
        {TABS.map((t) => (
          <button key={t.id} className={`cn-tab ${tab === t.id ? 'active' : ''}`} onClick={() => onTab(t.id)}>
            <t.icon size={19} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

export type { Tab as AppTab };
