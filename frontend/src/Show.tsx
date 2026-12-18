import {useEffect,useMemo,useState} from 'react'
import {ChevronLeft,ChevronRight,Pause,Play,X} from 'lucide-react'
import {Scene} from './Replay'
import {estimate,fmt,stations,type Study} from './data'
import Wafer from './Wafer'

/** Self-contained presentation with manual navigation and a suspendable clock. */
export default function Show({r,still,lite,exit}:{r:Study;still:boolean;lite:boolean;exit:()=>void}){
 const [step,change]=useState(0),[pause,hold]=useState(still)
 const [progress,tick]=useState(0)
 const baseline=useMemo(()=>stations(r,'Baseline'),[r])
 const plan=useMemo(()=>stations(r,'Optimized'),[r])
 const constraints=baseline.filter(s=>s.constraint)
 const changeText=plan.map((s,i)=>s.machines>baseline[i].machines?s.station+' +'+(s.machines-baseline[i].machines):'').filter(Boolean)
 const ci=estimate(r,'throughput','Change')
 const output=estimate(r,'throughput').mean
 const slides=[
  ['SILICONFLOW','Manufacturing. Reengineered.','Semiconductor Manufacturing Intelligence'],
  ['01 / Production route','Factory overview',baseline.length+' stages · '+baseline.reduce((sum,s)=>sum+s.machines,0)+' installed tools · '+r.config.days+' days'],
  ['02 / Baseline constraints',constraints.map(s=>s.station).join(' + '),fmt(constraints[0].effective)+' effective lots/day at '+r.config.demand+' daily releases'],
  ['03 / Capacity planning',r.costs.capital+' CU investment',changeText.join(' · ')||'Retain the installed fleet'],
  ['04 / Optimized fleet',fmt(output)+' good lots/day',plan.reduce((sum,s)=>sum+s.machines,0)+' tools · '+fmt(estimate(r,'cycle').mean)+' hours per completed lot'],
  ['05 / Paired evidence',fmt(estimate(r,'throughput','Baseline').mean)+' → '+fmt(output)+' good lots/day','Change '+fmt(ci.mean)+' · 95% CI ['+fmt(ci.lower)+', '+fmt(ci.upper)+'] · '+ci.n+' paired runs'],
  ['06 / Study summary',fmt((estimate(r,'fulfillment').mean??0)*100)+'% of demand filled',r.costs.capital+' CU invested · '+fmt(estimate(r,'wip').mean)+' average lots in process']
 ]
 function move(n:number){change(Math.max(0,Math.min(6,n)));tick(0)}
 useEffect(()=>{
  if(pause||step===6)return
  const id=setInterval(()=>tick(n=>n+1),100)
  return ()=>clearInterval(id)
 },[pause,step])
 useEffect(()=>{if(progress>=85)move(step+1)},[progress,step])
 useEffect(()=>{
  function keys(e:KeyboardEvent){
   if(e.key==='Escape')exit()
   if(e.key==='ArrowRight')move(step+1)
   if(e.key==='ArrowLeft')move(step-1)
   if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();hold(v=>!v)}
  }
  window.addEventListener('keydown',keys)
  return ()=>window.removeEventListener('keydown',keys)
 },[step,exit])
 const fleet=step<=2?baseline:plan
 return <main className={'show '+(pause?'frozen':'')}>
 {step===0?<Wafer still={still}/>:<Scene rows={fleet} selected={step===2?baseline.indexOf(constraints[0]):step===4?3:0}
   shot={step===2||step===4?'Inspect':still||step===6?'Overview':'Tour'} paused={pause}
   time={0} pick={()=>{}} still={still} lite={lite}/>}
 <div className="showControls">
 <button aria-label="Previous slide" disabled={!step} onClick={()=>move(step-1)}><ChevronLeft/></button>
 <button aria-label={pause?'Resume presentation':'Pause presentation'} onClick={()=>hold(!pause)}>{pause?<Play/>:<Pause/>}</button>
 <button aria-label="Next slide" disabled={step===6} onClick={()=>move(step+1)}><ChevronRight/></button>
 <button onClick={exit}><X/> Exit</button>
 </div>
 <div key={step} className="slide" aria-live="polite">
 <small>{slides[step][0]}</small><h1>{slides[step][1]}</h1><p>{slides[step][2]}</p>
 <small>Synthetic study · Schematic equipment · Seed {r.config.seed}</small>
 </div>
 <div className="filmProgress" style={{width:(step===6?100:(step+progress/85)*100/7)+'%'}}/>
 </main>
}
