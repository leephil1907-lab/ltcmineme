// Support — honest about channels: a staffed desk requires operations, which
// are gated. Everything that can be answered today is answered here and in the
// console instead of behind an unpublished inbox.
import { ArrowRight, BookOpen, LifeBuoy, Mail, MessageSquare, ShieldAlert } from 'lucide-react';
import { Faq, MLink, RiskNotice, SectionHead, StatusPill, usePageMeta } from '../../components/marketing';

const FAQ = [
  {
    q: 'How do I get help right now?',
    a: 'The console answers most questions directly: the ledger page shows postings and balances, the transparency page shows feed state, and this site documents the model. A staffed support desk opens with operations.',
  },
  {
    q: 'Why is there no support email?',
    a: 'Because publishing an inbox nobody monitors is worse than publishing none. Support channels appear here when they can be answered — before any payment is enabled.',
  },
  {
    q: 'Can I buy capacity or deposit funds today?',
    a: 'No. No capacity is published and no payment provider is connected, so there is nothing to purchase and no way to be charged.',
  },
  {
    q: 'Someone asked me for my seed phrase or a one-time code. What now?',
    a: 'That is an attack. This platform never asks for seed phrases, private keys or one-time codes, and no legitimate support process requires them. Stop the conversation and do not share anything further.',
  },
  {
    q: 'How do I report a security issue?',
    a: 'A disclosure channel and bug-bounty programme publish before payments are enabled. Until then, no public disclosure address exists and we will not claim otherwise.',
  },
];

export default function Support() {
  usePageMeta(
    'Support',
    'How to get help with SilverHash today, what support channels exist, and how to recognise an attack on your account.',
  );

  return (
    <>
      <section className="sh-page-hero">
        <div className="sh-wrap">
          <span className="sh-eyebrow">Support</span>
          <h1 className="sh-h1">Answers before the inbox</h1>
          <p className="sh-lede">
            The console and this site answer most questions without a ticket. A staffed desk opens
            with operations — publishing a channel that cannot be answered would be a performance,
            not a service.
          </p>
          <div className="sh-page-hero-actions">
            <StatusPill tone="pending" label="Support desk not open" />
            <StatusPill tone="operational" label="Console self-service" />
          </div>
        </div>
      </section>

      <section className="sh-band">
        <div className="sh-wrap">
          <div className="sh-grid c3">
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><BookOpen size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Read how it works</b>
              <p className="sh-small" style={{ margin: 0 }}>The lifecycle, the model inputs and what each pending stage is waiting on.</p>
              <MLink to="/how-it-works" className="btn secondary sm">Open the explainer</MLink>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><LifeBuoy size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Check your console</b>
              <p className="sh-small" style={{ margin: 0 }}>Ledger postings, account state and feed health live in your own console.</p>
              <MLink to="/app/command" className="btn secondary sm">Open console</MLink>
            </div>
            <div className="sh-card">
              <span className="sh-icon-tile" aria-hidden="true"><MessageSquare size={18} /></span>
              <b style={{ font: '650 14px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>Check feed status</b>
              <p className="sh-small" style={{ margin: 0 }}>If a number looks wrong, the transparency page shows source, age and errors.</p>
              <MLink to="/transparency" className="btn secondary sm">Feed state</MLink>
            </div>
          </div>
        </div>
      </section>

      <section className="sh-band alt">
        <div className="sh-wrap">
          <div className="sh-grid c2" style={{ gap: 28, alignItems: 'start' }}>
            <div>
              <SectionHead eyebrow="Questions" title="Common answers" />
              <Faq items={FAQ} />
            </div>
            <div style={{ display: 'grid', gap: 14 }}>
              <div className="sh-panel">
                <div className="sh-panel-head"><Mail size={13} /> Channels</div>
                <div className="sh-panel-body">
                  <div className="sh-ledger">
                    <div className="sh-ledger-row"><span>Staffed support desk</span><b>not open</b></div>
                    <div className="sh-ledger-row"><span>Security disclosure</span><b>not published</b></div>
                    <div className="sh-ledger-row"><span>Status page</span><b>this site</b></div>
                    <div className="sh-ledger-row"><span>Community channels</span><b>not published</b></div>
                  </div>
                </div>
                <div className="sh-panel-foot">
                  Channels publish here the moment they can be answered — and before any payment is
                  enabled.
                </div>
              </div>
              <RiskNotice title="Phishing">
                No one from this platform will contact you asking for a seed phrase, private key or
                one-time code, or direct you to a wallet address. There is no deposit address to
                share today.
              </RiskNotice>
              <div className="sh-card" style={{ padding: 18 }}>
                <span className="sh-icon-tile lime" aria-hidden="true"><ShieldAlert size={17} /></span>
                <b style={{ font: '650 13.5px/1.3 var(--font-ui)', color: 'var(--sh-silver-50)' }}>If something looks wrong</b>
                <p className="sh-small" style={{ margin: 0 }}>
                  Compare the figure against the public source, then check the console ledger. If the
                  two disagree, the ledger is the record of what actually posted.
                </p>
                <MLink to="/security" className="btn ghost sm">Security posture <ArrowRight size={13} /></MLink>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
