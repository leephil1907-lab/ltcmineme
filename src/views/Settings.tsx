import { Database, MonitorSmartphone, PlugZap, ShieldCheck, UserRound } from 'lucide-react';
import { LiveTag } from '../components/LiveTag';
import { Badge, KeyValue, Panel } from '../components/ui';
import { catalogConfig } from '../engine/catalog';
import type { FeedState } from '../engine/live';
import { useChainStats, useLtcMarket, usePriceHistory } from '../engine/live';

export default function SettingsView() {
  const market = useLtcMarket();
  const chain = useChainStats();
  const history = usePriceHistory(90);
  const cfg = catalogConfig();

  const feeds: { name: string; feed: FeedState<unknown>; source?: string }[] = [
    { name: 'Market data (LTC price, volume, cap)', feed: market, source: market.data?.source },
    { name: 'Chain data (height, difficulty, hashrate, mempool)', feed: chain, source: chain.data?.source },
    { name: 'Price history (90d chart)', feed: history, source: 'CoinGecko' },
  ];

  return (
    <div className="stack">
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
            <div className="rule-body"><b>Database & ledger</b><p>Core + immutable-ledger migrations written; Supabase project provisioning blocked on a platform quota issue.</p></div>
            <Badge tone="bad">blocked</Badge>
          </div>
          <div className="rule-row">
            <UserRound size={15} className="muted" />
            <div className="rule-body"><b>Authentication</b><p>Accounts, sessions and 2FA activate with the database gate. No account exists in this build.</p></div>
            <Badge tone="warn">pending</Badge>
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
        <Panel title="Account" sub="Current state" action={<UserRound size={15} className="muted" />}>
          <KeyValue k="Accounts provisioned" v={<span className="num">0</span>} />
          <KeyValue k="Sign-in" v={<Badge tone="warn">not available yet</Badge>} />
          <KeyValue k="Two-factor authentication" v={<Badge tone="warn">ships with accounts</Badge>} />
          <div className="methodology mt-16" style={{ fontSize: 11.8 }}>
            This build collects no personal data. When accounts launch, profile persistence, session management
            and recovery run through the platform database with the security policies published in the Wallet view.
          </div>
        </Panel>
        <Panel title="Appearance & privacy" sub="What this interface stores" action={<MonitorSmartphone size={15} className="muted" />}>
          <KeyValue k="Theme" v="Dark terminal" />
          <KeyValue k="Motion" v="Follows OS reduced-motion setting" />
          <KeyValue k="Browser storage" v={<span className="muted" style={{ fontSize: 11.5, textAlign: 'right' }}>Public feed cache only (<span className="mono">sh.feed.*</span> in localStorage) so repeat visits show the last real values with their age</span>} />
          <KeyValue k="Cookies / tracking" v={<span className="num">none</span>} />
          <div className="row mt-16" style={{ gap: 9 }}>
            <ShieldCheck size={15} className="muted" />
            <span className="panel-sub" style={{ margin: 0 }}>Production data handling, retention and export rights will be published in the privacy center before any customer data is collected.</span>
          </div>
        </Panel>
      </div>
    </div>
  );
}