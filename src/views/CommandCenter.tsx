import { Activity, BellOff, Blocks, Coins, Cpu, Database, Wallet } from 'lucide-react';
import { LiveTag } from '../components/LiveTag';
import { Badge, EmptyState, Panel, SkeletonBlock, Stat } from '../components/ui';
import { formatHashrate, formatNumber, networkHashrateFromDifficulty } from '../engine';
import { useChainStats, useLtcMarket } from '../engine/live';

const CONNECTIONS = [
 {icon:<Cpu size={16}/>,name:'Mining pool',state:'Coming soon',detail:'Mining power and reward tracking will appear here when the pool connection is ready.'},
 {icon:<Wallet size={16}/>,name:'Payments and wallet',state:'Coming soon',detail:'Deposits, withdrawals and reward payments will be enabled after payment processing is connected.'},
 {icon:<Database size={16}/>,name:'Account history',state:'Preparing',detail:'Your account activity will be listed here as soon as mining and payment activity begins.'}
];
export default function CommandCenter(){
 const market=useLtcMarket(),chain=useChainStats(),m=market.data,c=chain.data;
 return <div className="stack account-dashboard">
  <section className="account-welcome">
   <div className="account-welcome-copy"><span className="account-kicker">WELCOME TO SILVERHASH</span><h2>Your Litecoin journey starts here.</h2><p>Keep an eye on the Litecoin market, explore mining plans and estimate potential rewards — all from one place.</p><div className="account-welcome-actions"><a className="btn primary" href="#/mining-plans">Explore mining plans</a><a className="btn secondary" href="#/calculator">Estimate rewards</a></div></div>
   <div className="account-welcome-art" aria-hidden="true"><div className="account-orbit orbit-one"/><div className="account-orbit orbit-two"/>
    <svg viewBox="0 0 360 270"><defs><linearGradient id="dashCoin" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset=".52" stopColor="#C6D3DF"/><stop offset="1" stopColor="#72879B"/></linearGradient><linearGradient id="dashRig" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#405B70"/><stop offset="1" stopColor="#142434"/></linearGradient></defs><ellipse cx="180" cy="242" rx="120" ry="16" fill="#02080e" opacity=".5"/><g transform="translate(34 70)"><path d="M20 48 150 0l132 49-132 61L20 48Z" fill="#58748A"/><path d="m20 48 130 62v105L20 151V48Z" fill="#20384B"/><path d="m150 110 132-61v102l-132 64V110Z" fill="#122537"/><path d="m38 60 112 54v80L38 141V60Z" fill="url(#dashRig)"/>{Array.from({length:4},(_,i)=><g key={i}><path d={`M48 ${76+i*17}l92 45`} stroke="#A3BED0" strokeOpacity=".5" strokeWidth="2"/><path d={`M174 ${122+i*17}l88 -42`} stroke="#7395AB" strokeWidth="2" strokeOpacity=".6"/><circle cx="184" cy={126+i*17} r="3" fill="#55D9ED"/></g>)}</g><g transform="translate(218 16)"><circle cx="58" cy="58" r="56" fill="#31D4EC" opacity=".13"/><circle cx="58" cy="58" r="43" fill="url(#dashCoin)" stroke="#F3FAFF" strokeWidth="2"/><circle cx="58" cy="58" r="35" stroke="#597185" strokeOpacity=".5"/><path d="M54 27h15c14 0 22 7 22 18 0 8-5 14-14 16 11 2 17 9 17 19 0 13-10 21-27 21H54v12H42v-12h-9V89h9V40h-9V29h9V18h12v9Zm0 13v17h13c8 0 12-3 12-9s-4-8-12-8H54Zm0 30v21h13c10 0 15-4 15-11s-5-10-15-10H54Z" fill="#203A4D"/></g></svg>
    <div className="account-art-label"><span>BUILT FOR LITECOIN</span><b>Ł</b></div></div>
  </section>
  <div className="account-section-heading"><div><span className="account-kicker">LIVE MARKET SNAPSHOT</span><h3>Litecoin today</h3><p>Current market and network information, refreshed from public data.</p></div><div className="row" style={{gap:8}}><LiveTag feed={market} source={m?.source}/><LiveTag feed={chain} source={c?.source}/></div></div>
  <div className="grid-4 account-stats">
   <Stat label="Litecoin price" icon={<Coins size={16}/>} value={m?<span className="num">${m.priceUsd.toFixed(2)}</span>:<SkeletonBlock style={{width:90,height:26}}/>} trend={m?`${m.changePct24h>=0?'+':''}${m.changePct24h.toFixed(2)}% today`:undefined} tone={m&&m.changePct24h>=0?'good':'bad'}/>
   <Stat label="Network hashrate" icon={<Cpu size={16}/>} value={c?<span className="num">{formatHashrate(c.networkHashrateHs??networkHashrateFromDifficulty(c.difficulty))}</span>:<SkeletonBlock style={{width:90,height:26}}/>}/>
   <Stat label="Mining difficulty" icon={<Activity size={16}/>} value={c?<span className="num">{formatNumber(c.difficulty,0)}</span>:<SkeletonBlock style={{width:90,height:26}}/>}/>
   <Stat label="Latest block" icon={<Blocks size={16}/>} value={c?<span className="num">{formatNumber(c.blockHeight,0)}</span>:<SkeletonBlock style={{width:90,height:26}}/>} detail={c?c.bestBlockTime.slice(11,19)+' UTC':undefined}/>
  </div>
  <Panel title="Your mining activity" sub="Your mining power, active plans and rewards will appear here when mining is available." action={<Badge tone="warn">Not available yet</Badge>}><EmptyState title="No mining activity yet" desc="There are no active mining plans on this account. You can still follow live Litecoin data and use the reward calculator while mining plans are being prepared." action={<a className="btn secondary sm" href="#/mining-plans">Check plan availability</a>}/></Panel>
  <div className="grid-3 account-connection-grid">{CONNECTIONS.map(item=><article className="account-connection-card" key={item.name}><span className="account-connection-icon">{item.icon}</span><div><b>{item.name}</b><p>{item.detail}</p></div><span className="account-connection-state">{item.state}</span></article>)}</div>
  <div className="account-footnote"><BellOff size={14}/> Only real account and network information is displayed. No sample balances or estimated payouts are presented as actual earnings.</div>
 </div>;
}