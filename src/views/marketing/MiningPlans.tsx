// Mining plans — renders only SilverHash-published inventory from market_offers.
// No plan, price or slot count is ever invented. When inventory is empty (or
// the feed is not yet configured) the page stays in a designed empty state
// rather than filling the grid with placeholders.
import { ArrowRight, Cpu, Info, PackageOpen, Receipt, Ruler, Shuffle, Tag, Timer } from 'lucide-react';
import { useFeed } from '../../engine/live';
import { fetchOffers, catalogConfig } from '../../engine/catalog';
import { formatUsd } from '../../engine/calculator';
import { MLink, RiskNotice, SectionHead, StatusPill, usePageMeta } from '../../components/marketing';
import { FlowRail } from '../../components/diagrams';

/** Fields a published plan will carry — labels only, never fabricated values. */
const PLAN_ANATOMY = [
  { icon: <Tag size={15} />, title: 'Contract name', desc: 'The name and level of the mining plan.' },
  { icon: <Cpu size={15} />, title: 'Hashrate', desc: 'The mining power assigned to your plan.' },
  { icon: <Timer size={15} />, title: 'Term', desc: 'How long your plan runs.' },
  { icon: <Receipt size={15} />, title: 'Plan price', desc: 'The upfront price, shown before checkout.' },
  { icon: <Ruler size={15} />, title: 'Maintenance', desc: 'The daily cost for hosting and electricity.' },
  { icon: <PackageOpen size={15} />, title: 'Slots', desc: 'How many plan spaces remain.' },
];

