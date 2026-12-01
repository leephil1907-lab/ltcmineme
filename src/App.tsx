import { useState } from 'react';
import { ArrowUpRight, Activity, ChevronDown, Menu, ShieldCheck, Cpu, ChartNoAxesCombined, Zap, CircleDollarSign, Globe2, ArrowRight, Check, X } from 'lucide-react';

const nav = ['Mining','Markets','Transparency','About'];
const features = [
  {icon:Activity,title:'Mining performance',desc:'Track hashrate, accepted shares, uptime and rewards in one operations view.'},
  {icon:ChartNoAxesCombined,title:'Mining intelligence',desc:'Understand difficulty, network trends and contract economics with scenario analysis.'},
  {icon:ShieldCheck,title:'Verifiable operations',desc:'A clear audit trail for contracts, reward events and payment transactions.'},
  {icon:Cpu,title:'Infrastructure detail',desc:'Explore the equipment, pool connections and operational data behind mining.'},
];
function App(){
 const [menu,setMenu]=useState(false);
 const [period,setPeriod]=useState('30 days');
 return <div className="app-shell">
  <div className="announcement"><span className="pulse"/> Platform concept in development <span className="announce-sep">·</span> Transparent mining infrastructure <ArrowUpRight size={13}/></div>
  <header className="nav-wrap"><a className="brand" href="#top"><span className="brand-mark">L</span><span>LTC<span className="brand-light">MINE</span><small>ME</small></span></a>
   <nav className="desktop-nav">{nav.map(n=><a key={n} href={'#'+n.toLowerCase()}>{n}</a>)}</nav>
   <div className="nav-actions"><a className="login" href="#access">Sign in</a><a className="nav-cta" href="#access">Get started <ArrowUpRight size={15}/></a><button className="menu-btn" onClick={()=>setMenu(!menu)} aria-label="Toggle menu">{menu?<X/>:<Menu/>}</button></div>
  </header>
  {menu&&<div className="mobile-menu">{nav.map(n=><a onClick={()=>setMenu(false)} key={n} href={'#'+n.toLowerCase()}>{n}</a>)}<a href="#access">Sign in / Create account</a></div>}
  <main id="top">
   <section className="hero">
    <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> SCRYPT MINING · LITECOIN</div>
     <h1>Mining power.<br/><em>Clear by design.</em></h1>
     <p className="hero-text">A modern mining experience built around transparent infrastructure, measurable performance and smarter tools for every contract.</p>
     <div className="hero-buttons"><a className="button-primary" href="#mining">Explore mining <ArrowRight size={17}/></a><a className="button-secondary" href="#transparency">How it works <ArrowUpRight size={16}/></a></div>
     <div className="hero-note"><ShieldCheck size={16}/><span>Performance data and projections are clearly separated from verified results.</span></div>
    </div>
    <div className="hero-visual"><div className="visual-glow"/><div className="visual-grid"/><div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="core"><div className="core-symbol">Ł</div><div className="core-ring"/></div>
     <div className="floating-card card-hash"><span className="card-label"><span className="live-dot"/> NETWORK VIEW</span><strong>SCRYPT</strong><small>Litecoin · mining algorithm</small></div>
     <div className="floating-card card-status"><span className="status-icon"><Activity size={15}/></span><div><b>Operations overview</b><small>Data integrations pending</small></div><span className="status-pill">PREVIEW</span></div>
     <div className="visual-caption"><span>01 / INFRASTRUCTURE</span><span>CONCEPT INTERFACE</span></div>
    </div>
   </section>
   <section className="ticker"><div><span>NETWORK INTELLIGENCE</span><b>Litecoin</b><span>PROOF OF WORK</span><b>Scrypt</b><span>TRANSPARENCY</span><b>By design</b><span>NETWORK INTELLIGENCE</span><b>Litecoin</b></div></section>
   <section className="metrics-section" id="markets"><div className="section-head"><div><div className="eyebrow">NETWORK SNAPSHOT</div><h2>Know the network.<br/><em>Understand the context.</em></h2></div><div className="snapshot-note">Market and network data integrations are not connected yet. Values below intentionally remain unpopulated.</div></div>
    <div className="metrics-grid"><Metric title="LTC market price" value="—" unit="USD"/><Metric title="Network hashrate" value="—" unit="H/s"/><Metric title="Current difficulty" value="—" unit=""/><Metric title="Latest block" value="—" unit="height"/></div>
   </section>
   <section className="features-section" id="mining"><div className="section-head"><div><div className="eyebrow">PLATFORM CAPABILITIES</div><h2>Beyond a mining plan.<br/><em>A complete operations layer.</em></h2></div><a className="text-link" href="#transparency">Platform vision <ArrowUpRight size={16}/></a></div>
    <div className="feature-grid">{features.map((f,i)=><article className="feature-card" key={f.title}><div className="feature-top"><span className="feature-icon"><f.icon size={19}/></span><span className="feature-number">0{i+1}</span></div><h3>{f.title}</h3><p>{f.desc}</p><div className="feature-line"/></article>)}</div>
   </section>
   <section className="insight-section" id="transparency"><div className="insight-art"><div className="insight-grid"/><div className="insight-ring"><span>Ł</span></div><div className="insight-tag">PROOF · DATA · CONTEXT</div></div><div className="insight-copy"><div className="eyebrow">TRANSPARENCY FIRST</div><h2>Confidence comes<br/>from <em>evidence.</em></h2><p>Mining contracts, operational performance, reward accounting and transaction records should be understandable and independently verifiable—not hidden behind marketing claims.</p><ul><li><Check size={16}/> Clearly itemized contract terms</li><li><Check size={16}/> Actual results separated from projections</li><li><Check size={16}/> Traceable transaction records</li><li><Check size={16}/> Operational status and incident history</li></ul></div></section>
   <section className="access-section" id="access"><div className="access-panel"><div className="eyebrow">THE NEXT GENERATION</div><h2>A smarter view of<br/><em>mining starts here.</em></h2><p>Account access, contract purchasing, wallet operations and real mining integrations will be enabled only after the underlying services are implemented and verified.</p><div className="hero-buttons"><a className="button-primary" href="mailto:hello@ltcmineme.com">Contact the team <ArrowUpRight size={17}/></a><a className="button-secondary" href="#top">Back to top ↑</a></div><div className="access-decoration">Ł</div></div></section>
  </main>
  <footer><div className="footer-brand"><span className="brand-mark">L</span><span>LTC<span className="brand-light">MINE</span><small>ME</small></span></div><div className="footer-copy">Mining infrastructure, made transparent.<br/>This is a development preview—not a live mining or financial service.</div><div className="footer-right">© {new Date().getFullYear()} LTCMineMe <span>DESIGNED FOR CLARITY</span></div></footer>
 </div>
}
function Metric({title,value,unit}:{title:string,value:string,unit:string}){return <div className="metric-card"><span>{title}</span><strong>{value}</strong><small>{unit||'Awaiting data source'}</small><div className="metric-mini"><span/></div></div>}
export default App;