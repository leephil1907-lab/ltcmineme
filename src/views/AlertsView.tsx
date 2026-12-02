import { BellRing, Info, Mail, Send } from 'lucide-react';
import { Badge, Panel } from '../components/ui';
import { ALERT_RULE_CATALOG } from '../engine';

const CHANNELS: { icon: React.ReactNode; name: string; state: string; tone: 'warn' | 'bad'; detail: string }[] = [
  { icon: <BellRing size={15} />, name: 'In-app (site)', state: 'needs accounts', tone: 'warn', detail: 'Delivery renders in the console topbar; requires authenticated sessions.' },
  { icon: <Mail size={15} />, name: 'Email', state: 'provider pending', tone: 'bad', detail: 'Requires a transactional email provider with DNS, SPF/DKIM and a sending policy.' },
  { icon: <Send size={15} />, name: 'Telegram', state: 'bot pending', tone: 'bad', detail: 'Requires a verified bot token and opt-in chat IDs from each user.' },
];

export default function AlertsView() {
  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '76ch' }}>
          The alert catalog below is the platform's published commitment about <b>what</b> it will notify you
          about. Per-user enablement and channel choices are stored with your account once accounts exist —
          until then, this page shows the catalog and the real delivery state. It offers no test buttons,
          because a test that delivers nothing would be theatre.
        </p>
        <Badge tone="warn">delivery not connected</Badge>
      </div>

      <Panel title="Alert catalog" sub="Nine rule classes covering operations, money and security">
        <div>
          {ALERT_RULE_CATALOG.map((r, i) => (
            <div className="rule-row" key={r.id} style={{ borderTop: i === 0 ? 0 : undefined }}>
              <span className="led" />
              <div className="rule-body"><b>{r.label}</b><p>{r.description}</p></div>
              <Badge tone="neutral">activation pending</Badge>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid-2">
        <Panel title="Delivery channels" sub="What is connected right now — measured, not assumed">
          {CHANNELS.map((ch, i) => (
            <div className="rule-row" key={ch.name} style={{ borderTop: i === 0 ? 0 : undefined }}>
              <span className="muted">{ch.icon}</span>
              <div className="rule-body"><b>{ch.name}</b><p>{ch.detail}</p></div>
              <Badge tone={ch.tone}>{ch.state}</Badge>
            </div>
          ))}
        </Panel>
        <Panel title="Security events" sub="Always-on in production, regardless of preferences">
          <div className="methodology" style={{ fontSize: 12.3 }}>
            Sign-in from new devices, key rotations, withdrawal-address changes and abnormal payout patterns will
            be reported no matter how alert preferences are set. In production these events also write to the
            immutable audit ledger and can freeze pending withdrawals until review clears them.
          </div>
          <div className="row mt-16" style={{ gap: 8 }}>
            <Info size={14} className="muted" />
            <span className="muted" style={{ fontSize: 11.8 }}>Rule storage is not connected yet — the catalog above is versioned policy. Saved rules arrive with the alert-delivery provider.</span>
          </div>
        </Panel>
      </div>
    </div>
  );
}