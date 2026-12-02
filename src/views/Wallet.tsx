import { Clock, FileText, Lock, ShieldCheck, Wallet as WalletIcon } from 'lucide-react';
import { Badge, EmptyState, KeyValue, Panel } from '../components/ui';

export default function Wallet() {
  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '76ch' }}>
          A wallet this platform would show you is only as real as its ledger. The immutable ledger is live on the
          production database, but no rewards have posted — no mining pool is connected. So the balances below are
          the honest ones: <b>zero entries, zero funds</b> — and no action button that pretends otherwise.
        </p>
        <Badge tone="warn">no ledger activity</Badge>
      </div>

      <div className="grid-4">
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Available</span><Lock size={14} className="muted" /></div>
          <strong className="stat-value num">0 LTC</strong><div className="stat-bottom"><span className="stat-detail">no wallet provisioned</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Pending</span></div>
          <strong className="stat-value num">0 LTC</strong><div className="stat-bottom"><span className="stat-detail">awaiting confirmations</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Locked (security delay)</span></div>
          <strong className="stat-value num">0 LTC</strong><div className="stat-bottom"><span className="stat-detail">24h published policy</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Lifetime rewards</span></div>
          <strong className="stat-value num">0 LTC</strong><div className="stat-bottom"><span className="stat-detail">ledger-backed only</span></div></div>
      </div>

      <Panel title="Transaction history" sub="Deposits, reward credits, withdrawals — every line double-entry recorded"
        action={<FileText size={15} className="muted" />}>
        <EmptyState
          title="No transactions"
          desc="When the wallet goes live, every movement posts through the immutable ledger: deposit confirmations counted against the required depth, reward credits tied to pool distribution events, and withdrawals tracked from request to chain confirmation. Statements export as CSV (and PDF when the reporting service connects) — the export tooling exists; there is simply nothing true to export yet."
        />
      </Panel>

      <div className="grid-2">
        <Panel title="Security policy" sub="Published now, enforced from day one" action={<ShieldCheck size={15} className="muted" />}>
          <div className="rule-row" style={{ borderTop: 0 }}>
            <Clock size={15} className="accent" />
            <div className="rule-body"><b>24-hour withdrawal security delay</b><p>Any withdrawal to a new address is held for 24 hours and can be cancelled by you during the window.</p></div>
          </div>
          <div className="rule-row">
            <Lock size={15} className="accent" />
            <div className="rule-body"><b>Address whitelisting</b><p>Withdrawals go only to addresses you added and verified through a challenge-response flow.</p></div>
          </div>
          <div className="rule-row">
            <ShieldCheck size={15} className="accent" />
            <div className="rule-body"><b>Immutable audit trail</b><p>Ledger tables carry before-update/delete triggers that reject mutation; corrections post as balanced reversing entries.</p></div>
          </div>
        </Panel>
        <Panel title="Current state" sub="Measured facts about this deployment">
          <KeyValue k="Wallet accounts provisioned" v={<span className="num">0</span>} />
          <KeyValue k="Ledger entries" v={<span className="num">0</span>} />
          <KeyValue k="Saved addresses" v={<span className="num">0</span>} />
          <KeyValue k="Payment provider" v={<Badge tone="bad">not connected</Badge>} />
          <KeyValue k="Database (ledger host)" v={<Badge tone="warn">provisioning blocked</Badge>} />
          <div className="methodology mt-16" style={{ fontSize: 11.8 }}>
            No deposits are accepted anywhere on this platform right now. If any page or message ever asks you to
            send funds to SilverHash before the status page shows the payment provider as connected, it is not us.
          </div>
        </Panel>
      </div>
    </div>
  );
}