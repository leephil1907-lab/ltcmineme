import { PackageSearch } from 'lucide-react';
import { LiveTag } from '../components/LiveTag';
import { Badge, EmptyState, Panel, SkeletonBlock } from '../components/ui';
import { formatNumber, formatUsd } from '../engine';
import { catalogConfig, fetchOffers } from '../engine/catalog';
import type { MarketOffer } from '../engine/catalog';
import { useFeed, useLtcMarket } from '../engine/live';

function OfferRow({ o }: { o: MarketOffer }) {
  return (
    <tr>
      <td><b>{o.name}</b>{o.tier ? <span className="tx-ref" style={{ marginLeft: 8 }}>{o.tier}</span> : null}</td>
      <td className="num">{o.hashrate_gh != null ? `${formatNumber(o.hashrate_gh, 2)} GH/s` : '—'}</td>
      <td className="num">{o.duration_days != null ? `${o.duration_days} d` : '—'}</td>
      <td className="num">{o.price_usd != null ? formatUsd(o.price_usd) : '—'}</td>
      <td className="num">{o.maintenance_per_gh_day_usd != null ? `$${o.maintenance_per_gh_day_usd.toFixed(4)}/GH/d` : '—'}</td>
      <td>{o.equipment ?? '—'}</td>
      <td>{o.location ?? '—'}</td>
      <td className="num">{o.available_slots != null ? formatNumber(o.available_slots, 0) : '—'}</td>
    </tr>
  );
}

export default function Marketplace() {
  const market = useLtcMarket();
  const m = market.data;
  const cfg = catalogConfig();
  const inventory = useFeed<MarketOffer[]>('catalog.v1', fetchOffers, 600_000);

  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '76ch' }}>
          Available mining plans is published against real mining capacity. This marketplace lists
          <b> only plans that exist</b> — priced, staffed and verified. It does not render sample pricing,
          placeholder tiers or synthetic availability.
        </p>
        <span className="row" style={{ gap: 12 }}>
          <LiveTag feed={market} source={m?.source} />
          {cfg && <LiveTag feed={inventory} source="platform DB" />}
        </span>
      </div>

      <Panel title="Litecoin market today" sub="Live LTC conditions any contract decision should be priced against"
        action={<Badge tone="good">live</Badge>}>
        {m ? (
          <div className="row wrap" style={{ gap: 26 }}>
            <span><span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>LTC / USD</span>
              <b className="num" style={{ fontSize: 20 }}>${m.priceUsd.toFixed(2)}</b>
              <span className="num" style={{ marginLeft: 10, fontSize: 12.5, color: m.changePct24h >= 0 ? 'var(--emerald)' : 'var(--bad)' }}>
                {m.changePct24h >= 0 ? '+' : ''}{m.changePct24h.toFixed(2)}%
              </span></span>
            {m.marketCapUsd != null && <span><span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>Market cap</span>
              <b className="num" style={{ fontSize: 20 }}>${formatNumber(m.marketCapUsd / 1e9, 2)}B</b></span>}
            {m.volumeUsd24h != null && <span><span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>24h volume</span>
              <b className="num" style={{ fontSize: 20 }}>${formatNumber(m.volumeUsd24h / 1e6, 1)}M</b></span>}
          </div>
        ) : <SkeletonBlock style={{ width: '100%', height: 44 }} />}
      </Panel>

      <Panel title="Contract inventory" sub={cfg ? 'Fetched live from the platform database' : 'Database not configured for this deployment'}
        action={cfg ? <Badge tone={inventory.status === 'live' ? 'good' : 'warn'}>{inventory.status}</Badge> : <Badge tone="bad">not configured</Badge>}>
        {!cfg ? (
          <EmptyState
            title="No mining plans available yet"
            desc={
              <>
                This deployment has no platform database configured, so no plans can exist — and none are shown.
                The database is live on configured deployments: published inventory appears here the moment
                SilverHashs add real plans — with real pricing, real equipment details, real availability counts
                and a side-by-side comparison engine. Until then the honest listing is: <b>zero contracts available</b>.
              </>
            }
          />
        ) : inventory.status === 'error' && !inventory.data ? (
          <EmptyState
            title="Plans could not be loaded"
            desc={`${inventory.error ?? 'request failed'} — the marketplace shows an error rather than stale or invented listings.`}
            action={<button className="btn ghost sm" onClick={inventory.reload}>Retry</button>}
          />
        ) : inventory.data && inventory.data.length === 0 ? (
          <EmptyState title="Inventory is empty" desc="The database is reachable but no offers are published yet." />
        ) : inventory.data ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>Plan</th><th>Hashrate</th><th>Duration</th><th>Price</th><th>Maintenance</th><th>Equipment</th><th>Location</th><th>Slots</th></tr>
              </thead>
              <tbody>{inventory.data.map(o => <OfferRow key={o.id} o={o} />)}</tbody>
            </table>
          </div>
        ) : (
          <SkeletonBlock style={{ width: '100%', height: 120 }} />
        )}
      </Panel>

      <div className="grid-2">
        <Panel title="What a listing must carry" sub="Publication standard — no plan goes live without all of it">
          <ul className="check-list">
            <li>Verified equipment identity and facility assignment (cross-checked against the facility registry)</li>
            <li>Fixed price and maintenance schedule — no dynamic or "urgency" pricing</li>
            <li>Real availability count tied to allocated capacity, not a sales counter</li>
            <li>Term, renewal and cancellation terms in plain language, versioned and disclosed</li>
            <li>Historical performance of the underlying capacity where it exists — and an explicit "new capacity" flag where it does not</li>
          </ul>
        </Panel>
        <Panel title="Comparison engine" sub="Available the moment inventory exists">
          <div className="methodology" style={{ fontSize: 12.3 }}>
            The comparison engine ranks live listings by cost per GH/s over the selected horizon, projects
            break-even under your own assumptions (Intelligence Engine inputs carry over), and surfaces fee
            breakdowns line by line. It is built and wired to the estimate math — it is simply waiting on real
            inventory, which is the one thing that cannot be faked responsibly.
          </div>
          <div className="row mt-16" style={{ gap: 8 }}>
            <PackageSearch size={15} className="muted" />
            <span className="muted" style={{ fontSize: 11.8 }}>PackageSearch · Waiting for available plans</span>
          </div>
        </Panel>
      </div>
    </div>
  );
}