export default function MiningPlans() {
  usePageMeta(
    'Mining plans',
    'Find a mining plan that fits your goals. SilverHash lists only available mining contracts, with prices and terms shown before purchase.',
  );

  const offers = useFeed('offers.v1', fetchOffers, 300_000);
  const list = offers.data ?? [];
  const configured = catalogConfig() !== null;
  const loading = offers.status === 'connecting';
  const inventoryLoaded = offers.status === 'live';

  return (
    <>
      <section className="sh-page-hero">
        <div className="sh-wrap">
          <span className="sh-eyebrow">Mining plans</span>
          <h1 className="sh-h1">Available plans, or nothing at all</h1>
          <p className="sh-lede">
            Browse the plans currently available. Each listing will show its mining power, duration, price and maintenance cost before you make a decision.
          </p>
          <div className="sh-page-hero-actions">
            <StatusPill tone={configured ? 'operational' : 'pending'} label={configured ? 'Plans updated' : 'No plans available yet'} />
            <StatusPill tone="pending" label="Purchases unavailable" />
          </div>
        </div>
      </section>

      <section className="sh-band">
        <div className="sh-wrap">
          {loading && (
            <div className="sh-plan-grid">
              {[0, 1, 2].map(i => (
                <div className="sh-plan" key={i} style={{ minHeight: 210 }}>
                  <div className="skeleton" style={{ height: 14, width: '55%' }} />
                  <div className="skeleton" style={{ height: 26, width: '40%' }} />
                  <div className="skeleton" style={{ height: 11 }} />
                  <div className="skeleton" style={{ height: 11, width: '80%' }} />
                </div>
              ))}
            </div>
          )}

          {!loading && (list.length === 0 || offers.status === 'error') && (
            <>
              <div className="sh-empty">
                <span className="sh-empty-icon" aria-hidden="true"><PackageOpen size={22} /></span>
                <b>No mining plans are published yet</b>
                <p>
                  There are no mining plans available at the moment. New plans will appear here when capacity, pricing and payment processing are ready.
                </p>
                <div className="sh-facts">
                  <span className="sh-fact">Plans published <b>0</b></span>
                  <span className="sh-fact">Slots available <b>0</b></span>
                  <span className="sh-fact">Purchases <b>not enabled</b></span>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <a className="btn primary" href="#/signup">Create an account</a>
                  <MLink to="/calculator" className="btn secondary">Estimate with the calculator</MLink>
                </div>
              </div>
              <p className="sh-small" style={{ marginTop: 14 }}>
                You can create an account now. We will show plan availability here as soon as purchases are ready. {offers.status === 'error' ? 'The inventory feed could not be reached on this visit.' : ''}
              </p>
            </>
          )}

          {inventoryLoaded && list.length > 0 && (
            <>
              <SectionHead
                eyebrow="Available now"
                title={`${list.length} published contract${list.length === 1 ? '' : 's'}`}
                desc="Prices are in USD. Maintenance is billed per GH/s per day against the plan's published rate."
              />
              <div className="sh-plan-grid">
                {list.map(o => (
                  <article className={`sh-plan ${o.tier ? 'featured' : ''}`} key={o.id}>
                    <div>
                      <div className="sh-plan-name">{o.name}</div>
                      {o.tier && <span className="sh-rail-tag designed">{o.tier} tier</span>}
                    </div>
                    {o.hashrate_gh !== null && (
                      <div className="sh-plan-hash">{o.hashrate_gh.toLocaleString('en-US')} GH/s</div>
                    )}
                    <div className="sh-plan-rows">
                      {o.duration_days !== null && (
                        <div className="sh-plan-row"><span className="k">Term</span><span className="v">{o.duration_days} days</span></div>
                      )}
                      {o.price_usd !== null && (
                        <div className="sh-plan-row"><span className="k">Contract price</span><span className="v">{formatUsd(o.price_usd)}</span></div>
                      )}
                      {o.maintenance_per_gh_day_usd !== null && (
                        <div className="sh-plan-row"><span className="k">Maintenance</span><span className="v">${o.maintenance_per_gh_day_usd.toFixed(4)}/GH/day</span></div>
                      )}
                      {o.equipment && (
                        <div className="sh-plan-row"><span className="k">Equipment</span><span className="v">{o.equipment}</span></div>
                      )}
                      {o.location && (
                        <div className="sh-plan-row"><span className="k">Location</span><span className="v">{o.location}</span></div>
                      )}
                      {o.available_slots !== null && (
                        <div className="sh-plan-row">
                          <span className="k">Slots</span>
                          <span className="v">{o.available_slots > 0 ? `${o.available_slots} available` : 'Sold out'}</span>
                        </div>
                      )}
                    </div>
                    <RiskNotice>
                      Purchase flow is not enabled yet. Estimated earnings are model projections —
                      never a payout promise.
                    </RiskNotice>
                    <a className="btn secondary block" href="#/signup">Notify me when purchasable</a>
                  </article>
                ))}
              </div>
              {offers.fromCache && (
                <p className="sh-small" style={{ marginTop: 14 }}>
                  Showing cached inventory values (upstream unreachable) — the last good read is kept
                  rather than an error page.
                </p>
              )}
            </>
          )}
        </div>
      </section>

      {/* What a published plan will contain */}
      <section className="sh-band alt">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Plan anatomy"
            title="What a plan card will contain"
            desc="When plans become available, you will be able to compare mining power, duration, pricing and maintenance costs side by side."
          />
          <div className="sh-grid c3">
            {PLAN_ANATOMY.map(p => (
              <div className="sh-card" key={p.title}>
                <span className="sh-icon-tile" aria-hidden="true">{p.icon}</span>
                <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>{p.title}</b>
                <p className="sh-small" style={{ margin: 0 }}>{p.desc}</p>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 18 }}>
            <RiskNotice title="No hidden numbers">
              If a plan has no published price, no price is displayed. We do not estimate, infer or
              back-fill a price to make the page look complete.
            </RiskNotice>
          </div>
        </div>
      </section>

      {/* Fee preview */}
      <section className="sh-band">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Before you compare"
            title="Two cost components, published up front"
            desc="How contracts cost money is defined by published policy, not by the plan card alone."
            action={<MLink to="/pricing" className="btn secondary">Full fee schedule <ArrowRight size={14} /></MLink>}
          />
          <div className="sh-grid c2">
            <div className="sh-panel">
              <div className="sh-panel-head"><Receipt size={13} /> Contract price</div>
              <div className="sh-panel-body">
                <p className="sh-small" style={{ margin: 0 }}>
                  A one-time price for the allocated hashrate share over the contract term, set per
                  plan by the operator and shown on the card before purchase.
                </p>
              </div>
            </div>
            <div className="sh-panel">
              <div className="sh-panel-head"><Shuffle size={13} /> Maintenance fee</div>
              <div className="sh-panel-body">
                <p className="sh-small" style={{ margin: 0 }}>
                  A recurring fee per GH/s per day covering hosting, power and operations, charged
                  against the plan&apos;s published rate. Loyalty discounts reduce it.
                </p>
              </div>
            </div>
          </div>
          <div style={{ marginTop: 18 }}>
            <FlowRail
              label="Plan to payout"
              stages={[
                { icon: <Tag size={16} />, title: 'Plan available', sub: 'A plan is listed', tone: 'pending' },
                { icon: <Receipt size={16} />, title: 'Terms shown', sub: 'Price, term, maintenance', tone: 'pending' },
                { icon: <Cpu size={16} />, title: 'Mining power assigned', sub: 'Reserved for the term', tone: 'pending' },
                { icon: <Info size={16} />, title: 'Rewards reported', sub: 'Actual rewards in the ledger', tone: 'pending' },
              ]}
              caption="Every stage here depends on a verified capacity provider. None is active today."
            />
          </div>
        </div>
      </section>
    </>
  );
}
