import {useState,useEffect,useMemo,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {AnimatePresence,motion,MotionConfig,useReducedMotion,animate} from 'motion/react'
import {Presentation,Activity,ArrowRight,Box,ChartNoAxesCombined,ChevronRight,CircleAlert,Download,Factory,Layers,LayoutDashboard,Pause,Play,SlidersHorizontal,Target,X} from 'lucide-react'
import '@fontsource-variable/manrope'
import '@fontsource/ibm-plex-mono/400.css'
import './style.css'
import './cinema.css'
import Show from './Show'
import type {Quality} from './Optics'
import {standalone,api,estimate,fleets,fmt,inputs,stations,type Config,type Study,type Fleet} from './data'
import Wafer from './Wafer'
import Replay,{Graphics,Scene} from './Replay'
import Trend from './Trend'

const tabs=[['Command',LayoutDashboard],['Factory',Factory],['Simulation',Activity],['Investment',ChartNoAxesCombined],['Evidence',Target]] as const
const fields:[keyof Config,string,number,number][]=[
 ['budget','Capital limit · CU',0,10000],['demand','Lots released per day',1,50],['days','Operating days',1,90],
 ['replications','Paired replications',2,30],['seed','Random seed',0,999999]]
const kpis=[['throughput','Good lots / day',1,''],['cycle','Cycle time',1,'h'],['wip','Average WIP',1,'lots'],['fulfillment','Demand filled',100,'%']] as const

function Logo({home}:{home:()=>void}){
 return <button className="logo" aria-label="SiliconFlow introduction" onClick={home}><svg width="37" height="38" viewBox="0 0 40 42" fill="none" strokeWidth="3.2">
 <motion.path initial={{pathLength:0}} animate={{pathLength:1}} transition={{duration:1}} stroke="#5ff9dc" d="M35 11 20 3 4 12v8l16 9 7-4-15-9 8-4 15 8"/>
 <motion.path initial={{pathLength:0}} animate={{pathLength:1}} transition={{duration:1}} stroke="#80caff" d="M4 30l16 9 16-9v-9"/></svg>Silicon<span>Flow</span></button>
}

function Intro({enter,still,config}:{enter:(fly:boolean)=>void;still:boolean;config?:Config & {stations:unknown[]}}){
 const [paused,hold]=useState(false)
 const [elapsed,step]=useState(0)
 useEffect(()=>{
  if(still||paused)return
  const timer=setInterval(()=>step(n=>n<50||config?n+1:n),100)
  return ()=>clearInterval(timer)
 },[paused,still,config])
 useEffect(()=>{if(elapsed>=125&&!paused&&config)enter(true)},[elapsed,paused,config,enter])
 return <motion.main className={'intro '+(paused?'frozen ':'')+(still?'static':'opening')} exit={{opacity:0,scale:still?1:1.025}} transition={{duration:.36}}>
 <Wafer still={still}/>
 <div className="introNav"><Logo home={()=>enter(false)}/><div className="flex gap-2">
 {!still&&<button className="quiet" aria-label={paused?'Resume intro':'Pause intro'} onClick={()=>hold(!paused)}>{paused?<Play/>:<Pause/>}</button>}
 <button className="quiet" onClick={()=>enter(false)}>Skip intro <ChevronRight/></button></div></div>
 <div className="hero">
 <div><small className="kicker"><i/> Semiconductor Manufacturing Intelligence</small>
 <h1>SILICONFLOW</h1><h2>Manufacturing. <em>Reengineered.</em></h2>
 <button className="primary enter" onClick={()=>enter(true)}>Enter Control Center <ArrowRight/></button>
 </div>
 </div>
 <footer><div className="flex flex-wrap gap-x-9 gap-y-3">{config&&<>
 <span><b>{String(config.stations.length).padStart(2,'0')}</b> workstations</span>
 <span><b>{config.days}</b> operating days</span><span><b>{config.replications}</b> paired runs</span></>}</div>
 <small><i/> Synthetic factory</small></footer>
 {!still&&<div className="filmProgress" style={{width:Math.min(100,elapsed*.8)+'%'}}/>}
 </motion.main>
}
function NumberValue({value,still}:{value:number;still:boolean}){
 const ref=useRef<HTMLSpanElement>(null)
 useEffect(()=>{
  if(still)return
  const ctrl=animate(0,value,{duration:.65,ease:'easeOut',onUpdate:n=>{if(ref.current)ref.current.textContent=n.toFixed(2)}})
  return ()=>ctrl.stop()
 },[value,still])
 return <span ref={ref}>{fmt(value)}</span>
}
function Cards({r,still}:{r:Study;still:boolean}){
 return <div className="cards">{kpis.map(([key,title,mul,unit],i)=>{
 const mean=estimate(r,key).mean,base=estimate(r,key,'Baseline').mean,delta=estimate(r,key,'Change').mean
 const up=i===0||i===3
 return <section className="panel" key={key}><small>{title}</small>
 <div className="value">{mean==null?'—':<NumberValue value={mean*mul} still={still}/>} <span className="unit">{unit}</span></div>
 <div className="flex gap-3 items-center flex-wrap"><b className={delta==null||delta===0?'':(delta>0)===up?'green':'amber'}>{delta===null?'—':(delta>0?'+':'')+fmt(delta*mul)+(i===3?' pp':'')}</b>
 <span className="muted">vs {base==null?'—':fmt(base*mul)} baseline</span></div></section>
 })}</div>
}
function Command({r,still,go,fleet,lite,arrival}:{fleet:Fleet;lite:boolean;arrival:boolean;r:Study;still:boolean;go:(n:number)=>void}){
 const base=stations(r,'Baseline'),plan=stations(r,'Optimized')
 const data=useMemo(()=>[Array.from({length:r.config.replications},(_,i)=>i+1),...fleets.map(f=>r.runs.filter(n=>n.scenario===f).map(n=>n.throughput))],[r])
 const additions=plan.map((s,i)=>s.machines>base[i].machines?s.station+' +'+(s.machines-base[i].machines):'').filter(Boolean)
 const limit=Math.min(...base.map(s=>s.effective))
 return <>
 <div className="strip"><Cards r={r} still={still}/></div>
 <Replay key={fleet} command arrival={arrival} r={r} still={still} lite={lite} fleet={fleet} timeline={false}/>
 <div className="goal"><small>Optimized output</small><meter min={0} max={r.config.demand} value={estimate(r,'throughput').mean??0}/><b>{fmt(estimate(r,'throughput').mean)} / {r.config.demand} good lots per day</b></div>
 <div className="advisory"><CircleAlert size={17}/><span>Baseline · {base.filter(s=>s.constraint).map(s=>s.station).join(' + ')} at {fmt(limit)} effective lots/day. {limit<=r.config.demand?'Releases meet or exceed capacity. Backlog can grow.':'Releases are below capacity.'}</span></div>
 <details className="analytics"><summary>Scientific analytics · utilization, output and investment</summary>
 <div className="split"><section className="panel"><div className="between"><h3>Output by paired run</h3><small>Good lots/day</small></div>
 <Trend data={data} labels={['Baseline','Optimized']} x="Pair"/>
 <p>Each point is a full empty-start run. Paired changes compare the same random streams.</p></section>
 <section className="panel recommendation"><small className="green">Investment recommendation</small>
 <div className="value">{r.costs.capital} <span className="unit">CU / {r.config.budget} limit</span></div>
 {additions.length?additions.map(n=><div key={n} className="pair"><span>{n}</span><ChevronRight size={15}/></div>):<p>Keep the installed fleet.</p>}
 <button className="textBtn" onClick={()=>go(3)}>Explore the plan <ArrowRight/></button></section></div>
 <div className="split"><section className="panel"><div className="between"><h3>Productive utilization</h3><small>Baseline / Plan</small></div>
 {base.map((s,i)=><div className="barRow" key={i}><span>{s.station}</span><div><motion.i initial={{width:0}} animate={{width:s.utilization*100+'%'}}/><motion.i initial={{width:0}} animate={{width:plan[i].utilization*100+'%'}}/></div><small>{fmt(s.utilization*100,1)} / {fmt(plan[i].utilization*100,1)}%</small></div>)}</section>
 <section className="panel"><h3 className="flex items-center gap-3"><CircleAlert className="amber"/> Operating limits</h3>
 <p>Baseline constraint</p><b>{base.filter(b=>b.constraint).map(b=>b.station).join(' · ')}</b>
 <p>{fmt(limit)} effective lots/day against {r.config.demand} releases/day. {limit<=r.config.demand?'The baseline can accumulate backlog.':'The baseline has capacity headroom.'}</p>
 <p>Cycle time covers completed lots only. Closing inventory includes unfinished work.</p>
 <button className="textBtn" onClick={()=>go(1)}>Inspect factory <Box/></button></section></div></details></>
}
function Investment({r,lite,still,apply}:{r:Study;lite:boolean;still:boolean;apply:(c:Config)=>void}){
 const [budget,set]=useState(r.config.budget),[idx,pick]=useState(0)
 const data=useMemo(()=>[r.frontier.map(d=>d.budget),r.frontier.map(d=>d.expected_good)],[r])
 const ci=estimate(r,'throughput','Change')
 return <>
 {standalone?<section className="panel"><b>Recorded investment plan · {r.config.budget} CU ceiling</b><p>Changing the budget and solving a new allocation require the local Python backend.</p></section>:<section className="panel between"><label>Capital ceiling · CU <input aria-label="Capital ceiling" type="number" min="0" max="10000" value={budget} onChange={e=>set(+e.target.value)}/></label>
 <button className="primary" disabled={budget<0||budget>10000} onClick={()=>apply({...inputs(r.config),budget})}>Solve &amp; simulate <ArrowRight/></button></section>}
 <section className="panel"><h3>Effective capacity · lots per day</h3>
 {stations(r,'Optimized').map((s,i)=>{
  const b=stations(r,'Baseline')[i],max=Math.max(...r.design.map(d=>d.effective))
  return <div className="barRow" key={i} title={s.station+' · '+(s.machines-b.machines)+' new tools'}>
   <span>{s.station} (+{s.machines-b.machines})</span><div><i style={{width:100*b.effective/max+'%'}}/><i style={{width:100*s.effective/max+'%'}}/></div><small>{fmt(b.effective,1)} → {fmt(s.effective,1)}</small></div>
 })}<p>Blue shows baseline capacity. Green shows planned capacity. Parentheses show additional machines.</p></section>
 <div className="twins">{fleets.map(f=>{
 const rows=stations(r,f)
 return <section key={f} className="panel"><div className="between"><h3>{f}</h3><small>{rows.reduce((a,b)=>a+b.machines,0)} machines</small></div>
 <Scene compact rows={rows} selected={idx} pick={pick} lite={lite} time={0} still={still}/>
 {rows.map((s,i)=><button key={i} className={'row '+(idx===i?'chosen':'')} onClick={()=>pick(i)}><span>{s.station}</span><strong>{s.machines} tools · {fmt(s.effective)} lots/day</strong></button>)}</section>
 })}</div>
 <div className="split"><section className="panel"><h3>Planned good lots/day by budget limit</h3><Trend data={data} labels={['Good lots/day']} x="CU"/>
 <p>Sampled budget limits. Connecting lines guide the eye. Discrete investments create steps.</p>
 {r.frontier.map(d=><div className="pair" key={d.budget}><span>{d.budget} CU ceiling</span><b>{d.capital} spent · {fmt(d.expected_good)} good/day</b></div>)}</section>
 <section className="panel"><small>Selected plan</small><h2>{r.costs.capital} CU capital</h2>
 <p>{r.costs.daily_cost} CU/day operating · {r.costs.horizon_cost} CU including capital over {r.config.days} days.</p>
 <b>Gain {fmt(ci.mean)} good lots/day</b><p>Paired 95% interval [{fmt(ci.lower)}, {fmt(ci.upper)}]</p>
 <p>SCIP maximizes effective gross flow up to releases, then minimizes purchase and operating cost. This objective excludes startup effects and financial return. CU are synthetic cost units.</p></section></div></>
}

function Evidence({r}:{r:Study}){
 return <><section className="panel"><div className="between"><h3>Paired changes · 95% confidence</h3>
 <a download="siliconflow-study.json" className="textBtn" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(r,null,2))}><Download/> Study JSON</a></div>
 <p>Optimized minus baseline. Intervals are pointwise Student estimates across valid replication pairs. Demand filled and yield are fractions.</p>
 {r.summary.filter(e=>e.scenario==='Change').map(e=><div className="pair" key={e.metric}><span>{e.metric.replaceAll('_',' ')}</span><strong>{fmt(e.mean,3)} [{fmt(e.lower,3)}, {fmt(e.upper,3)}] · n={e.n}</strong></div>)}</section>
 <section className="panel"><h3>Scope of evidence</h3>
 <p>This synthetic sequential route starts empty with fixed releases, lognormal process durations, productive-hour failures and maintenance, and final inspection. Unfinished lots contribute to WIP. Completion-based outcomes exclude them. A dash indicates an undefined estimate.</p>
 <p>Random seeds test sampling variation. These intervals exclude plant calibration uncertainty. The repository’s scientific audit describes the reference configuration and its independent allocation check.</p></section></>
}
function Settings({c,apply,close}:{c:Config;apply:(v:Config)=>void;close:()=>void}){
 const [draft,edit]=useState(inputs(c))
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{ref.current?.showModal()},[])
 return <dialog ref={ref} onCancel={close} aria-label="Study settings"><form onSubmit={e=>{e.preventDefault();apply(draft);close()}}>
 <div className="between"><h2>Study settings</h2><button type="button" aria-label="Close" onClick={close}><X/></button></div>
 {fields.map(([k,name,min,max])=><label className="pair" key={k}>{name}<input type="number" min={min} max={max} required step={k==='budget'?.01:1} value={draft[k]} onChange={e=>edit({...draft,[k]:+e.target.value})}/></label>)}
 <p>The two designs share release rates and paired streams. Inputs stay in this session.</p>
 <button className="primary">Run study <ArrowRight/></button></form></dialog>
}

