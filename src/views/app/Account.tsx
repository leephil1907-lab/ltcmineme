import { BellRing, ChevronRight, FileText, LifeBuoy, LogOut, Mail, ShieldCheck } from 'lucide-react';
import { ThemeToggle } from '../../components/marketing';
import { latestPlan, useAccountData } from '../../engine/account';
import { formatNumber } from '../../engine';

export default function Account({ onSignOut }: { onSignOut: () => void }) {
  const acct = useAccountData();
  const plan = latestPlan(acct.plans);
  const email = acct.user?.email ?? '—';
  const displayName = typeof acct.user?.user_metadata?.display_name === 'string' ? acct.user.user_metadata.display_name : '—';
  const confirmed = Boolean(acct.user?.email_confirmed_at);

  return (
    <div className="cn-stack">
      <div>
        <h1 className="cn-h1">Account</h1>
        <p className="cn-lede">Your details, your plan and the few things you can change.</p>
      </div>

      <div className="cn-card tight">
        <div className="cn-row" style={{ border: 0, padding: 0 }}>
          <span className="cn-row-icon" style={{ color: 'var(--cyan)' }}>
            {(displayName !== '—' ? displayName[0] : email[0] ?? '?').toUpperCase()}
          </span>
          <span className="cn-row-main">
            <b>{displayName}</b>
            <small>{email}</small>
          </span>
          <span className={`cn-chip ${confirmed ? 'good' : 'warn'}`}>
            {confirmed ? 'Email confirmed' : 'Not confirmed'}
          </span>
        </div>
      </div>

      <div className="cn-card tight">
        <div className="cn-row" style={{ border: 0, padding: 0 }}>
          <span className="cn-row-icon" style={{ color: 'var(--amber)' }}><BellRing size={17} /></span>
          <span className="cn-row-main">
            <b>{plan ? plan.name : 'No plan yet'}</b>
            <small>{plan ? `${formatNumber(plan.hashrate, 2)} ${plan.hashrate_unit}` : 'Pick one on the Plans screen'}</small>
          </span>
        </div>
      </div>

      <div className="cn-card">
        <div className="cn-label" style={{ marginBottom: 6 }}>Security</div>
        <div className="cn-rows">
          <div className="cn-row">
            <span className="cn-row-icon"><Mail size={16} /></span>
            <span className="cn-row-main"><b>Email</b><small>{email}</small></span>
            <span style={{ color: confirmed ? 'var(--emerald)' : 'var(--amber)', fontSize: 12 }}>
              {confirmed ? 'Confirmed' : 'Pending'}
            </span>
          </div>
          <a className="cn-row" href="#/forgot">
            <span className="cn-row-icon"><ShieldCheck size={16} /></span>
            <span className="cn-row-main"><b>Password</b><small>Send a reset link to your email</small></span>
            <ChevronRight size={16} className="muted" />
          </a>
          <div className="cn-row">
            <span className="cn-row-icon"><ShieldCheck size={16} /></span>
            <span className="cn-row-main"><b>Appearance</b><small>Light or dark</small></span>
            <ThemeToggle />
          </div>
        </div>
      </div>

      <div className="cn-card">
        <div className="cn-label" style={{ marginBottom: 6 }}>Help</div>
        <div className="cn-rows">
          <a className="cn-row" href="/support">
            <span className="cn-row-icon"><LifeBuoy size={16} /></span>
            <span className="cn-row-main"><b>Support</b><small>Questions about plans or payouts</small></span>
            <ChevronRight size={16} className="muted" />
          </a>
          <a className="cn-row" href="/legal">
            <span className="cn-row-icon"><FileText size={16} /></span>
            <span className="cn-row-main"><b>Terms and privacy</b><small>What you agree to, and what we do with your data</small></span>
            <ChevronRight size={16} className="muted" />
          </a>
        </div>
      </div>

      <button className="cn-act" style={{ width: '100%' }} onClick={onSignOut}>
        <LogOut size={16} /> Sign out
      </button>
    </div>
  );
}
