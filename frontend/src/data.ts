export type Config={budget:number;days:number;demand:number;replications:number;seed:number}
export type Fleet='Baseline'|'Optimized'
export type Estimate={scenario:Fleet|'Change';metric:string;mean:number|null;lower:number|null;upper:number|null;n:number}
export type Station={station:string;scenario:Fleet;machines:number;time:number;effective:number;nominal:number;constraint:boolean;utilization:number;availability:number;wait_hours:number|null;queue_end:number}
export type Study={
 config:Config & {hours:number;stations:{name:string}[];yield_rate:number}
 design:Station[];stations:Station[];summary:Estimate[]
 costs:{capital:number;daily_cost:number;horizon_cost:number;expected_good:number}
 frontier:{budget:number;capital:number;expected_good:number}[]
 runs:{scenario:Fleet;replication:number;throughput:number}[]
}
export type EventRow=[number,'start'|'queue'|'idle'|'service'|'repair'|'resume'|'pass'|'scrap',number,number,number]
export type RecordSet={events:EventRow[];good:number;closing:number}
export const fleets:Fleet[]=['Baseline','Optimized']
export const stations=(r:Study,f:Fleet)=>r.design.filter(d=>d.scenario===f).map(d=>({...d,...r.stations.find(s=>s.station===d.station&&s.scenario===f)}))
export function estimate(r:Study,k:string,f:Estimate['scenario']='Optimized'){
 return r.summary.find(e=>e.metric===k&&e.scenario===f)!
}
export const fmt=(n:number|null,d=2)=>n==null?'—':n.toFixed(d)
export const standalone=import.meta.env?.MODE==='pages'
export async function api<T>(route:string,body?:Config,signal?:AbortSignal):Promise<T>{
 if(standalone){
  const [resource,query]=route.split('?')
  const args=new URLSearchParams(query)
  const file=resource==='replay'
   ? (args.get('optimized')==='true'?'Optimized':'Baseline')+'-'+Number(args.get('replication'))
   : resource
  const res=await fetch(import.meta.env.BASE_URL+'demo/'+file+'.json',{signal})
  if(!res.ok)throw Error('Could not load the recorded study. Please retry.')
  return res.json()
 }
 const res=await fetch('/api/'+route,{signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 if(!res.ok)throw Error(res.status===422?'Review the input limits and run again.':'Cannot reach the study engine. Check the local FastAPI process.')
 return res.json()
}
export function inputs(c:Config):Config{
 const {days,budget,demand,replications,seed}=c
 return {days,budget,demand,replications,seed}
}
export type Machine={state:EventRow[1];lot:number}
export function frame(events:EventRow[],rows:Station[],time:number){
 const queues=rows.map(()=>0), machines:Machine[][]=rows.map(r=>Array.from({length:r.machines},()=>({state:'idle',lot:0})))
 let wip=0,good=0,scrap=0
 const transfers:EventRow[]=[],log:EventRow[]=[]
 for(const e of events){
  const [at,kind,i,m,lot]=e
  if(at>time)break
  if(kind==='queue'){
    queues[i]++
    if(!i)wip++
    else if(time-at<.65)transfers.push(e)
  }else if(kind==='pass'||kind==='scrap'){
    wip--; if(kind==='pass')good++;else scrap++
  }else{
    if(kind==='start')queues[i]--
    if(kind==='repair'||kind==='service')log.push(e)
    machines[i][m]={state:kind,lot}
  }
 }
 return {queues,machines,wip,good,scrap,transfers,log:log.slice(-4).reverse()}
}
export type Frame=ReturnType<typeof frame>
export function series(events:EventRow[],days:number,hours:number,station?:number){
 const out:number[][]=[[],[],[]]
 let wip=0,good=0,k=0,queued=0
 for(let day=1;day<=days;day++){
  good=0
  while(k<events.length&&events[k][0]<day*hours){
   const [,kind,i]=events[k++]
   if(i===station)queued+=kind==='queue'?1:kind==='start'?-1:0
   if(kind==='queue'&&!i)wip++
   if(kind==='pass'||kind==='scrap')wip--
   if(kind==='pass')good++
  }
  out[0].push(day);out[1].push(station===undefined?wip:queued);out[2].push(good)
 }
 return out
}
