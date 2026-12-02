import { useEffect, useMemo, useState } from 'react';
import { Boxes, LayoutGrid, QrCode, User as UserIcon, Wallet } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { BrandMark } from './components/brand';
import { ThemeToggle } from './components/marketing';
import Dashboard from './views/app/Dashboard';
import Plans from './views/app/Plans';
import Payouts from './views/app/Payouts';
import Account from './views/app/Account';
import Deposit from './views/app/Deposit';
import { resendConfirmation } from './engine/auth';

export type Tab = 'dashboard' | 'deposit' | 'plans' | 'payouts' | 'account';

const TABS: { id: Tab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'deposit', label: 'Add funds', icon: QrCode },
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
  const displayName = typeof user?.user_metadata?.display_name === 'string' ? user.user_metadata.display_name.trim() : '';
  const title = useMemo(() => (tab === 'dashboard' ? `${greeting()}${displayName ? `, ${displayName.split(' ')[0]}` : ''}` : TABS.find((t) => t.id === tab)?.label ?? ''), [tab, displayName]);

  // An unconfirmed address cannot buy or withdraw, so say it plainly and offer
  // the resend right there instead of failing at checkout.
  const needsVerification = Boolean(user) && !user?.email_confirmed_at;
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);
  async function resend() {
    if (!user?.email || resendState === 'sending' || cooldown > 0) return;
    setResendState('sending');
    const result = await resendConfirmation(user.email);
    setResendState(result.ok ? 'sent' : 'error');
    // Providers rate-limit hard; a minute between sends keeps the mail flowing.
    if (result.ok) setCooldown(60);
  }

  return (
    <div className="cn-shell">
      <div className="cn-app">
        <header className="cn-top">
          <BrandMark size={34} />
          <div className="cn-top-title">
            <b>{title}</b>
            <small>{displayName || user?.email || 'Your Litecoin account'}</small>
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

        {needsVerification && (
          <div className="cn-card tight" style={{ marginBottom: 14, borderColor: 'rgba(245,158,11,.4)' }}>
            <div className="cn-row" style={{ border: 0, padding: 0, alignItems: 'flex-start' }}>
              <span className="cn-row-main">
                <b>Confirm your email to start mining</b>
                <small>
                  {resendState === 'sent'
                    ? 'Confirmation email sent — open the link, then come back.'
                    : `We sent a link to ${user?.email}. Buying a plan and withdrawing need a confirmed address.`}
                  {resendState === 'error' ? ' The email could not be sent just now; try again in a minute.' : ''}
                </small>
              </span>
              <button className="cn-act" style={{ padding: '9px 12px', whiteSpace: 'nowrap' }} onClick={() => void resend()} disabled={resendState === 'sending'}>
                {resendState === 'sending' ? 'Sending…' : cooldown > 0 ? `Retry in ${cooldown}s` : 'Resend'}
              </button>
            </div>
          </div>
        )}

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
        {tab === 'deposit' && <Deposit onTab={onTab} />}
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
