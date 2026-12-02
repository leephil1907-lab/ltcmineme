// Security — what is actually enforced in this codebase, and what is not yet.
// Claims here are limited to controls that exist in the schema, the API or the
// auth configuration. Gaps are listed with equal prominence.
import { AlertTriangle, ArrowRight, Fingerprint, KeyRound, Lock, ShieldCheck, UserCheck, Wallet } from 'lucide-react';
import { MLink, RiskNotice, SectionHead, StatusPill, usePageMeta } from '../../components/marketing';
import { BoundaryDiagram } from '../../components/diagrams';

export default function Security() {
  usePageMeta(
    'Security posture',
    'Access control, ledger integrity and trust boundaries on SilverHash — the controls that are enforced today, and the gaps that are still open.',
  );

  return (
    <>
      <section className="sh-page-hero">
        <div className="sh-wrap">
          <span className="sh-eyebrow">Security</span>
          <h1 className="sh-h1">Boundaries enforced in the database, not in the UI</h1>
          <p className="sh-lede">
            A hidden button is not a permission. Access on SilverHash is enforced at the database
            with row-level security, and financial entries can only be written by a server-side
            function. This page lists what is enforced, and what is still missing.
          </p>
          <div className="sh-page-hero-actions">
            <StatusPill tone="operational" label="RLS enabled" />
            <StatusPill tone="operational" label="Append-only ledger" />
            <StatusPill tone="pending" label="No payouts to protect yet" />
          </div>
        </div>
      </section>

      <section className="sh-band">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Trust boundaries"
            title="Four zones, each with a narrower door"
            desc="Data flows right; authority does not flow left. The browser can never post a financial entry."
          />
          <BoundaryDiagram
            zones={[
              {
                title: 'Browser',
                tone: 'designed',
                lines: [
                  'Public bundle, no admin surface',
                  'Reads published inventory only',
                  'Holds a session token, never a key',
                ],
              },
              {
                title: 'API service',
                tone: 'live',
                lines: [
                  'Explicit origin allow-list',
                  'Provider health checks',
                  'Falls back to public feeds',
                ],
              },
              {
                title: 'Database',
                tone: 'live',
                lines: [
                  'Row-level security on every table',
                  'Postings via service role only',
                  'Immutable, fingerprinted entries',
                ],
              },
              {
                title: 'Providers',
                tone: 'pending',
                lines: [
                  'Pool and payment APIs',
                  'Not connected',
                  'Gated until verified',
                ],
              },
            ]}
          />
        </div>
      </section>

      <section className="sh-band alt">
        <div className="sh-wrap">
          <SectionHead
            eyebrow="Enforced today"
            title="Controls that exist in the code"
            desc="Each of these is a rule in the schema or the auth configuration, not a policy statement."
          />
          <div className="sh-grid c2">
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Lock size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Row-level security everywhere</b>
              <p className="sh-small" style={{ margin: 0 }}>
                Every table is protected. Anonymous visitors may read published inventory rows only;
                writes are restricted to the service role.
              </p>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Wallet size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Financial postings are server-only</b>
              <p className="sh-small" style={{ margin: 0 }}>
                The posting function is callable only with the service role. Unbalanced, single-entry
                and malformed postings are rejected before they can commit.
              </p>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><Fingerprint size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Append-only by trigger</b>
              <p className="sh-small" style={{ margin: 0 }}>
                Updates and deletes on posted entries are blocked by database triggers, and an
                entry fingerprint guards against replayed mutations.
              </p>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><UserCheck size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Confirmed accounts only</b>
              <p className="sh-small" style={{ margin: 0 }}>
                Email and password with mandatory confirmation, plus password recovery. A profile row
                is created by a database trigger, not by the client.
              </p>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><KeyRound size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Secrets never in the bundle</b>
              <p className="sh-small" style={{ margin: 0 }}>
                Service keys live in the hosting and database dashboards. The public build carries
                only the public API URL and anon key it needs.
              </p>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><ShieldCheck size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>We never ask for keys</b>
              <p className="sh-small" style={{ margin: 0 }}>
                No member of this platform will ever ask for your seed phrase, private keys, or a
                one-time code. Treat any request for them as an attack.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="sh-band">
        <div className="sh-wrap mid">
          <SectionHead
            eyebrow="Open"
            title="What is not in place yet"
            desc="Published because a security page without gaps is marketing, not information."
          />
          <ul className="sh-list">
            <li className="dim"><AlertTriangle size={15} /><span><b>No independent audit.</b> The schema and API have not been reviewed by a third party.</span></li>
            <li className="dim"><AlertTriangle size={15} /><span><b>No MFA.</b> Email and password only. Add a second factor before accounts hold value.</span></li>
            <li className="dim"><AlertTriangle size={15} /><span><b>No treasury custody.</b> Withdrawals do not exist, so there are no operational keys and no hot wallet to protect.</span></li>
            <li className="dim"><AlertTriangle size={15} /><span><b>No published disclosure channel.</b> A security contact and bug-bounty programme publish before any payment is enabled.</span></li>
          </ul>
          <div style={{ marginTop: 18 }}>
            <RiskNotice title="Custody is a gate">
              No deposit address, key or one-time code should ever be requested from you by this
              platform. When payouts do activate, the withdrawal and custody policies publish in
              Legal first.
            </RiskNotice>
          </div>
          <div style={{ marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <MLink to="/legal" className="btn secondary">Policies &amp; status <ArrowRight size={14} /></MLink>
            <MLink to="/transparency" className="btn ghost">Ledger transparency</MLink>
          </div>
        </div>
      </section>
    </>
  );
}
