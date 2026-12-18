import {Component,lazy,Suspense,useEffect,useMemo,useRef,useContext,createContext,useState,type ReactNode} from 'react'
import {Pause,Play,RotateCcw,Maximize,Minimize,Orbit,Scan,Video,SkipForward} from 'lucide-react'
import {api,frame,inputs,series,stations,type Study,type Fleet,type RecordSet} from './data'
import Trend from './Trend'
import Timeline from './Timeline'
import type {Quality} from './Optics'
import type {SceneProps,Shot} from './Factory'
export const Graphics=createContext<Quality>("Balanced")
const Factory=lazy(()=>import('./Factory'))
let supported:boolean|undefined
function webgl(){
 if(supported!==undefined)return supported
 try{const gl=document.createElement('canvas').getContext('webgl2');supported=!!gl;gl?.getExtension('WEBGL_lose_context')?.loseContext();return supported}catch{return false}
}
class Guard extends Component<{children:ReactNode;fallback:ReactNode}>{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?this.props.fallback:this.props.children}
}
export function Scene(props:SceneProps & {lite:boolean;arrival?:boolean;compact?:boolean}){
 const quality=useContext(Graphics)
 const labels=useRef<(HTMLButtonElement|null)[]>([])
 const host=useRef<HTMLDivElement>(null)
 const [shot,view]=useState<Shot>(props.arrival&&!props.still?'Arrival':'Overview')
 const [pause,hold]=useState(false),[full,expand]=useState(false)
 const auto=shot==='Arrival'||shot==='Tour'
 function change(s:Shot){view(s);hold(false)}
 function select(i:number){props.pick(i);change('Inspect')}
 useEffect(()=>{
  if(props.still)change('Overview')
 },[props.still])
 useEffect(()=>{
  const sync=()=>expand(document.fullscreenElement===host.current)
  document.addEventListener('fullscreenchange',sync)
  return ()=>document.removeEventListener('fullscreenchange',sync)
 },[])
 function fullscreen(){
  if(document.fullscreenElement)void document.exitFullscreen()
  else if(host.current?.requestFullscreen)void host.current.requestFullscreen().catch(()=>expand(v=>!v))
  else expand(v=>!v)
 }
 const mode=props.shot??shot
 const camera={quality:props.compact?'Performance' as const:quality,shot:mode,paused:props.paused??pause,
  changeShot:props.shot?undefined:change,labels,pick:select}
 const available=useMemo(()=>!props.lite&&webgl(),[props.lite])
 const flat=<div className="floor">{props.rows.map((r,i)=><button key={i} onClick={()=>props.pick(i)} className={props.selected===i?'chosen':''}>
  <small>{r.constraint?'◆ LIMIT':'ST '+(i+1)}</small><b>{r.station}</b>
  <span className="machines">{Array.from({length:r.machines},(_,j)=><i key={j} className={props.snapshot?.machines[i][j].state}/>)}</span>
  <small>{(100*r.utilization).toFixed(0)}% use {props.snapshot?' · Q '+props.snapshot.queues[i]:''}</small>
 </button>)}</div>
 return <div ref={host} className={'scene '+(full?'expanded ':'')+(props.compact?'compact':'')} onKeyDown={e=>{if(e.key==='Escape'){expand(false);change('Overview')}}}>
 {available?<Guard fallback={flat}><Suspense fallback={<p role="status">Preparing cleanroom…</p>}><Factory {...props} {...camera}/></Suspense></Guard>:flat}
 {available&&!props.compact&&!props.shot&&<>
 <div className="angles">
 <button title="Overview" aria-label="Overview camera" aria-pressed={shot==='Overview'} onClick={()=>change('Overview')}><Orbit/></button>
 <button title="Inspect selected station" aria-label="Inspection camera" aria-pressed={shot==='Inspect'} onClick={()=>change('Inspect')}><Scan/></button>
 {!props.still&&<button title="Cinematic orbit" aria-label="Cinematic orbit" aria-pressed={shot==='Tour'} onClick={()=>change('Tour')}><Video/></button>}
 {auto&&<><button aria-label={pause?'Resume camera':'Pause camera'} onClick={()=>hold(!pause)}>{pause?<Play/>:<Pause/>}</button>
 <button aria-label="Skip camera sequence" onClick={()=>change('Overview')}><SkipForward/></button></>}
 <button title="Fullscreen" aria-label={full?'Exit fullscreen':'Fullscreen'} onClick={fullscreen}>{full?<Minimize/>:<Maximize/>}</button>
 </div>
 {props.rows.map((row,i)=><button key={i} ref={el=>{labels.current[i]=el}} className={'tag '+(row.constraint?'limit ':'')+(i===props.selected?'active':'')} onClick={()=>select(i)} aria-label={'Inspect '+row.station}>
 <b>0{i+1}</b><span>{row.station.replace('Wafer ','')}</span>{row.constraint?' ◆':''}</button>)}
 </>}
 <small className="sceneLabel">Schematic · {available?'Drag to orbit / scroll to zoom':'2D layout'} </small></div>
}

