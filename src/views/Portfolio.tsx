import { PieChart, TrendingUp } from 'lucide-react';
import { Badge, EmptyState, KeyValue, Panel } from '../components/ui';

export default function Portfolio() {
  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '76ch' }}>
          Your mining overview brings together <b>your active plans and rewards</b>. No plans have been
          purchased yet, so the true figures are below — zeros, not samples.
        </p>
        <Badge tone="warn">No active plans</Badge>
      </div>

      <div className="grid-4">
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Active plans</span></div>
          <strong className="stat-value num">0</strong><div className="stat-bottom"><span className="stat-detail">measured, not sampled</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Allocated hashrate</span></div>
          <strong className="stat-value num">0 H/s</strong><div className="stat-bottom"><span className="stat-detail">Mining not started</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Capital deployed</span></div>
          <strong className="stat-value num">$0.00</strong><div className="stat-bottom"><span className="stat-detail">No plans purchased</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Projected daily LTC</span></div>
          <strong className="stat-value num">—</strong><div className="stat-bottom"><span className="stat-detail">needs live pool data</span></div></div>
      </div>

      <Panel title="Your mining performance" sub="Your active mining plans and their performance" action={<PieChart size={15} className="muted" />}>
        <EmptyState
          title="No active plans yet"
          desc="When you activate a mining plan, this page will show its mining power, progress, reward history and renewal date. All figures will come from your account activity."
        />
        <div className="hr" />
        <KeyValue k="Allocation visualisation" v={<span className="muted">Shown when a plan is active</span>} />
        <KeyValue k="Health & efficiency ranking" v={<span className="muted">Shown when mining begins</span>} />
        <KeyValue k="Expiration calendar" v={<span className="muted">ready — awaits contract data</span>} />
        <KeyValue k="Growth history" v={<span className="muted">Shown when rewards are recorded</span>} />
      </Panel>

      <Panel title="What activates this page" sub="The dependency chain, in order">
        <div className="rule-row" style={{ borderTop: 0 }}>
          <span className="led" />
          <div className="rule-body"><b>1 · Account setup</b><p>Your account keeps your plan details and activity in one place.</p></div>
          <Badge tone="good">applied</Badge>
        </div>
        <div className="rule-row">
          <span className="led" />
          <div className="rule-body"><b>2 · Mining activity</b><p>When mining is available, measured mining power and reward information will appear here.</p></div>
          <Badge tone="warn">not configured</Badge>
        </div>
        <div className="rule-row">
          <span className="led" />
          <div className="rule-body"><b>3 · Your rewards</b><p>Confirmed rewards and account transactions will be added to your history as they occur.</p></div>
          <Badge tone="warn">not configured</Badge>
        </div>
      </Panel>

      <Panel title="Plan ahead" sub="Model a hypothetical allocation without buying anything">
        <div className="row wrap" style={{ gap: 10 }}>
          <a className="btn ghost sm" href="#/app/strategy"><TrendingUp size={13} /> Compare earnings options</a>
          <a className="btn ghost sm" href="#/app/intelligence">Estimate potential rewards</a>
          <span className="muted" style={{ fontSize: 11.8 }}>Both run on your inputs and live network data — no account required.</span>
        </div>
      </Panel>
    </div>
  );
}