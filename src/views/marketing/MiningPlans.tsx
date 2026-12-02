// Mining plans — renders ONLY what the operator has published in
// market_offers (fetched live from the platform database). There is no
// hardcoded plan, price or availability anywhere: when inventory is empty,
// the page honestly says so. Per the strict real-data policy, nothing is
// invented to fill the grid.
import { useFeed } from '../../engine/live';
import { fetchOffers, catalogConfig } from '../../engine/catalog';
import { formatUsd } from '../../engine/calculator';
import { MLink, RiskNotice, StatusPill } from '../../components/marketing';

export default function MiningPlans() {
  const offers = useFeed('offers.v1', fetchOffers, 300_000);
  const list = offers.data ?? [];
  const configured = catalogConfig() !== null;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Mining plans</span>
          <h1>Published capacity, or nothing at all</h1>
          <p>
            Plans on this page are drawn live from the platform&apos;s contract inventory.
            Only capacity an operator has actually configured appears here — prices, terms and
            slot counts are never fabricated, and nothing is purchasable until payments are
            enabled.
          </p>
          <div style={{ marginTop: 22, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {configured ? <StatusPill tone="operational" label="Inventory feed connected" /> : <StatusPill tone="pending" label="Inventory feed unconfigured" />}
            <StatusPill tone="pending" label="Purchases not enabled" />
          </div>
        </div>
      </section>

      <section className="mkt-section">
        <div className="container">
          {offers.status === 'connecting' && (
            <div className="grid-4">
              {[0, 1, 2, 3].map(i => (
                <div className="plan-card" key={i} style={{ minHeight: 220 }}>
                  <div className="skeleton" style={{ height: 16, width: '60%' }} />
                  <div className="skeleton" style={{ height: 28, width: '40%' }} />
                  <div className="skeleton" style={{ height: 12 }} />
                  <div className="skeleton" style={{ height: 12, width: '80%' }} />
                </div>
              ))}
            </div>
          )}

          {offers.status === 'error' && (
            <RiskNotice title="Inventory unavailable">
              The contract inventory could not be loaded{' '}
              {offers.error === 'not_configured'
                ? '— this deployment has not been given database credentials.'
                : `(details: ${offers.error ?? 'unknown error'}).`}{' '}
              We show an error state rather than invented plans.
            </RiskNotice>
          )}

          {offers.status === 'live' && list.length === 0 && (
            <div className="hero-panel" style={{ maxWidth: 720, margin: '0 auto' }}>
              <div className="hero-panel-head">Contract inventory · empty</div>
              <div className="hero-panel-body">
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: 'var(--soft)' }}>
                  <b>No mining plans are published yet.</b> The inventory is genuinely empty —
                  the operator has not listed capacity, so there is nothing to show and nothing
                  to buy. When real contracts are configured, they will appear here with their
                  actual hashrate, term, price and slot count.
                </p>
                <div className="chip-row" style={{ margin: 0 }}>
                  <span className="chip">Plans published <b>0</b></span>
                  <span className="chip">Slots available <b>0</b></span>
                  <span className="chip">Purchases <b>not enabled</b></span>
                </div>
              </div>
              <div className="hero-panel-foot">
                We never fabricate inventory to fill this page — an empty marketplace is the
                honest state today.
              </div>
              <div style={{ padding: '0 16px 16px' }}>
                <a className="btn primary block" href="#/signup">Create an account</a>
                <p style={{ margin: '10px 0 0', fontSize: 11.5, color: 'var(--faint)', lineHeight: 1.5 }}>
                  An account costs nothing today and reserves your place for when capacity and
                  payments activate.
                </p>
              </div>
            </div>
          )}

          {offers.status === 'live' && list.length > 0 && (
            <>
              <div className="mkt-section-head">
                <h2 className="section-title">Available contracts</h2>
                <p className="section-desc">
                  {list.length} plan{list.length === 1 ? '' : 's'} published by the operator ·
                  prices in USD · maintenance billed per GH/day per plan terms.
                </p>
              </div>
              <div className="plan-grid">
                {list.map(o => (
                  <div className={`plan-card ${o.tier ? 'featured' : ''}`} key={o.id}>
                    <div>
                      <div className="plan-name">{o.name}</div>
                      {o.tier && <div className="plan-tier">{o.tier} tier</div>}
                    </div>
                    {o.hashrate_gh !== null && <div className="plan-hash">{o.hashrate_gh.toLocaleString('en-US')} GH/s</div>}
                    <div className="plan-rows">
                      {o.duration_days !== null && (
                        <div className="plan-row"><span className="k">Contract term</span><span className="v">{o.duration_days} days</span></div>
                      )}
                      {o.price_usd !== null && (
                        <div className="plan-row"><span className="k">Contract price</span><span className="v">{formatUsd(o.price_usd)}</span></div>
                      )}
                      {o.maintenance_per_gh_day_usd !== null && (
                        <div className="plan-row"><span className="k">Maintenance</span><span className="v">{`$${o.maintenance_per_gh_day_usd.toFixed(4)}/GH/day`}</span></div>
                      )}
                      {o.equipment && <div className="plan-row"><span className="k">Equipment</span><span className="v" style={{ fontFamily: 'var(--font-ui)' }}>{o.equipment}</span></div>}
                      {o.location && <div className="plan-row"><span className="k">Location</span><span className="v" style={{ fontFamily: 'var(--font-ui)' }}>{o.location}</span></div>}
                      {o.available_slots !== null && (
                        <div className="plan-row">
                          <span className="k">Slots</span>
                          <span className={`v ${o.available_slots > 0 ? '' : 'pending'}`}>
                            {o.available_slots > 0 ? `${o.available_slots} available` : 'Sold out'}
                          </span>
                        </div>
                      )}
                    </div>
                    <RiskNotice>Purchase flow is not enabled yet. Estimated earnings are model projections — never a payout promise.</RiskNotice>
                    <a className="btn secondary block" href="#/signup" aria-disabled="true">Notify me when purchasable</a>
                  </div>
                ))}
              </div>
              {offers.fromCache && (
                <p className="metric-hint" style={{ marginTop: 14 }}>
                  Showing cached inventory values (upstream unreachable) — last good read kept
                  rather than an error page.
                </p>
              )}
            </>
          )}
        </div>
      </section>

      <section className="mkt-section tight">
        <div className="container">
          <div className="cta-band">
            <h2>Want capacity when it goes live?</h2>
            <p>
              Create an account now. When the operator publishes real contracts, they appear
              here first — and your account is ready.
            </p>
            <div className="hero-cta-row" style={{ marginTop: 4 }}>
              <a className="btn primary" href="#/signup">Create account</a>
              <MLink to="/pricing" className="btn secondary">See pricing structure</MLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
