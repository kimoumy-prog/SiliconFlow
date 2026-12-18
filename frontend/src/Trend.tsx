import {useEffect,useRef} from 'react'
import uPlot from 'uplot'
import 'uplot/dist/uPlot.min.css'

export default function Trend({data,labels,x='Day'}:{data:number[][];labels:string[];x?:string}){
 const host=useRef<HTMLDivElement>(null)
 const names=labels.join('|')
 useEffect(()=>{
  const el=host.current!
  const axis={stroke:'#99b4c9',font:'11px monospace',grid:{stroke:'#183043'},ticks:{show:false},gap:9}
  const chart=new uPlot({width:el.clientWidth,height:195,scales:{x:{time:false},y:{range:(_,lo,hi)=>[Math.min(0,lo),Math.max(1,hi*1.1)]}},
   axes:[axis,{...axis,size:46}],cursor:{drag:{x:false,y:false}},
   series:[{label:x},...names.split('|').map((label,i)=>({label,stroke:i?'#69e3bc':'#52cfff',width:2,
    fill:i?'#37e7c009':'#35bfff12',points:{show:data[0].length<15},value:(_:uPlot,v:number)=>v==null?'—':String(+v.toFixed(2))}))]},
    data as uPlot.AlignedData,el)
  const resize=new ResizeObserver(()=>{if(el.clientWidth)chart.setSize({width:el.clientWidth,height:195})})
  resize.observe(el)
  return ()=>{resize.disconnect();chart.destroy()}
 },[data,names,x])
 return <div ref={host} className="trend" role="img" aria-label={names+' by '+x}/>
}
