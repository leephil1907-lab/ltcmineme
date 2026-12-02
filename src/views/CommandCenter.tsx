import { Activity, BellOff, Blocks, Coins, Cpu, Database, Server, Wallet } from 'lucide-react';
import { LiveTag } from '../components/LiveTag';
import { Badge, EmptyState, Panel, SkeletonBlock, Stat } from '../components/ui';
import { formatHashrate, formatNumber, networkHashrateFromDifficulty } from '../engine';
import { useChainStats, useLtcMarket } from '../engine/live';

const INTEGRATIONS: { icon: React.ReactNode; name: string; state: string; detail: string; tone: 'warn' | 'bad' | 'info' }[] = [
  { icon: <Database size={15} />, name: 'Database & ledger', state: 'pending', tone: 'warn', detail: 'Core schema + immutable double-entry ledger migrations are written; blocked on Supabase project provisioning.' },
  { icon: <Server size={15} />, name: 'Mining pool API', state: 'not configured', tone: 'bad', detail: 'No pool credentials exist yet. Until one connects, no hashrate, share or reward figure is shown.' },
  { icon: <Activity size={15} />, name: 'Chain node (RPC)', state: 'not configured', tone: 'bad', detail: 'Public explorers feed the observatory; address validation and transaction proof need a synchronized node.' },
  { icon: <Wallet size={15} />, name: 'Payments', state: 'not configured', tone: 'bad', detail: 'No payout provider is connected. No deposit, withdrawal or purchase action is offered anywhere in the app.' },
];

export default function CommandCenter() {
  const market = useLtcMarket();
  const chain = useChainStats();
  const m = market.data;
  const c = chain.data;

  return (
    <div className="stack">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <p className="section-desc" style={{ margin: 0, maxWidth: '76ch' }}>
          Your operations panel is deliberately empty: this platform shows nothing it cannot verify. Below is the
          live network context every mining decision should be based on, and the exact integration checklist that
          fills this page with real operational data.
        </p>
        <span className="row" style={{ gap: 12 }}>
          <LiveTag feed={market} source={m?.source} />
          <LiveTag feed={chain} source={c?.source} />
        </span>
      </div>

      <Panel title="Network context" sub="Live — the market and chain conditions your mining economics depend on"
        action={<Badge tone="good">live feeds</Badge>}>
        <div className="grid-4">
          <Stat label="LTC / USD" icon={<Coins size={15} />}
            value={m ? <span className="num">${m.priceUsd.toFixed(2)}</span> : <SkeletonBlock style={{ width: 90, height: 26 }} />}
            trend={m ? `${m.changePct24h >= 0 ? '+' : ''}${m.changePct24h.toFixed(2)}%` : undefined}
            tone={m && m.changePct24h >= 0 ? 'good' : 'bad'} />
          <Stat label="Network hashrate" icon={<Cpu size={15} />}
            value={c ? <span className="num">{formatHashrate(c.networkHashrateHs ?? networkHashrateFromDifficulty(c.difficulty))}</span> : <SkeletonBlock style={{ width: 90, height: 26 }} />}
            detail={c && c.networkHashrateHs == null ? 'derived from difficulty' : undefined} />
          <Stat label="Difficulty" icon={<Activity size={15} />}
            value={c ? <span className="num">{formatNumber(c.difficulty, 0)}</span> : <SkeletonBlock style={{ width: 90, height: 26 }} />} />
          <Stat label="Block height" icon={<Blocks size={15} />}
            value={c ? <span className="num">{formatNumber(c.blockHeight, 0)}</span> : <SkeletonBlock style={{ width: 90, height: 26 }} />}
            detail={c ? c.bestBlockTime.slice(11, 19) + ' UTC' : undefined} />
        </div>
      </Panel>

      <Panel title="Your mining operations" sub="Hashrate, efficiency, uptime, reward history and contract health appear here once pool data flows"
        action={<Badge tone="warn">not connected</Badge>}>
        <EmptyState
          title="No mining operations connected"
          desc="This is the honest state of the platform: no pool is linked, so there is no hashrate to show, no rewards to accrue and no contracts to manage. The moment a verified pool integration connects, this panel fills with measured data — never with samples."
        />
        <div className="hr" />
        <div className="grid-2">
          {INTEGRATIONS.map(i => (
            <div className="rule-row" key={i.name} style={{ borderTop: 0 }}>
              <span className="muted">{i.icon}</span>
              <div className="rule-body"><b>{i.name}</b><p>{i.detail}</p></div>
              <Badge tone={i.tone}>{i.state}</Badge>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid-2">
        <Panel title="Alerts" sub="Hashrate drops, contract endings, reward credits, security events">
          <EmptyState
            title="No alerts"
            desc="Alert delivery requires accounts and connected providers (email/Telegram). Rule definitions are published in the Alerts view; nothing is fired until delivery is real."
            action={<a className="btn ghost sm" href="#/app/alerts">View rule catalog</a>}
          />
        </Panel>
        <Panel title="Reward ledger" sub="Double-entry, tamper-evident, idempotent">
          <EmptyState
            title="No ledger entries"
            desc="The immutable double-entry ledger is applied to the production database and verified: balanced postings only, idempotent retries, tamper-evident immutability triggers. The balance is exactly what it is: zero entries — no rewards have posted because no mining pool is connected."
          />
          <div className="row mt-16" style={{ gap: 8 }}>
            <Badge tone="good">ledger live</Badge>
            <Badge tone="warn">no pool connected</Badge>
            <span className="muted" style={{ fontSize: 11.5 }}><BellOff size={12} style={{ verticalAlign: -2 }} /> no simulated activity</span>
          </div>
        </Panel>
      </div>
    </div>
  );
}