// Fees & loyalty — built only from published product policy constants
// (engine/policy.ts) and honest payment state. No invented prices.
import { ArrowRight, CreditCard, Landmark, Percent, Receipt, Sparkles, Wallet } from 'lucide-react';
import { LOYALTY_TIERS } from '../../engine/policy';
import { Faq, MLink, RiskNotice, SectionHead, StatusPill, usePageMeta } from '../../components/marketing';

const FAQ = [
  {
    q: 'Can I be charged today?',
    a: 'No. No payment provider is connected, so no charge of any kind is possible. When payments activate, every fee will be published on this page and shown before purchase.',
  },
  {
    q: 'What do the displayed prices mean?',
    a: "Plan prices come from the operator's published contract inventory. If a plan has no price published, no price is displayed — we never estimate or invent one.",
  },
  {
    q: 'Are earnings guaranteed?',
    a: 'No. Everything earnings-related is an estimate computed from live network data and your assumptions. Actual rewards depend on difficulty, price and pool performance and can be lower than any scenario shown.',
  },
  {
    q: 'How are maintenance discounts applied?',
    a: 'Discounts follow the loyalty schedule above and are computed from your real cumulative allocated hashrate — verified account state, never projections.',
  },
];

export default function Pricing() {
  usePageMeta(
    'Fees, loyalty tiers and billing',
    'The SilverHash fee model published before purchase: contract price, maintenance fee, loyalty discounts and payment status. No hidden charges.',
  );

  return (
    <>
      <section className="sh-page-hero">
        <div className="sh-wrap">
          <span className="sh-eyebrow">Fees &amp; loyalty</span>
          <h1 className="sh-h1">The fee model, published before purchase</h1>
          <p className="sh-lede">
            How a contract costs money is defined by published policy: a contract price and a
            maintenance fee, plus a loyalty schedule earned on real allocated hashrate. Actual plan
            prices appear only on published plans.
          </p>
          <div className="sh-page-hero-actions">
            <StatusPill tone="pending" label="Payments not enabled" />
            <StatusPill tone="operational" label="Policy published" />
          </div>
        </div>
      </section>

      {/* fee model */}
      <section className="sh-band">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Fee model"
            title="Two components, no hidden charges"
            desc="Both are disclosed on each plan card before purchase. Nothing is charged while payments remain disconnected."
          />
          <div className="sh-table-wrap">
            <table className="sh-table">
              <thead>
                <tr><th>Component</th><th>How it works</th><th>Published where</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td data-label="Component" className="lead">Contract price</td>
                  <td data-label="How it works">One-time price for the allocated hashrate share over the contract term, set per plan by the operator.</td>
                  <td data-label="Published where">Each plan card, before purchase</td>
                </tr>
                <tr>
                  <td data-label="Component" className="lead">Maintenance fee</td>
                  <td data-label="How it works">Recurring fee per GH/s per day covering hosting, power and operations, charged against the plan&apos;s published rate.</td>
                  <td data-label="Published where">Each plan card, before purchase</td>
                </tr>
                <tr>
                  <td data-label="Component" className="lead">Loyalty discount</td>
                  <td data-label="How it works">Maintenance discount per the schedule below, earned by cumulative allocated hashrate.</td>
                  <td data-label="Published where">This page + your console</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="sh-small" style={{ marginTop: 12 }}>
            Pool fees, network fees and any future withdrawal fees are published here with exact
            percentages before they can ever be charged.
          </p>
        </div>
      </section>

      {/* loyalty */}
      <section className="sh-band alt">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Loyalty schedule"
            title="Discounts measured, never preset"
            desc="These are the platform's published policy constants. Your tier is computed from real cumulative allocated hashrate on your account."
          />
          <div className="sh-table-wrap">
            <table className="sh-table">
              <thead>
                <tr><th>Tier</th><th>Threshold</th><th>Maintenance discount</th><th>Perks</th></tr>
              </thead>
              <tbody>
                {LOYALTY_TIERS.map(t => (
                  <tr key={t.id}>
                    <td data-label="Tier" className="lead">{t.name}</td>
                    <td data-label="Threshold" className="num">{t.threshold.toLocaleString('en-US')} GH/s</td>
                    <td data-label="Discount" className="num">{t.feeDiscountPct}%</td>
                    <td data-label="Perks">{t.perks.join(' · ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sh-grid c3" style={{ marginTop: 16 }}>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Percent size={17} /></span>
              <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Applied to renewals</b>
              <p className="sh-small" style={{ margin: 0 }}>Discounts apply to the maintenance schedule on qualifying renewals, as listed per tier.</p>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Sparkles size={17} /></span>
              <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Never from projections</b>
              <p className="sh-small" style={{ margin: 0 }}>Eligibility is measured from verified allocated hashrate — not from estimated earnings.</p>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Receipt size={17} /></span>
              <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Published constants</b>
              <p className="sh-small" style={{ margin: 0 }}>Thresholds and percentages above are the product policy your account is measured against.</p>
            </div>
          </div>
          <div style={{ marginTop: 16 }}>
            <RiskNotice title="Estimates, not promises">
              Discount eligibility is measured from real allocated hashrate. Discount percentages
              apply to the published maintenance schedule.
            </RiskNotice>
          </div>
        </div>
      </section>

      {/* payments + faq */}
      <section className="sh-band">
        <div className="sh-wrap">
          <div className="sh-grid c2" style={{ gap: 28, alignItems: 'start' }}>
            <div>
              <SectionHead eyebrow="Billing" title="Payment methods & status" desc="We publish a payment method only when it is actually connected." />
              <div className="sh-table-wrap">
                <table className="sh-table">
                  <thead>
                    <tr><th>Method</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    <tr><td data-label="Method"><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><CreditCard size={14} />Card payments</span></td><td data-label="Status"><StatusPill tone="not-connected" /></td></tr>
                    <tr><td data-label="Method"><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Landmark size={14} />Bank transfer</span></td><td data-label="Status"><StatusPill tone="not-connected" /></td></tr>
                    <tr><td data-label="Method"><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Wallet size={14} />Cryptocurrency</span></td><td data-label="Status"><StatusPill tone="not-connected" /></td></tr>
                    <tr><td data-label="Method"><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><ArrowRight size={14} />Withdrawals</span></td><td data-label="Status"><StatusPill tone="pending" label="Not enabled" /></td></tr>
                  </tbody>
                </table>
              </div>
              <p className="sh-small" style={{ marginTop: 12 }}>
                Until a payment provider is connected, no fee can be charged at all.
              </p>
            </div>
            <div>
              <SectionHead eyebrow="Questions" title="Billing FAQ" />
              <Faq items={FAQ} />
            </div>
          </div>
        </div>
      </section>

      <section className="sh-band tight">
        <div className="sh-wrap">
          <div className="sh-cta">
            <h2 className="sh-h2">See the structure before you spend anything</h2>
            <p>
              Browse the published contract inventory, or run your own assumptions through the
              estimate model first.
            </p>
            <div className="sh-hero-cta" style={{ marginTop: 4, justifyContent: 'center' }}>
              <MLink to="/mining-plans" className="btn primary">View mining plans</MLink>
              <MLink to="/calculator" className="btn secondary">Open the calculator</MLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
