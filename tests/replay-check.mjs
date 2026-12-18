// Node 22.19+ can strip the type-only syntax used by data.ts.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {frame,series} from '../frontend/src/data.ts'

const script = `
import json
from siliconflow.config import load
from siliconflow.simulation import simulate
from siliconflow.optimization import optimize
c=load()
for cfg in [c, optimize(c)[0]]:
    events=[]
    m,s=simulate(cfg,events=events)
    print(json.dumps([events,m,s.to_dict("records"),cfg["days"],cfg["hours"]]))
`
const python = process.argv[2] || (process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python')
const result=spawnSync(python,['-c',script],{encoding:'utf8',maxBuffer:10_000_000})
assert.equal(result.status,0,result.stderr)
for(const line of result.stdout.trim().split(/\r?\n/)){
 const [events,m,stations,days,hours]=JSON.parse(line)
 const snapshot=frame(events,stations,days*hours)
 assert.equal(snapshot.good,m.good)
 assert.equal(snapshot.scrap,m.scrap)
 assert.equal(snapshot.wip,m.end_wip)
 const [,wip,good]=series(events,days,hours)
 assert.equal(wip.at(-1),m.end_wip)
 assert.equal(good.reduce((a,b)=>a+b,0),m.good)
 stations.forEach((station,i)=>{
  const [,queue]=series(events,days,hours,i)
  assert.equal(queue.at(-1),station.queue_end)
  assert.equal(snapshot.queues[i],station.queue_end)
  assert.ok(queue.every(n=>n>=0))
 })
 console.log('Passed replay checks for fleet',stations.map(s=>s.machines).join('/'))
}
