// Pricing — the pricing STRUCTURE built only from published product policy:
// the maintenance-fee model, the loyalty schedule (real constants from
// engine/policy.ts) and honest payment/billing states. No invented prices,
// no invented payment methods.
import { LOYALTY_TIERS } from '../../engine/policy';
import { Faq, MLink, RiskNotice, StatusPill } from '../../components/marketing';

export default function Pricing() {
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Pricing</span>
          <h1>Pricing structure, published before purchase</h1>
          <p>
            How contracts cost money is defined by the platform&apos;s published product policy —
            the maintenance-fee model and the loyalty schedule below. Actual plan prices live on
            the mining plans page and are only ever operator-published figures.
          </p>
          <div style={{ marginTop: 22 }}>
            <StatusPill tone="pending" label="Payments not enabled" />
          </div>
        </div>
      </section>

      {/* ---------- Fee model ---------- */}
      <section className="mkt-section">
        <div className="container">
          <div className="mkt-section-head">
            <h2 className="section-title">Fee model</h2>
            <p className="section-desc">
              Two published cost components apply to hosted capacity contracts. Both are shown
              before purchase — no hidden charges.
            </p>
          </div>
          <div className="table-scroll">
            <table className="table-mkt">
              <thead>
                <tr><th>Component</th><th>How it works</th><th>Published where</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td><b>Contract price</b></td>
                  <td>One-time price for the allocated hashrate share over the contract term. Set per plan by the operator.</td>
                  <td>Each plan card, before purchase</td>
                </tr>
                <tr>
                  <td><b>Maintenance fee</b></td>
                  <td>Recurring fee per GH/s per day covering hosting, power and operations. Charged against the plan&apos;s published rate.</td>
                  <td>Each plan card, before purchase</td>
                </tr>
                <tr>
                  <td><b>Loyalty discount</b></td>
                  <td>Maintenance discount per the schedule below, earned by cumulative allocated hashrate.</td>
                  <td>This page + your dashboard</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="metric-hint" style={{ marginTop: 12 }}>
            Pool fees, network fees and any future withdrawal fees will be published here with
            exact percentages before they can ever be charged. Until a payment provider is
            connected, no fees can be charged at all.
          </p>
        </div>
      </section>

      {/* ---------- Loyalty schedule (real policy constants) ---------- */}
      <section className="mkt-section">
        <div className="container">
          <div className="mkt-section-head">
            <h2 className="section-title">Loyalty schedule</h2>
            <p className="section-desc">
              These are the platform&apos;s actual published policy constants — thresholds and
              discounts computed from your real cumulative allocated hashrate.
            </p>
          </div>
          <div className="table-scroll">
            <table className="table-mkt">
              <thead>
                <tr><th>Tier</th><th>Threshold</th><th>Maintenance discount</th><th>Perks</th></tr>
              </thead>
              <tbody>
                {LOYALTY_TIERS.map(t => (
                  <tr key={t.id}>
                    <td><b>{t.name}</b></td>
                    <td className="num-cell">{t.threshold.toLocaleString('en-US')} GH/s</td>
                    <td className="num-cell">{t.feeDiscountPct}%</td>
                    <td>{t.perks.join(' · ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 16 }}>
            <RiskNotice title="Estimates, not promises">
              Discount eligibility is measured from real allocated hashrate on your account —
              never from projections. Discount percentages apply to the published maintenance
              schedule above.
            </RiskNotice>
          </div>
        </div>
      </section>

      {/* ---------- Payments ---------- */}
      <section className="mkt-section">
        <div className="container two-col">
          <div>
            <div className="mkt-section-head" style={{ marginBottom: 16 }}>
              <h2 className="section-title">Payment methods &amp; billing</h2>
              <p className="section-desc">
                We publish only payment methods that are actually connected. Nothing else.
              </p>
            </div>
            <div className="table-scroll">
              <table className="table-mkt">
                <thead>
                  <tr><th>Method</th><th>Status</th></tr>
                </thead>
                <tbody>
                  <tr><td>Card payments</td><td><StatusPill tone="pending" label="Not connected" /></td></tr>
                  <tr><td>Bank transfer</td><td><StatusPill tone="pending" label="Not connected" /></td></tr>
                  <tr><td>Cryptocurrency</td><td><StatusPill tone="pending" label="Not connected" /></td></tr>
                  <tr><td>Withdrawals</td><td><StatusPill tone="pending" label="Not enabled" /></td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <div className="mkt-section-head" style={{ marginBottom: 16 }}>
              <h2 className="section-title">Billing FAQ</h2>
            </div>
            <Faq items={[
              {
                q: 'Can I be charged today?',
                a: 'No. No payment provider is connected, so no charge of any kind is possible. When payments activate, every fee will be published here and shown before purchase.',
              },
              {
                q: 'What do the displayed prices mean?',
                a: 'Plan prices come from the operator\'s published contract inventory (market_offers). If a plan has no price published, no price is displayed — we never estimate or invent one.',
              },
              {
                q: 'Are earnings guaranteed?',
                a: 'No. Everything earnings-related on SilverHash is an estimate computed from live network data and your assumptions. Actual rewards depend on difficulty, price and pool performance, and can be lower than any scenario shown.',
              },
              {
                q: 'How are maintenance discounts applied?',
                a: 'Discounts follow the loyalty schedule above and are computed from your real cumulative allocated hashrate — verified account state, not projections.',
              },
            ]} />
          </div>
        </div>
      </section>

      <section className="mkt-section tight">
        <div className="container">
          <div className="cta-band">
            <h2>See the structure before you spend anything</h2>
            <p>
              Browse the published contract inventory, or create an account to track your place
              for when capacity and payments go live.
            </p>
            <div className="hero-cta-row" style={{ marginTop: 4 }}>
              <MLink to="/mining-plans" className="btn secondary">View mining plans</MLink>
              <a className="btn primary" href="#/signup">Create account</a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
