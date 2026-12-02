import { Clock, FileText, Lock, ShieldCheck, Wallet as WalletIcon } from 'lucide-react';
import { Badge, EmptyState, KeyValue, Panel } from '../components/ui';

export default function Wallet() {
  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '76ch' }}>
          Your Litecoin wallet will show available funds, pending rewards and completed transactions here. No wallet balance or mining reward has been recorded on this account yet.
        </p>
        <Badge tone="warn">No transactions yet</Badge>
      </div>

      <div className="grid-4">
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Available</span><Lock size={14} className="muted" /></div>
          <strong className="stat-value num">0 LTC</strong><div className="stat-bottom"><span className="stat-detail">Wallet not active</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Pending</span></div>
          <strong className="stat-value num">0 LTC</strong><div className="stat-bottom"><span className="stat-detail">Nothing pending</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Locked (security delay)</span></div>
          <strong className="stat-value num">0 LTC</strong><div className="stat-bottom"><span className="stat-detail">Security hold</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Lifetime rewards</span></div>
          <strong className="stat-value num">0 LTC</strong><div className="stat-bottom"><span className="stat-detail">Confirmed rewards only</span></div></div>
      </div>

      <Panel title="Transaction history" sub="Your deposits, mining rewards and withdrawals will be listed here."
        action={<FileText size={15} className="muted" />}>
        <EmptyState
          title="No transactions"
          desc="Your transaction history is empty. Once wallet services are enabled, confirmed deposits, rewards and withdrawals will appear here."
        />
      </Panel>

      <div className="grid-2">
        <Panel title="Wallet security" sub="How your funds and withdrawal requests will be protected" action={<ShieldCheck size={15} className="muted" />}>
          <div className="rule-row" style={{ borderTop: 0 }}>
            <Clock size={15} className="accent" />
            <div className="rule-body"><b>24-hour withdrawal hold</b><p>Withdrawals to a newly added address will be held for 24 hours. You can cancel a request during this period.</p></div>
          </div>
          <div className="rule-row">
            <Lock size={15} className="accent" />
            <div className="rule-body"><b>Approved withdrawal addresses</b><p>Withdrawals will only be sent to addresses you have added and verified.</p></div>
          </div>
          <div className="rule-row">
            <ShieldCheck size={15} className="accent" />
            <div className="rule-body"><b>Protected transaction history</b><p>Transaction records are protected so account history cannot be silently changed.</p></div>
          </div>
        </Panel>
        <Panel title="Wallet availability" sub="Current account setup">
          <KeyValue k="Wallet accounts" v={<span className="num">0</span>} />
          <KeyValue k="Recorded transactions" v={<span className="num">0</span>} />
          <KeyValue k="Saved addresses" v={<span className="num">0</span>} />
          <KeyValue k="Payments" v={<Badge tone="bad">Not available yet</Badge>} />
          <KeyValue k="Wallet service" v={<Badge tone="warn">Not available yet</Badge>} />
          <div className="methodology mt-16" style={{ fontSize: 11.8 }}>
            Deposits and withdrawals are not available yet. Do not send Litecoin to an address claiming to belong to SilverHash.
          </div>
        </Panel>
      </div>
    </div>
  );
}