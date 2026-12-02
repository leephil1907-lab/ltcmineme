import { Award, Lock, Trophy } from 'lucide-react';
import { Badge, KeyValue, Panel } from '../components/ui';
import { ACHIEVEMENT_RULES, DISCLOSURES, LOYALTY_TIERS, tierProgress } from '../engine';

export default function Achievements() {
  // Progress is computed from measured allocation. No contracts are held yet,
  // so the measured total is genuinely zero — the same code path will read
  // real contract data once inventory and purchases exist.
  const measuredHashrateGH = 0;
  const { tier, next, pct } = tierProgress(measuredHashrateGH);

  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '72ch' }}>
          Loyalty and milestones with <b>published rules and disclosed value</b>. Progress is computed from
          measured events only — nothing here is granted, simulated or pre-earned. {DISCLOSURES.rewards}
        </p>
        <Badge tone="warn">progress: 0 (no account)</Badge>
      </div>

      <Panel title="Loyalty track" sub={`Measured allocation: ${measuredHashrateGH} GH/s`}
        action={<Badge tone="info">{tier.name}</Badge>}>
        <div className="tier-track">
          {LOYALTY_TIERS.map(t => {
            const reached = LOYALTY_TIERS.indexOf(t) <= LOYALTY_TIERS.indexOf(tier);
            const isCurrent = t.id === tier.id;
            return (
              <div key={t.id} className={`tier-step ${reached ? 'reached' : ''} ${isCurrent ? 'current' : ''}`}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <h4>{t.name}</h4>
                  {reached ? <Trophy size={14} className="accent" /> : <Lock size={13} className="muted" />}
                </div>
                <span className="th">{t.threshold.toLocaleString('en-US')} GH/s · −{t.feeDiscountPct}% maintenance</span>
                <p>{t.perks.join(' · ')}</p>
              </div>
            );
          })}
        </div>
        {next && (
          <div className="mt-16">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 7, fontSize: 12 }}>
              <span className="muted">Progress to <b style={{ color: 'var(--text)' }}>{next.name}</b></span>
              <span className="num">{measuredHashrateGH} / {next.threshold.toLocaleString('en-US')} GH/s — measured</span>
            </div>
            <div className="progress-track" style={{ height: 7 }}><i style={{ width: `${pct}%` }} /></div>
          </div>
        )}
      </Panel>

      <Panel title="Milestones" sub="Each rule is exact; progress updates only from measured events">
        <div className="badge-grid">
          {ACHIEVEMENT_RULES.map(x => (
            <div key={x.id} className="ach-card locked">
              <h4><Lock size={13} className="muted" /> {x.name}</h4>
              <p>{x.description}</p>
              <div className="row" style={{ justifyContent: 'space-between', fontSize: 11 }}>
                <span className="tx-ref">Rule: {x.rule}</span>
                <span className="num" style={{ color: 'var(--muted)' }}>0 / {x.target.toLocaleString('en-US')} {x.unit}</span>
              </div>
              <div className="progress-track"><i style={{ width: '0%' }} /></div>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid-2">
        <Panel title="Fee discount schedule" sub="Applies to maintenance on qualifying renewals — fixed, published, non-discretionary"
          action={<Award size={15} className="muted" />}>
          {LOYALTY_TIERS.map(t => (
            <KeyValue key={t.id} k={`${t.name} (≥ ${t.threshold.toLocaleString('en-US')} GH/s)`} v={<span className="num">−{t.feeDiscountPct}%</span>} />
          ))}
        </Panel>
        <Panel title="Rewards policy" sub="How value is granted — and never granted">
          <div className="methodology" style={{ fontSize: 12.3 }}>
            Rewards exist only against the published rules above: maintenance discounts apply automatically at
            qualifying renewals, milestone bonuses credit once to the wallet ledger when the measured rule is met,
            and referral rewards require the referred account to activate a real contract. No achievement grants
            return multipliers. No badge implies a performance guarantee. And because no account exists yet, no
            reward of any kind has been granted, promised or simulated.
          </div>
        </Panel>
      </div>
    </div>
  );
}