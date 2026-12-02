// Infrastructure — how the platform is assembled, which parts respond today,
// and where the boundaries sit. Service-level facts only; no secret names,
// no invented capacity.
import { ArrowRight, Boxes, Cloud, Database, Globe, Lock, Server, Workflow } from 'lucide-react';
import { MLink, SectionHead, StatusPill, usePageMeta } from '../../components/marketing';
import { FlowRail, StackDiagram } from '../../components/diagrams';

export default function Infrastructure() {
  usePageMeta(
    'Infrastructure',
    'How SilverHash is assembled: a static front end, a separate API service, Postgres with row-level security, and public data feeds — with the gates that are still closed.',
  );

  return (
    <>
      <section className="sh-page-hero">
        <div className="sh-wrap">
          <span className="sh-eyebrow">Infrastructure</span>
          <h1 className="sh-h1">A small surface, deliberately</h1>
          <p className="sh-lede">
            The public site is static. Anything that touches data crosses into a separate API or the
            database, where access is enforced rather than assumed. There is no admin surface inside
            the customer bundle.
          </p>
        </div>
      </section>

      <section className="sh-band">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Architecture"
            title="Four layers, one direction of data flow"
            desc="Public feeds enter at the edge, the domain model stays pure, and only the database can post financial entries."
          />
          <StackDiagram
            layers={[
              {
                name: 'Public data feeds',
                detail: 'Fetched by the browser from public APIs with a local cache and explicit age.',
                items: ['Blockchair', 'CoinPaprika', 'CoinGecko fallback', 'localStorage cache'],
                tone: 'live',
              },
              {
                name: 'Domain model',
                detail: 'Pure TypeScript: economics, contracts, ledger validation, policy. No I/O, no records.',
                items: ['economy', 'contracts', 'ledger rules', 'policy', 'health'],
                tone: 'live',
              },
              {
                name: 'Persistence',
                detail: 'Postgres with row-level security and an append-only posting function.',
                items: ['row-level security', 'double-entry postings', 'immutability triggers', 'published inventory only'],
                tone: 'live',
              },
              {
                name: 'Capacity & money movement',
                detail: 'The layer that turns a plan into hashrate and rewards into withdrawals.',
                items: ['facility', 'pool api', 'payment provider', 'payouts'],
                tone: 'pending',
              },
            ]}
          />
        </div>
      </section>

      <section className="sh-band alt">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Services"
            title="What is deployed today"
            desc="Separate services, separate builds. The admin console is not part of the public bundle."
          />
          <div className="sh-grid c3">
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Globe size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Public site</b>
              <p className="sh-small" style={{ margin: 0 }}>Static build served from a CDN, with client-side routes. No server rendering required.</p>
              <StatusPill tone="operational" />
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Server size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>API service</b>
              <p className="sh-small" style={{ margin: 0 }}>Caching and provider health checks, with an allow-list of browser origins.</p>
              <StatusPill tone="operational" label="Operational · provider-gated" />
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Database size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Database</b>
              <p className="sh-small" style={{ margin: 0 }}>Postgres with row-level security, publish-only inventory reads and append-only financial postings.</p>
              <StatusPill tone="operational" />
            </div>
          </div>

          <div style={{ marginTop: 22 }}>
            <FlowRail
              label="Request path"
              stages={[
                { icon: <Globe size={16} />, title: 'Browser', sub: 'Loads the static bundle', tone: 'live' },
                { icon: <Cloud size={16} />, title: 'Edge', sub: 'Serves assets, rewrites routes', tone: 'live' },
                { icon: <Server size={16} />, title: 'API', sub: 'Optional cached feed proxy', tone: 'live' },
                { icon: <Database size={16} />, title: 'Postgres', sub: 'Policy-enforced access', tone: 'live' },
                { icon: <Lock size={16} />, title: 'Providers', sub: 'Pool and payments — not connected', tone: 'pending' },
              ]}
              caption="If the API is unreachable the browser falls back to the public source directly, still attributed and timestamped."
            />
          </div>
        </div>
      </section>

      <section className="sh-band">
        <div className="sh-wrap mid">
          <SectionHead eyebrow="Design rules" title="Constraints we chose" />
          <div className="sh-grid c2">
            <div className="sh-card">
              <span className="sh-icon-tile dim" aria-hidden="true"><Boxes size={17} /></span>
              <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>No fake fallbacks</b>
              <p className="sh-small" style={{ margin: 0 }}>A degraded feed degrades the page. It never quietly substitutes a plausible-looking number.</p>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile dim" aria-hidden="true"><Workflow size={17} /></span>
              <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Domain stays pure</b>
              <p className="sh-small" style={{ margin: 0 }}>Economics and ledger rules are pure functions, so they can be reasoned about and tested without a network.</p>
            </div>
          </div>
          <div style={{ marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <MLink to="/security" className="btn secondary">Security posture <ArrowRight size={14} /></MLink>
            <MLink to="/transparency" className="btn ghost">Data provenance</MLink>
          </div>
        </div>
      </section>
    </>
  );
}
