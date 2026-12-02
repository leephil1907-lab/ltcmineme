import { useState } from 'react';
import { Database, LogOut, MailCheck, MonitorSmartphone, PlugZap, Save, ShieldCheck, UserRound } from 'lucide-react';
import { LiveTag } from '../components/LiveTag';
import { Badge, KeyValue, Panel } from '../components/ui';
import { catalogConfig } from '../engine/catalog';
import { resendConfirmation, updateDisplayName, useAuthState } from '../engine/auth';
import type { FeedState } from '../engine/live';
import { useChainStats, useLtcMarket, usePriceHistory } from '../engine/live';

export default function SettingsView() {
  const market = useLtcMarket();
  const chain = useChainStats();
  const history = usePriceHistory(90);
  const cfg = catalogConfig();
  const { user } = useAuthState();
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [nameMsg, setNameMsg] = useState<string | null>(null);
  const [nameBusy, setNameBusy] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [resendBusy, setResendBusy] = useState(false);

  const feeds: { name: string; feed: FeedState<unknown>; source?: string }[] = [
    { name: 'Market data (LTC price, volume, cap)', feed: market, source: market.data?.source },
    { name: 'Chain data (height, difficulty, hashrate, mempool)', feed: chain, source: chain.data?.source },
    { name: 'Price history (90d chart)', feed: history, source: 'CoinGecko' },
  ];

  const confirmed = Boolean(user?.email_confirmed_at);
  const metaName = typeof user?.user_metadata?.display_name === 'string' ? (user.user_metadata.display_name as string) : '';

  const saveName = async () => {
    setNameBusy(true); setNameMsg(null);
    const r = await updateDisplayName(displayName ?? '');
    setNameBusy(false);
    setNameMsg(r.ok ? 'Display name saved.' : r.error);
  };

  const resend = async () => {
    if (!user?.email) return;
    setResendBusy(true); setResendMsg(null);
    const r = await resendConfirmation(user.email);
    setResendBusy(false);
    setResendMsg(r.ok ? 'Confirmation email sent — check your inbox and spam folder.' : r.error);
  };

  return (
    <div className="stack">
      <Panel title="Account" sub="Your signed-in identity — real session data from the authentication provider"
        action={<UserRound size={15} className="muted" />}>
        {user ? (
          <>
            <KeyValue k="Email" v={user.email ?? '—'} />
            <KeyValue k="Email confirmed" v={confirmed
              ? <Badge tone="good">confirmed{user.email_confirmed_at ? ` · ${new Date(user.email_confirmed_at).toLocaleDateString()}` : ''}</Badge>
              : <Badge tone="warn">pending</Badge>} />
            <KeyValue k="Session" v={<span className="muted" style={{ fontSize: 11.5, textAlign: 'right' }}>This browser (localStorage), tokens auto-refreshed</span>} />
            <div className="rule-row mt-16">
              <div className="rule-body">
                <b>Display name</b>
                <p>Shown across the console. Stored in your profile row, editable any time.</p>
              </div>
            </div>
            <div className="row mt-16" style={{ gap: 8 }}>
              <input
                className="auth-input"
                style={{ flex: 1 }}
                type="text"
                value={displayName ?? metaName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Your display name"
                aria-label="Display name"
              />
              <button className="btn secondary sm" type="button" onClick={saveName} disabled={nameBusy}>
                <Save size={13} /> {nameBusy ? 'Saving…' : 'Save'}
              </button>
            </div>
            {nameMsg && <div className={nameMsg.startsWith('Display name saved') ? 'auth-ok mt-16' : 'auth-error mt-16'} role="status">{nameMsg}</div>}
            {!confirmed && (
              <>
                <div className="auth-error mt-16" role="status">
                  This account is not confirmed yet — mining features and any future payouts require a confirmed email.
                </div>
                {resendMsg && <div className="auth-note mt-16">{resendMsg}</div>}
                <button className="btn secondary sm mt-16" type="button" onClick={resend} disabled={resendBusy}>
                  <MailCheck size={13} /> {resendBusy ? 'Sending…' : 'Resend confirmation email'}
                </button>
              </>
            )}
            <div className="methodology mt-16" style={{ fontSize: 11.8 }}>
              Passwords are hashed and managed by the authentication provider — SilverHash never sees or stores them.
              Two-factor authentication is not offered yet; it will be published here when it ships.
            </div>
          </>
        ) : (
          <p className="panel-sub">You are signed out on this device. <a href="#/login">Sign in</a> to manage your account.</p>
        )}
      </Panel>

      <Panel title="Live data integrations" sub="Real status, checked in this session — these feeds are connected right now"
        action={<PlugZap size={15} className="muted" />}>
        {feeds.map((f, i) => (
          <div className="rule-row" key={f.name} style={{ borderTop: i === 0 ? 0 : undefined }}>
            <span className={`led ${f.feed.status === 'live' ? 'on' : ''}`} />
            <div className="rule-body">
              <b>{f.name}</b>
              <p>{f.feed.status === 'live' ? `Connected · ${f.source ?? 'source'} · updating automatically` : f.feed.status === 'connecting' ? 'Connecting…' : f.feed.error ?? 'Failed'}</p>
            </div>
            <LiveTag feed={f.feed} source={f.source} compact />
          </div>
        ))}
        <div className="methodology mt-16" style={{ fontSize: 11.8 }}>
          Sources: Blockchair (chain), CoinPaprika with CoinGecko fallback (market), CoinGecko (history).
          Public free-tier APIs — at production scale these move behind the platform's own cached API so visitor
          count never limits data freshness.
        </div>
      </Panel>

      <Panel title="Platform integrations" sub="Everything else, with its real state">
        <div className="grid-2">
          <div className="rule-row" style={{ borderTop: 0 }}>
            <Database size={15} className="muted" />
            <div className="rule-body"><b>Database & ledger</b><p>All migrations applied to the production database and verified: core schema, immutable double-entry ledger, security indexes, marketplace inventory table and signup profile provisioning. Row-level security enforced; anonymous keys cannot write.</p></div>
            <Badge tone="good">applied</Badge>
          </div>
          <div className="rule-row">
            <UserRound size={15} className="muted" />
            <div className="rule-body"><b>Authentication</b><p>Email + password accounts with confirmation emails, password recovery and managed sessions. Two-factor authentication: not offered yet.</p></div>
            <Badge tone="good">live</Badge>
          </div>
          <div className="rule-row">
            <PlugZap size={15} className="muted" />
            <div className="rule-body"><b>Mining pool API</b><p>Provider and credentials not selected. No pool figures are shown anywhere.</p></div>
            <Badge tone="bad">not configured</Badge>
          </div>
          <div className="rule-row">
            <PlugZap size={15} className="muted" />
            <div className="rule-body"><b>Chain node (RPC)</b><p>Self-hosted synchronized Litecoin Core node for verification-grade data.</p></div>
            <Badge tone="bad">not configured</Badge>
          </div>
          <div className="rule-row">
            <PlugZap size={15} className="muted" />
            <div className="rule-body"><b>Payments & payouts</b><p>Provider, reconciliation and withdrawal processing not connected. No funds actions exist.</p></div>
            <Badge tone="bad">not configured</Badge>
          </div>
          <div className="rule-row">
            <PlugZap size={15} className="muted" />
            <div className="rule-body"><b>Contract inventory DB</b><p>Marketplace reads <span className="mono">market_offers</span> when <span className="mono">VITE_SUPABASE_URL</span> is configured{cfg ? ' — configured' : ' — not configured'}.</p></div>
            <Badge tone={cfg ? 'good' : 'warn'}>{cfg ? 'configured' : 'not configured'}</Badge>
          </div>
        </div>
      </Panel>

      <div className="grid-2">
        <Panel title="Appearance & privacy" sub="What this interface stores" action={<MonitorSmartphone size={15} className="muted" />}>
          <KeyValue k="Theme" v="Dark terminal" />
          <KeyValue k="Motion" v="Follows OS reduced-motion setting" />
          <KeyValue k="Browser storage" v={<span className="muted" style={{ fontSize: 11.5, textAlign: 'right' }}>Public feed cache (<span className="mono">sh.feed.*</span>) and your auth session, in this browser's localStorage</span>} />
          <KeyValue k="Cookies / tracking" v={<span className="num">none</span>} />
          <div className="row mt-16" style={{ gap: 9 }}>
            <ShieldCheck size={15} className="muted" />
            <span className="panel-sub" style={{ margin: 0 }}>Production data handling, retention and export rights will be published in the privacy center before any customer data beyond account credentials is collected.</span>
          </div>
        </Panel>
        <Panel title="Session" sub="Sign-out controls" action={<LogOut size={15} className="muted" />}>
          <p className="panel-sub" style={{ marginTop: 0 }}>
            Signing out clears this browser's session. Your account, profile and any future records remain in the
            database. Confirmation and recovery emails always point to the deployed website — never to a local address.
          </p>
          <div className="row mt-16" style={{ gap: 8 }}>
            <a className="btn ghost sm" href="#/forgot">Reset password by email</a>
          </div>
        </Panel>
      </div>
    </div>
  );
}
