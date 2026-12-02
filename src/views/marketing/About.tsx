// About — what the platform is, the rules it holds itself to, and how it is
// currently staged. No team biographies or invented company details: those
// publish when there is something true to publish.
import { ArrowRight, Ban, Compass, GitBranch, ShieldCheck, Target, Users } from 'lucide-react';
import { MLink, RiskNotice, SectionHead, StatusPill, usePageMeta } from '../../components/marketing';

export default function About() {
  usePageMeta(
    'About SilverHash',
    'SilverHash is hosted Litecoin mining built on public network data, a disclosed estimate model and an append-only ledger — with capacity and payouts gated until verified.',
  );

  return (
    <>
      <section className="sh-page-hero">
        <div className="sh-wrap">
          <span className="sh-eyebrow">About</span>
          <h1 className="sh-h1">Mining infrastructure, published honestly</h1>
          <p className="sh-lede">
            Most mining sites are a price list and a promise. SilverHash starts the other way round:
            show the data, show the model, show what is not built yet — and only then talk about
            capacity.
          </p>
          <div className="sh-page-hero-actions">
            <StatusPill tone="pending" label="Pre-operations" />
            <StatusPill tone="operational" label="Data & accounts live" />
          </div>
        </div>
      </section>

      <section className="sh-band">
        <div className="sh-wrap">
          <div className="sh-grid c3">
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Target size={18} /></span>
              <b style={{ font: '650 14.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>The purpose</b>
              <p className="sh-small" style={{ margin: 0 }}>
                Make hosted hashrate something you can inspect before you commit — with inputs and
                assumptions visible at every step.
              </p>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Compass size={18} /></span>
              <b style={{ font: '650 14.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>The method</b>
              <p className="sh-small" style={{ margin: 0 }}>
                Real public data, pure valuation logic, and a ledger that cannot be edited after the
                fact. Everything else waits for verification.
              </p>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Users size={18} /></span>
              <b style={{ font: '650 14.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Who it is for</b>
              <p className="sh-small" style={{ margin: 0 }}>
                Operators and individuals who would rather see an empty page than a flattering one.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="sh-band alt">
        <div className="sh-wrap mid">
          <SectionHead
            eyebrow="Principles"
            title="Four rules we will not bend"
            desc="They cost us growth, and they are the reason the numbers on this site can be checked."
          />
          <ul className="sh-list">
            <li><ShieldCheck size={15} /><span><b>No simulated numbers.</b> Sample series, demo balances and placeholder inventory were removed from the codebase, not merely hidden behind a label.</span></li>
            <li><ShieldCheck size={15} /><span><b>No claim without a source.</b> A facility, uptime or audit claim appears only after someone can substantiate it.</span></li>
            <li><ShieldCheck size={15} /><span><b>Estimates stay labelled.</b> A projection is never presented as a payout, a quote or a forecast.</span></li>
            <li><ShieldCheck size={15} /><span><b>Empty is a valid answer.</b> No plans published means the plans page says so, at the cost of looking unfinished.</span></li>
          </ul>
        </div>
      </section>

      <section className="sh-band">
        <div className="sh-wrap mid">
          <SectionHead eyebrow="Stage" title="Where the platform is today" />
          <div className="sh-table-wrap">
            <table className="sh-table">
              <thead>
                <tr><th>Layer</th><th>State</th></tr>
              </thead>
              <tbody>
                <tr><td data-label="Layer">Public site &amp; content</td><td data-label="State"><StatusPill tone="operational" /></td></tr>
                <tr><td data-label="Layer">Accounts, sessions, recovery</td><td data-label="State"><StatusPill tone="operational" /></td></tr>
                <tr><td data-label="Layer">Live network &amp; market data</td><td data-label="State"><StatusPill tone="operational" /></td></tr>
                <tr><td data-label="Layer">Estimate model &amp; calculator</td><td data-label="State"><StatusPill tone="operational" /></td></tr>
                <tr><td data-label="Layer">Ledger &amp; audit trail</td><td data-label="State"><StatusPill tone="operational" /></td></tr>
                <tr><td data-label="Layer">Capacity, payments, payouts</td><td data-label="State"><StatusPill tone="pending" label="Pending — provider not connected" /></td></tr>
              </tbody>
            </table>
          </div>

          <div className="sh-grid c2" style={{ marginTop: 18 }}>
            <div className="sh-card">
              <span className="sh-icon-tile dim" aria-hidden="true"><GitBranch size={17} /></span>
              <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>How it is built</b>
              <p className="sh-small" style={{ margin: 0 }}>
                A static React front end, a separate Node API for cached feeds and health checks, and
                Postgres for accounts and ledger. Small on purpose: fewer moving parts to verify.
              </p>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile dim" aria-hidden="true"><Ban size={17} /></span>
              <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>What we will not do</b>
              <p className="sh-small" style={{ margin: 0 }}>
                Publish a projected return as if it were a yield, invent capacity to look launched, or
                ask you for keys, seed phrases or one-time codes.
              </p>
            </div>
          </div>

          <div style={{ marginTop: 18 }}>
            <RiskNotice title="Pre-operations notice">
              No capacity is for sale and no payment can be taken. Accounts exist so your console is
              ready when verified capacity publishes.
            </RiskNotice>
          </div>

          <div style={{ marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <MLink to="/how-it-works" className="btn secondary">How it works <ArrowRight size={14} /></MLink>
            <MLink to="/support" className="btn ghost">Get support</MLink>
          </div>
        </div>
      </section>
    </>
  );
}
