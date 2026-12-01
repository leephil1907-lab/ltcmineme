import { Badge, EmptyState, Panel } from '../components/ui';
import { DISCLOSURES } from '../engine/policy';

const CRITERIA = [
  ['Ownership or lease evidence', 'Documented proof that the operator controls the site and the machines deployed there.'],
  ['Physical verification', 'On-site (or supervised remote) inspection of the declared capacity, serialised where possible.'],
  ['Energy contract check', 'Verified power agreement at the declared capacity and tariff band.'],
  ['90-day uptime observation', 'Independently measured availability before any operational status is granted.'],
  ['Cooling & infrastructure audit', 'Electrical redundancy, cooling design and fire suppression reviewed against insurance requirements.'],
];

export default function Facilities() {
  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '76ch' }}>
          The facility registry exists so customers can see <b>where their hashrate physically lives</b>. The rule
          is absolute: a facility appears here as operational only after every criterion below is independently
          verified. {DISCLOSURES.facilities}
        </p>
        <Badge tone="warn">0 facilities published</Badge>
      </div>

      <Panel title="Registry status" sub="Current, measured state of the public registry">
        <EmptyState
          title="No facilities published"
          desc="This deployment has no verified facilities — and therefore no map pins, no capacity figures and no photography claiming to show infrastructure. Earlier interface drafts included illustrative facility imagery; that was removed, because a picture of a mining hall is not evidence that SilverHash owns or operates it. When real facilities complete verification, each is published with its region, verified capacity, equipment inventory, commissioned date, uptime record and verification date — and only then does it appear on the interactive map."
        />
        <div className="hr" />
        <div className="grid-3">
          <div><span className="eyebrow">Published</span><div className="num" style={{ fontSize: 22 }}>0</div></div>
          <div><span className="eyebrow">Under verification</span><div className="num" style={{ fontSize: 22 }}>0</div></div>
          <div><span className="eyebrow">Rejected / withdrawn</span><div className="num" style={{ fontSize: 22 }}>0</div></div>
        </div>
      </Panel>

      <div className="grid-2">
        <Panel title="Publication criteria" sub="All five must pass — no exceptions, no 'coming soon' pins">
          {CRITERIA.map(([k, v], i) => (
            <div className="rule-row" key={k} style={{ borderTop: i === 0 ? 0 : undefined }}>
              <span className="num muted" style={{ width: 22 }}>{String(i + 1).padStart(2, '0')}</span>
              <div className="rule-body"><b>{k}</b><p>{v}</p></div>
            </div>
          ))}
        </Panel>
        <Panel title="Why this matters" sub="The industry norm this page exists to break">
          <div className="methodology" style={{ fontSize: 12.3 }}>
            Cloud-mining marketing is full of stock photography, rented server-room tours and "facilities" that
            are spreadsheets. SilverHash takes the opposite position: the registry starts at zero and climbs only
            with evidence. If a facility fails verification, its status changes publicly and contracts allocated
            there are flagged for migration. If the platform ever cannot evidence a facility, the facility does
            not exist as far as this product is concerned.
          </div>
          <div className="row mt-16" style={{ gap: 8 }}>
            <Badge tone="info">policy v1</Badge>
            <a className="btn ghost sm" href="#/app/proof">Proof of Mining standard</a>
          </div>
        </Panel>
      </div>
    </div>
  );
}