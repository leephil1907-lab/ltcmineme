import { Badge, EmptyState, KeyValue, Panel } from '../components/ui';
import { DISCLOSURES } from '../engine/policy';

const RECORD_FIELDS = [
  ['Pool identity', 'The exact pool endpoint your capacity submits to, with its operator and location.'],
  ['Worker identity', 'Worker ID and configuration actually used by your allocated capacity.'],
  ['Pool-side hashrate', 'Measured submissions attributed to your allocation — not contractual promises.'],
  ['Share acceptance', 'Accepted vs rejected shares with the acceptance ratio, measured over the reporting window.'],
  ['Uptime', 'Measured availability of your allocated capacity, with incident notes.'],
  ['Distributions', 'Every reward event with date, amount and the blockchain transaction that carried it.'],
  ['Transaction references', 'Chain txIDs that verify each distribution — displayed as verified only after matching against synchronized node data.'],
  ['Facility assignment', 'The registry-listed facility hosting your capacity, with its verification status.'],
];

export default function ProofMining() {
  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '76ch' }}>
          Proof of Mining is the platform's answer to "how do we know it's real?" The standard is strict:
          <b> nothing is marked verified unless a synchronized chain node confirms it</b>. Today that number is
          zero — and it is shown as zero, not decorated.
        </p>
        <span className="row" style={{ gap: 8 }}>
          <Badge tone="good">methodology published</Badge>
          <Badge tone="warn">chain adapter pending</Badge>
        </span>
      </div>

      <div className="grid-3">
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Chain-verified references</span></div>
          <strong className="stat-value num">0</strong><div className="stat-bottom"><span className="stat-detail">no contracts in production</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Published proof records</span></div>
          <strong className="stat-value num">0</strong><div className="stat-bottom"><span className="stat-detail">awaiting live capacity</span></div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">Proof audits passed</span></div>
          <strong className="stat-value num">0</strong><div className="stat-bottom"><span className="stat-detail">audit program not yet running</span></div></div>
      </div>

      <Panel title="Transparency board" sub="Public by design — customer identities are never exposed here"
        action={<Badge tone="info">zero-state, honestly</Badge>}>
        <EmptyState
          title="No production capacity to prove"
          desc="The board publishes, per contract: pool identity, worker records, measured hashrate, share acceptance, uptime, distributions and their chain transaction references — plus aggregate facility-level figures. With no contracts in production there is nothing to publish, so the board states exactly that. When capacity goes live, this page becomes the public evidence layer; explorers and public APIs feed context, but 'verified' status requires matching against a synchronized Litecoin node we operate."
        />
      </Panel>

      <div className="grid-2">
        <Panel title="What a proof record contains" sub="Field-level specification">
          {RECORD_FIELDS.map(([k, v]) => (
            <KeyValue key={k} k={k} v={<span className="muted" style={{ fontSize: 11.8, textAlign: 'right' }}>{v}</span>} />
          ))}
        </Panel>
        <Panel title="Verification standard" sub="How a reference earns the word 'verified'">
          <ul className="check-list">
            <li>The transaction exists on Litecoin mainnet at the referenced height</li>
            <li>Output amount matches the ledger-recorded distribution exactly</li>
            <li>Recipient address matches the customer's whitelisted or reward address</li>
            <li>Verification runs against a synchronized node — public explorer agreement is supporting evidence, not the standard</li>
            <li>Failed or absent matches display as <b>unverified</b> with the reason, never silently dropped</li>
          </ul>
          <div className="methodology mt-16" style={{ fontSize: 11.8 }}>{DISCLOSURES.facilities}</div>
        </Panel>
      </div>
    </div>
  );
}