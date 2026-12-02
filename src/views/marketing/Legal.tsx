// Legal & policies — the honest middle step. Binding terms cannot be drafted
// against a product that cannot yet take money, so this page states what each
// document will cover, why it is not published, and the disclosures that apply
// today. It is not a substitute for terms, and says so.
import { ArrowRight, FileText, Lock, Scale, ShieldAlert } from 'lucide-react';
import { MLink, RiskNotice, SectionHead, StatusPill, usePageMeta } from '../../components/marketing';

export default function Legal() {
  usePageMeta(
    'Legal & policy status',
    'Which SilverHash legal documents are published, which are not, why, and the risk disclosures that apply today.',
  );

  return (
    <>
      <section className="sh-page-hero">
        <div className="sh-wrap">
          <span className="sh-eyebrow">Legal &amp; policies</span>
          <h1 className="sh-h1">Published policy, and honest gaps</h1>
          <p className="sh-lede">
            A terms of service should describe a contract you can actually enter. No capacity can be
            purchased and no payment can be taken today, so binding documents are held back until
            operations are real. What applies now is disclosed below.
          </p>
          <div className="sh-page-hero-actions">
            <StatusPill tone="pending" label="Risk disclosure published" />
            <StatusPill tone="not-connected" label="Binding terms pending" />
          </div>
        </div>
      </section>

      <section className="sh-band">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Document status"
            title="What exists, and what is next"
            desc="Each document is listed with the scope it will cover, so nothing about this platform is a surprise later."
          />
          <div className="sh-table-wrap">
            <table className="sh-table">
              <thead>
                <tr><th>Document</th><th>Covers</th><th>Status</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td data-label="Document" className="lead">Risk disclosure</td>
                  <td data-label="Covers">Variable returns, loss of value, no guarantee of reward.</td>
                  <td data-label="Status"><StatusPill tone="operational" label="Published" /></td>
                </tr>
                <tr>
                  <td data-label="Document" className="lead">Rewards &amp; loyalty policy</td>
                  <td data-label="Covers">Loyalty thresholds, maintenance discounts, published perks.</td>
                  <td data-label="Status"><StatusPill tone="operational" label="Published" /></td>
                </tr>
                <tr>
                  <td data-label="Document" className="lead">Terms of service</td>
                  <td data-label="Covers">Contract formation, term, renewals, termination, liability.</td>
                  <td data-label="Status"><StatusPill tone="pending" label="Pending — no contracts can form" /></td>
                </tr>
                <tr>
                  <td data-label="Document" className="lead">Privacy policy</td>
                  <td data-label="Covers">Account data, retention, processors, lawful basis.</td>
                  <td data-label="Status"><StatusPill tone="pending" label="Pending" /></td>
                </tr>
                <tr>
                  <td data-label="Document" className="lead">Withdrawal policy</td>
                  <td data-label="Covers">Address handling, confirmation depth, limits and holds.</td>
                  <td data-label="Status"><StatusPill tone="not-connected" label="Pending — withdrawals disabled" /></td>
                </tr>
                <tr>
                  <td data-label="Document" className="lead">Complaints procedure</td>
                  <td data-label="Covers">How a dispute is raised, routed and resolved.</td>
                  <td data-label="Status"><StatusPill tone="not-connected" label="Pending" /></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="sh-small" style={{ marginTop: 12 }}>
            Publishing placeholder legalese would be worse than publishing none: it would imply rights
            that do not exist yet. These documents publish before the first charge is possible.
          </p>
        </div>
      </section>

      <section className="sh-band alt">
        <div className="sh-wrap">
          <div className="sh-grid c2" style={{ gap: 28, alignItems: 'start' }}>
            <div>
              <SectionHead eyebrow="Applies today" title="Disclosures in force" />
              <div className="sh-grid" style={{ gap: 12 }}>
                <div className="sh-card">
                  <span className="sh-icon-tile dim" aria-hidden="true"><Scale size={17} /></span>
                  <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Not financial advice</b>
                  <p className="sh-small" style={{ margin: 0 }}>
                    Nothing on this site is a recommendation, a quote or a promise of return. Estimates
                    are model output produced from inputs you select.
                  </p>
                </div>
                <div className="sh-card">
                  <span className="sh-icon-tile dim" aria-hidden="true"><ShieldAlert size={17} /></span>
                  <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Capital at risk</b>
                  <p className="sh-small" style={{ margin: 0 }}>
                    Cryptocurrency mining returns are variable and not guaranteed. Difficulty,
                    electricity costs, fees and market conditions can reduce or eliminate them.
                  </p>
                </div>
                <div className="sh-card">
                  <span className="sh-icon-tile dim" aria-hidden="true"><Lock size={17} /></span>
                  <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Never share credentials</b>
                  <p className="sh-small" style={{ margin: 0 }}>
                    This platform never asks for a seed phrase, private keys or one-time codes, and
                    will never do so later. Any such request is fraud.
                  </p>
                </div>
              </div>
            </div>
            <div style={{ display: 'grid', gap: 14 }}>
              <div className="sh-panel">
                <div className="sh-panel-head"><FileText size={13} /> Company details</div>
                <div className="sh-panel-body">
                  <div className="sh-ledger">
                    <div className="sh-ledger-row"><span>Registered entity</span><b>not published</b></div>
                    <div className="sh-ledger-row"><span>Registration number</span><b>not published</b></div>
                    <div className="sh-ledger-row"><span>Registered address</span><b>not published</b></div>
                    <div className="sh-ledger-row"><span>Data controller</span><b>not published</b></div>
                  </div>
                </div>
                <div className="sh-panel-foot">
                  Entity details publish before any payment can be taken, not after.
                </div>
              </div>
              <RiskNotice title="Read before you compare">
                Any returns figure you see elsewhere for this platform is not evidence of future
                performance. Where no plan is published, no return exists to quote.
              </RiskNotice>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <MLink to="/security" className="btn secondary">Security posture <ArrowRight size={14} /></MLink>
                <MLink to="/support" className="btn ghost">Contact &amp; support</MLink>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
