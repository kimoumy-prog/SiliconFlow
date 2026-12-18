import {useMemo} from 'react'
import type {EventRow,Station} from './data'

interface Props {
 events:EventRow[]
 rows:Station[]
 idx:number
 time:number
 end:number
 pickTime:(t:number)=>void
}
export default function Timeline({events,rows,idx,time,end,pickTime}:Props){
 const {lanes,interruptions}=useMemo(()=>{
  const lanes:EventRow[][]=Array.from({length:rows[idx].machines},()=>[])
  const interruptions:EventRow[]=[]
  for(const e of events){
   const [,k,i,m]=e
   if(k==='repair'||k==='service')interruptions.push(e)
   if(i===idx&&m>=0&&k!=='pass'&&k!=='scrap')lanes[m].push(e)
  }
  return {lanes,interruptions}
 },[rows,idx,events])
 const width=Math.min(48,end)
 const start=Math.max(0,Math.min(end-width,time-width/2))
 const next=interruptions.find(e=>e[0]>time)
 const prev=interruptions.slice().reverse().find(e=>e[0]<time)
 return <>
 <div className="between"><h3>{rows[idx].station}</h3><small>Operating hours</small></div>
 <div className="gantt">
 <div className="between"><small>{start.toFixed(1)} h</small><small>{(start+width).toFixed(1)} h</small></div>
 {lanes.map((lane,i)=><div className="lane" key={i}>
 <small>T{i+1}</small>
 {lane.map(([t,k,,,lot],j)=>{
  const a=Math.max(t,start),b=Math.min(lane[j+1]?.[0]??end,start+width)
  if(b<=a||k==='idle')return null
  const label=k==='repair'?'Repair':k==='service'?'Service':'Lot '+lot
  return <button key={j} className={k} style={{left:100*(a-start)/width+'%',width:100*(b-a)/width+'%'}}
    title={label+' · '+t.toFixed(2)+' h'} aria-label={'Tool '+(i+1)+' '+label+' at '+t.toFixed(2)+' hours'}
    onClick={()=>pickTime(t)}>{b-a>width*.11?label:''}</button>
 })}
 <i style={{left:100*(time-start)/width+'%'}}/>
 </div>)}
 </div>
 <p>White line marks the cursor. Select an interval to jump to its start. Gray gaps are idle time.</p>
 <div className="flex gap-2 flex-wrap">
 <button className="chip" disabled={!prev} onClick={()=>prev&&pickTime(prev[0])}>Previous interruption</button>
 <button className="chip" disabled={!next} onClick={()=>next&&pickTime(next[0])}>Next interruption</button>
 </div>
 {next&&<p>Next on line · {next[0].toFixed(2)} h · {rows[next[2]].station} · Tool {next[3]+1} · {next[1]}</p>}
 </>
}