export default function Replay({r,fleet,still,lite,timeline,command=false,arrival=false}:{command?:boolean;arrival?:boolean;r:Study;fleet:Fleet;still:boolean;lite:boolean;timeline:boolean}){
 const [run,setRun]=useState(0),[record,setRecord]=useState<RecordSet>(),[error,setError]=useState(false)
 const [playing,play]=useState(false),[speed,setSpeed]=useState(4),[idx,pick]=useState(0)
 const end=r.config.days*r.config.hours
 const [time,seek]=useState(Math.min(end,24))
 const rows=useMemo(()=>stations(r,fleet),[r,fleet])
 useEffect(()=>{
  const abort=new AbortController()
  setError(false);setRecord(undefined);play(false)
  api<RecordSet>('replay?optimized='+(fleet==='Optimized')+'&replication='+run,inputs(r.config),abort.signal)
    .then(setRecord).catch(()=>{if(!abort.signal.aborted)setError(true)})
  return ()=>abort.abort()
 },[fleet,r,run])
 useEffect(()=>{
  if(!playing)return
  const dt=still||lite?250:70
  let last=performance.now()
  const timer=setInterval(()=>{
   const now=performance.now(), elapsed=(now-last)/1000
   last=now
   if(!document.hidden)seek(t=>Math.min(end,t+speed*elapsed))
  },dt)
  return ()=>clearInterval(timer)
 },[playing,speed,still,lite,end])
 useEffect(()=>{if(time>=end)play(false)},[time,end])
 const snap=useMemo(()=>record&&frame(record.events,rows,time),[record,rows,time])
 const days=useMemo(()=>record&&series(record.events,r.config.days,r.config.hours),[r,record])
 const queueDays=useMemo(()=>record&&series(record.events,r.config.days,r.config.hours,idx),[r,record,idx])
 if(error)return <p role="alert">Replay unavailable. Check the API and reload.</p>
 if(!snap||!days||!record)return <p role="status">Replaying the selected seed…</p>
 const focus=rows[idx]
 const controls=<section className="panel controls">
 <button aria-label={playing?'Pause':'Play'} onClick={()=>{if(time>=end)seek(0);play(!playing)}}>{playing?<Pause/>:<Play/>}</button>
 <button aria-label="Restart" onClick={()=>{play(false);seek(0)}}><RotateCcw/></button>
 <b>{time.toFixed(1)} h</b><input aria-label="Production time" type="range" min="0" max={end} step=".05" value={time} onChange={e=>seek(+e.target.value)}/>
 <select aria-label="Playback speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.5,1,4,12,48].map(n=><option key={n} value={n}>{n} h/s</option>)}</select>
 <select aria-label="Replication" value={run} onChange={e=>setRun(+e.target.value)}>{Array.from({length:r.config.replications},(_,i)=><option key={i} value={i}>Run {i+1}</option>)}</select>
 </section>
 const studio=<Scene rows={rows} snapshot={snap} time={time} selected={idx} pick={pick} lite={lite} still={still} arrival={arrival}/>
 if(command)return <div className="studio">
  <div className="viewport">
   <div className="readout"><small>Replay / {fleet}</small><b>{snap.wip} WIP</b><b>{snap.good} passed</b><b>{snap.scrap} scrap</b></div>
   {studio}
   {controls}
  </div>
  <aside className="inspector"><div className="between"><small>Station / queued lots</small><small>Use</small></div>
   {rows.map((s,i)=><button key={i} className={'station '+(idx===i?'current':'')} onClick={()=>pick(i)}>
    <span>{s.constraint?'◆ ':''}{s.station}</span><b>{snap.queues[i]}</b><strong>{(s.utilization*100).toFixed(1)}%</strong>
    <i style={{width:s.utilization*100+'%'}}/></button>)}
   <h3>{focus.station}</h3>
   <small>{focus.effective.toFixed(2)} effective lots/day</small>
   <div className="tools">{snap.machines[idx].map((m,i)=><span className={m.state} key={i}>T{i+1} · {m.state==='start'||m.state==='resume'?'Lot '+m.lot:m.state}</span>)}</div>
   <p>◆ Minimum capacity · Mean utilization across runs. Transfers are illustrative.</p>
  </aside></div>
 return <>
 {controls}
 <div className="split"><section className="panel">
 <div className="flex flex-wrap justify-between gap-3"><b>Line 01 · {fleet}</b><small>{snap.wip} WIP / {snap.good} GOOD / {snap.scrap} SCRAP</small></div>
 {timeline?<Timeline rows={rows} events={record.events} idx={idx} time={time} end={end}
   pickTime={t=>{play(false);seek(t);const event=record.events.find(e=>e[0]===t&&(e[1]==='repair'||e[1]==='service'));if(event)pick(event[2])}}/>:
 studio}
 <div className="legend"><span>● Processing</span><span>● Repair</span><span>● Service</span><span>● Idle</span></div>
 {!timeline&&<p>Recorded states at the cursor. Transfers are instantaneous in SimPy. Moving markers illustrate routing. Stacks show up to five queued lots.</p>}
 </section>
 <section className="panel"><small>Station / queued lots</small>
 {rows.map((s,i)=><button className={'row '+(idx===i?'chosen':'')} key={i} onClick={()=>pick(i)}>
 <span>{s.constraint?'◆ ':''}{s.station}</span><b>{snap.queues[i]}</b></button>)}
 <h3>{focus.station}</h3><p>{focus.effective.toFixed(2)} gross lots/day · {(100*focus.utilization).toFixed(1)}% mean utilization</p>
 {snap.machines[idx].map((m,i)=><div className="pair" key={i}><span>Tool {i+1}</span><strong>{m.state==='start'||m.state==='resume'?'Lot '+m.lot:m.state}</strong></div>)}
 <p>◆ Minimum capacity. Utilization is averaged across replications.</p>
 </section></div>
 <div className="split"><section className="panel"><h3>{timeline?'Production timeline':'Run profile'} · full horizon</h3>
 <Trend data={days} labels={['Closing WIP','Good lots/day']}/>
 {queueDays&&<details><summary>Queue evolution · {focus.station}</summary><Trend data={queueDays} labels={['Closing queue','Good lots/day']}/></details>}
 <p>Daily values for run {run+1}. Hover to inspect. Changes at day boundaries enter the following day.</p></section>
 <section className="panel"><h3>Latest interruptions</h3>
 {!snap.log.length&&<p>No interruptions recorded yet.</p>}
 {snap.log.map(([at,k,i,m],j)=><div className="pair" key={j}><span>{at.toFixed(1)} h · {rows[i].station} {m+1}</span><strong>{k}</strong></div>)}
 <p>Most recent repair and preventive service starts through the cursor.</p></section></div>
 </>
}
