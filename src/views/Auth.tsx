// Account pages: sign in, create account, password recovery.
// Real authentication against the platform database — no demo accounts,
// no pre-approved sessions. When the deployment lacks Supabase credentials
// every page says so honestly instead of pretending.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  resendConfirmation, requestPasswordReset, signInWithPassword,
  signUpWithEmail, updatePassword,
} from '../engine/auth';

const MIN_PASSWORD = 8;

function AuthShell({ title, sub, children, foot }: { title: string; sub: ReactNode; children?: ReactNode; foot?: ReactNode }) {
  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <a className="auth-brand" href="#/" aria-label="SilverHash home">
          <span className="brand-mark">Ł</span>
          <span className="brand-word">SILVER<span>HASH</span></span>
        </a>
        <div className="panel">
          <div className="panel-body auth-body">
            <h1 className="auth-title">{title}</h1>
            <p className="auth-sub">{sub}</p>
            {children}
          </div>
        </div>
        {foot && <p className="auth-foot">{foot}</p>}
      </div>
    </div>
  );
}

function NotConfigured() {
  return (
    <AuthShell
      title="Accounts not configured"
      sub="This deployment has no platform database credentials, so accounts cannot exist here. Nothing is simulated — configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable sign-in."
      foot={<a href="#/">Back to the public site</a>}
    />
  );
}

interface ViewProps { onDone: () => void; configured: boolean; }

/* ------------------------------------------------------------------ */

export function LoginView({ onDone, configured, banner }: ViewProps & { banner?: boolean }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsResend, setNeedsResend] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => setResendCooldown((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);
  if (!configured) return <NotConfigured />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    setBusy(true); setError(null);
    const r = await signInWithPassword(email, password);
    setBusy(false);
    if (r.ok) onDone(); else { setError(r.error); setNeedsResend(Boolean(r.error?.toLowerCase().includes('not confirmed'))); }
  };

  const resend = async () => {
    if (!email.trim() || resendBusy || resendCooldown > 0) return;
    setResendBusy(true);
    const result = await resendConfirmation(email);
    setResendBusy(false);
    if (result.ok) {
      setError('Confirmation email sent. Check your inbox and spam folder.');
      setResendCooldown(60);
      setNeedsResend(false);
    } else {
      setError(result.error);
    }
  };

  return (
    <AuthShell
      title="Sign in"
      sub="Access your SilverHash console."
      foot={<>New here? <a href="#/signup">Create an account</a></>}
    >
      {banner && <div className="auth-ok" role="status">Email confirmed — your account is active. Welcome.</div>}
      <form onSubmit={submit} className="auth-form" noValidate>
        <div className="auth-field">
          <label htmlFor="login-email">Email</label>
          <input id="login-email" className="auth-input" type="email" autoComplete="email"
            value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
        <div className="auth-field">
          <label htmlFor="login-password">Password</label>
          <input id="login-password" className="auth-input" type="password" autoComplete="current-password"
            value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" />
        </div>
        {error && <div className="auth-error" role="alert">{error}</div>}
        {needsResend && (
          <button className="btn secondary block" type="button" onClick={() => void resend()} disabled={resendBusy || resendCooldown > 0 || !email.trim()}>
            {resendBusy ? 'Sending…' : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend confirmation email'}
          </button>
        )}
        <button className="btn primary block" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <div className="auth-links">
        <a href="#/forgot">Forgot password?</a>
        <a href="#/signup">Create account</a>
      </div>
    </AuthShell>
  );
}

/* ------------------------------------------------------------------ */

