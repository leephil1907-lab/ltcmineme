import { PieChart, TrendingUp } from 'lucide-react';
import { Badge, EmptyState, KeyValue, Panel } from '../components/ui';

export default function Portfolio() {
  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '76ch' }}>
          The portfolio manager aggregates <b>your real contracts</b> from the ledger. No contracts have been
          purchased yet, so the true figures are below — zeros, not samples.
        </p>
        <Badge tone="warn">no contracts held</Badge>
      </div>

      <div className="grid-4">
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Contracts held</span></div>
          <strong className="stat-value num">0</strong><div className="stat-bottom"><span className="stat-detail">measured, not sampled</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Allocated hashrate</span></div>
          <strong className="stat-value num">0 H/s</strong><div className="stat-bottom"><span className="stat-detail">no pool connected</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Capital deployed</span></div>
          <strong className="stat-value num">$0.00</strong><div className="stat-bottom"><span className="stat-detail">no contracts purchased</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Projected daily LTC</span></div>
          <strong className="stat-value num">—</strong><div className="stat-bottom"><span className="stat-detail">needs live pool data</span></div></div>
      </div>

      <Panel title="Allocation & performance" sub="What this page shows once you hold contracts" action={<PieChart size={15} className="muted" />}>
        <EmptyState
          title="No contracts held"
          desc="When inventory and accounts go live, this page renders your actual allocation: hashrate distribution across contracts, diversification by facility and tier, health and efficiency rankings, an expiration calendar with renewal windows, growth history from ledger-confirmed rewards, and reinvestment tracking. Every number traces to a ledger entry."
        />
        <div className="hr" />
        <KeyValue k="Allocation visualisation" v={<span className="muted">ready — awaits contract data</span>} />
        <KeyValue k="Health & efficiency ranking" v={<span className="muted">methodology published (see Proof of Mining)</span>} />
        <KeyValue k="Expiration calendar" v={<span className="muted">ready — awaits contract data</span>} />
        <KeyValue k="Growth history" v={<span className="muted">ledger-derived once rewards post</span>} />
      </Panel>

      <Panel title="What activates this page" sub="The dependency chain, in order">
        <div className="rule-row" style={{ borderTop: 0 }}>
          <span className="led" />
          <div className="rule-body"><b>1 · Database gate</b><p>Production database with core schema + immutable ledger. All migrations applied and verified; row-level security enforced and posting behavior smoke-tested.</p></div>
          <Badge tone="good">applied</Badge>
        </div>
        <div className="rule-row">
          <span className="led" />
          <div className="rule-body"><b>2 · Pool integration</b><p>Verified pool API streams worker-level hashrate and rewards into the ledger.</p></div>
          <Badge tone="warn">not configured</Badge>
        </div>
        <div className="rule-row">
          <span className="led" />
          <div className="rule-body"><b>3 · Accounts</b><p>Sign-up, authentication and contract purchase flow. Nothing can be bought until steps 1–2 exist, because a contract without real capacity behind it would be fiction.</p></div>
          <Badge tone="warn">not configured</Badge>
        </div>
      </Panel>

      <Panel title="Position planning, today" sub="Model a hypothetical allocation without buying anything">
        <div className="row wrap" style={{ gap: 10 }}>
          <a className="btn ghost sm" href="#/app/strategy"><TrendingUp size={13} /> Open Strategy Lab</a>
          <a className="btn ghost sm" href="#/app/intelligence">Open Intelligence Engine</a>
          <span className="muted" style={{ fontSize: 11.8 }}>Both run on your inputs and live network data — no account required.</span>
        </div>
      </Panel>
    </div>
  );
}