function App(){
 const os=useReducedMotion()
 const [quality,qualitySet]=useState<Quality>('Balanced')
 const [arrival,fly]=useState(false),[show,present]=useState(false)
 const [still,freeze]=useState(!!os),[lite,light]=useState(false)
 const [inside,enter]=useState(location.hash==='#control'),[page,go]=useState(0),[settings,open]=useState(false)
 const [r,set]=useState<Study>(),[current,apply]=useState<Config>(),[failed,fail]=useState(''),[loading,load]=useState(true)
 const [fleet,choose]=useState<Fleet>('Optimized'),[retry,again]=useState(0)
 useEffect(()=>{
  const abort=new AbortController()
  fail('');load(true)
  async function study(){
   const cfg=current??inputs(await api<Config>('config',undefined,abort.signal))
   const result=await api<Study>('study',cfg,abort.signal)
   if(!abort.signal.aborted){set(result);load(false)}
  }
  study().catch(e=>{if(!abort.signal.aborted){fail(e.message);load(false)}})
  return ()=>abort.abort()
 },[current,retry])
 useEffect(()=>{window.scrollTo(0,0)},[page,inside])
 function navigate(v:boolean){history.replaceState(null,'',v?'#control':location.pathname);enter(v)}
 const quiet=still||lite
 const titles=['Command center','Factory inspection','Simulation replay','Investment planning','Statistical evidence']
 if(show&&r)return <Graphics.Provider value={quality}><Show r={r} lite={lite} still={quiet} exit={()=>present(false)}/></Graphics.Provider>
 return <Graphics.Provider value={quality}><MotionConfig reducedMotion={quiet?'always':'never'}><AnimatePresence mode="wait">
 {!inside?<Intro key="intro" enter={v=>{fly(v);go(0);navigate(true)}} still={quiet} config={r?.config}/>:<motion.div key="control" initial={{opacity:0}} animate={{opacity:1}} className="shell">
 <header><Logo home={()=>navigate(false)}/><nav>{tabs.map(([name,Icon],i)=><button key={name} aria-current={page===i?'page':undefined} onClick={()=>go(i)}><Icon/>{name}</button>)}</nav>
 <div className="actions"><button className="chip" aria-label="Presentation mode" disabled={loading||!r} onClick={()=>present(true)}><Presentation/> Present</button>
 <select aria-label="Graphics quality" disabled={lite} value={quality} onChange={e=>qualitySet(e.target.value as Quality)}><option>Performance</option><option>Balanced</option><option>Cinematic Ultra</option></select>
 <button className="chip" aria-label="Reduced motion" aria-pressed={still} onClick={()=>freeze(!still)}>{still?<Play/>:<Pause/>} Motion</button>
 <button className="chip" aria-pressed={lite} onClick={()=>light(!lite)}><Layers/> Lite</button></div></header>
 <main className={'work '+(page===0?'command':'')}><div className="between"><div><small className="kicker"><i/>{loading?'Loading':failed?'Study error':standalone?'Precomputed demo':'Study complete'} · Synthetic data</small>
 <h1>{titles[page]}</h1></div>
 <div className="flex gap-3 flex-wrap">{page<=2&&<div className="switch">{fleets.map(f=><button key={f} aria-pressed={fleet===f} onClick={()=>choose(f)}>{f}</button>)}</div>}
 {standalone?<a className="chip" href="https://github.com/kimoumy-prog/SiliconFlow#launch-the-control-center-on-windows" target="_blank" rel="noopener noreferrer">Run locally <ArrowRight/></a>:<button className="primary" disabled={!r||loading} onClick={()=>open(true)}><SlidersHorizontal/> Configure</button>}</div></div>
 {loading?<section className="panel" role="status"><p>{standalone?'Loading the recorded study…':'Solving the allocation and running paired simulations…'}</p><progress/></section>:failed?<section role="alert" className="panel"><p>{failed} {!standalone&&'Check FastAPI on port 8000.'}</p><button className="primary" onClick={()=>again(retry+1)}>Retry</button> <button onClick={()=>{apply(undefined);again(retry+1)}}>Reset inputs</button></section>:r&&<>
 {standalone&&<small>Explore recorded results. Custom settings, new simulations and optimization require the local Python backend.</small>}
 <div className="meta">{r.config.days} days <span>/</span> {r.config.demand} lots per day <span>/</span> {r.config.replications} paired runs <span>/</span> Seed {r.config.seed} <span>/</span> {r.config.budget} CU limit {page===0&&<strong>Optimized means vs baseline</strong>}</div>
 <motion.div key={page} className="stack" initial={{opacity:0,y:quiet?0:10}} animate={{opacity:1,y:0}} transition={{duration:.32}}>
 {page===0?<Command r={r} still={quiet} go={go} fleet={fleet} lite={lite} arrival={arrival}/>:page<3?<Replay key={fleet} r={r} fleet={fleet} timeline={page===2} still={quiet} lite={lite}/>:page===3?<Investment r={r} still={quiet} lite={lite} apply={apply}/>:<Evidence r={r}/>}
 </motion.div></>}
 {settings&&r&&<Settings c={r.config} apply={apply} close={()=>open(false)}/>}
 </main></motion.div>}
 </AnimatePresence></MotionConfig></Graphics.Provider>
}
createRoot(document.getElementById('root')!).render(<App/>)