export function SignupView({ onDone, configured }: ViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => setResendCooldown((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);
  if (!configured) return <NotConfigured />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const mail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { setError('Enter a valid email address.'); return; }
    if (password.length < MIN_PASSWORD) { setError(`Password must be at least ${MIN_PASSWORD} characters.`); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true); setError(null);
    const r = await signUpWithEmail(mail, password, name);
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    if (r.needsConfirmation) setSentTo(mail);
    else onDone();
  };

  const resend = async () => {
    if (!sentTo || resendBusy || resendCooldown > 0) return;
    setResendBusy(true); setResendMsg(null);
    const r = await resendConfirmation(sentTo);
    setResendBusy(false);
    setResendMsg(r.ok ? 'Confirmation email sent again — check your inbox (and spam folder).' : r.error);
    if (r.ok) setResendCooldown(60);
  };

  if (sentTo) {
    return (
      <AuthShell
        title="Confirm your email"
        sub={<>We sent a confirmation link to <b>{sentTo}</b>. Open it to activate the account — the link points to this website, never to a local address.</>}
        foot={<a href="#/login">Back to sign in</a>}
      >
        <div className="auth-ok" role="status">
          Check your inbox. It can take up to a minute to arrive; check the spam folder if you do not see it.
        </div>
        <div className="auth-note">
          Did not get it? You can request another confirmation email below. Provider rate limits apply, so
          repeated requests within a short window may be delayed.
        </div>
        {resendMsg && <div className="auth-error" role="status">{resendMsg}</div>}
        <button className="btn secondary block" type="button" onClick={resend} disabled={resendBusy || resendCooldown > 0}>
          {resendBusy ? 'Sending…' : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend confirmation email'}
        </button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      sub="Email and password only. Your account is activated after you confirm the email we send — no account exists before that, and none is simulated here."
      foot={<>Already registered? <a href="#/login">Sign in</a></>}
    >
      <form onSubmit={submit} className="auth-form" noValidate>
        <div className="auth-field">
          <label htmlFor="su-name">Display name <span className="auth-opt">(optional)</span></label>
          <input id="su-name" className="auth-input" type="text" autoComplete="nickname"
            value={name} onChange={e => setName(e.target.value)} placeholder="How we address you" />
        </div>
        <div className="auth-field">
          <label htmlFor="su-email">Email</label>
          <input id="su-email" className="auth-input" type="email" autoComplete="email"
            value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
        <div className="auth-field">
          <label htmlFor="su-password">Password</label>
          <input id="su-password" className="auth-input" type="password" autoComplete="new-password"
            value={password} onChange={e => setPassword(e.target.value)} placeholder={`At least ${MIN_PASSWORD} characters`} />
        </div>
        <div className="auth-field">
          <label htmlFor="su-confirm">Confirm password</label>
          <input id="su-confirm" className="auth-input" type="password" autoComplete="new-password"
            value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Repeat the password" />
        </div>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="btn primary block" type="submit" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <div className="auth-note">
        We store your email, display name and a password hash (managed by the authentication provider — we never
        see the plain password). No personal or financial data is collected until verified services go live.
      </div>
    </AuthShell>
  );
}

/* ------------------------------------------------------------------ */

export function ForgotView({ configured }: ViewProps) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  if (!configured) return <NotConfigured />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const mail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { setError('Enter a valid email address.'); return; }
    setBusy(true); setError(null);
    const r = await requestPasswordReset(mail);
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setSentTo(mail);
  };

  if (sentTo) {
    return (
      <AuthShell
        title="Check your email"
        sub="If an account exists for that address, a password-reset link is on its way. For security the link expires quickly and must be opened in the same browser that requested it."
        foot={<a href="#/login">Back to sign in</a>}
      >
        <div className="auth-ok" role="status">Reset email sent to {sentTo}.</div>
        <div className="auth-note">
          Nothing arrived? Check the spam folder, and remember the platform mail provider rate-limits sends —
          wait a few minutes before requesting again.
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      sub="Enter your account email and we will send a recovery link to this website."
      foot={<>Remembered it? <a href="#/login">Sign in</a></>}
    >
      <form onSubmit={submit} className="auth-form" noValidate>
        <div className="auth-field">
          <label htmlFor="fp-email">Email</label>
          <input id="fp-email" className="auth-input" type="email" autoComplete="email"
            value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="btn primary block" type="submit" disabled={busy}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
    </AuthShell>
  );
}

/* ------------------------------------------------------------------ */

export function ResetView({ onDone, configured, hasSession }: ViewProps & { hasSession: boolean }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  if (!configured) return <NotConfigured />;

  if (!hasSession && !done) {
    return (
      <AuthShell
        title="Reset link required"
        sub="This screen needs the recovery session created by your reset email. Open the link from that email — in the same browser where you requested the reset — or request a new link."
        foot={<a href="#/forgot">Request a new reset link</a>}
      >
        <div className="auth-error" role="alert">No recovery session found on this device.</div>
      </AuthShell>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) { setError(`Password must be at least ${MIN_PASSWORD} characters.`); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true); setError(null);
    const r = await updatePassword(password);
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setDone(true);
    setTimeout(onDone, 900);
  };

  return (
    <AuthShell
      title="Choose a new password"
      sub="You are signed in through the recovery link. Set a new password to finish."
      foot={<a href="#/">Back to the public site</a>}
    >
      {done ? (
        <div className="auth-ok" role="status">Password updated — taking you to your console…</div>
      ) : (
        <form onSubmit={submit} className="auth-form" noValidate>
          <div className="auth-field">
            <label htmlFor="rp-password">New password</label>
            <input id="rp-password" className="auth-input" type="password" autoComplete="new-password"
              value={password} onChange={e => setPassword(e.target.value)} placeholder={`At least ${MIN_PASSWORD} characters`} />
          </div>
          <div className="auth-field">
            <label htmlFor="rp-confirm">Confirm new password</label>
            <input id="rp-confirm" className="auth-input" type="password" autoComplete="new-password"
              value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Repeat the new password" />
          </div>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="btn primary block" type="submit" disabled={busy}>
            {busy ? 'Updating…' : 'Update password'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
