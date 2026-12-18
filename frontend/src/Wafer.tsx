import {useEffect,useRef} from 'react'

// Original die mask and interference coating. This is a decorative introduction.
export default function Wafer({still}:{still:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const g=canvas.current!.getContext('2d')!
  let seed=187
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  g.clearRect(0,0,1400,1400)
  g.save();g.translate(700,700)
  const circle=(r:number)=>{g.beginPath();g.arc(0,0,r,0,Math.PI*2)}
  const coat=g.createConicGradient(.25,0,0)
  ;['#122143','#03b3c5','#3273bd','#0d183a','#111b38','#36639a','#63fbea','#077697','#20305e','#201452','#183a67','#435193','#122143'].forEach((c,i)=>coat.addColorStop(i/12,c))
  circle(602);g.fillStyle=coat;g.fill()
  g.save();g.clip();g.rotate(.28)
  for(let y=-610;y<=610;y+=42)for(let x=-630;x<=610;x+=38){
   g.fillStyle='rgba(0,8,28,'+(.18+rand()*.6)+')';g.fillRect(x,y,36,40)
   g.fillStyle='rgba(148,236,255,'+(.05+rand()*.24)+')'
   g.fillRect(x+2,y+2,14,18);g.fillRect(x+18,y+26,15,11)
   for(let n=0;n<6;n++)g.fillRect(x+19,y+3+n*3,14,1)
   g.strokeStyle='#8edfff55';g.lineWidth=.65;g.strokeRect(x+1,y+1,34,38)
   g.fillStyle='#01132977';g.fillRect(x+3,y+23,13,14)
  }
  g.globalCompositeOperation='screen'
  const shine=g.createLinearGradient(-590,-200,600,300)
  ;['#43d4ff55','#02020c11','#00cbd822','#38ecfc88','#bfcafe88','#342cbf44','#02245311','#00ffe544'].forEach((c,i)=>shine.addColorStop(i/7,c))
  g.fillStyle=shine;g.fillRect(-800,-800,1600,1600);g.restore()
  for(const [radius,w,color] of [[604,5,'#dcffff'],[609,5,'#318dad'],[617,2,'#79deff'],[651,1,'#80efff66'],[691,1,'#80efff33']] as const){
   circle(radius);g.lineWidth=w;g.strokeStyle=color;g.stroke()
  }
  for(let n=0;n<240;n++){
   g.rotate(Math.PI/120);g.fillStyle=n%10?'#61abcd99':'#adfff8';g.fillRect(663,0,n%10?6:19,2)
  }
  g.restore()
 },[])
 return <div aria-hidden className={'art '+(still?'still':'')}>
  <div className="orbit"><canvas ref={canvas} width={1400} height={1400}/></div>
  <div className="flare"/>{Array.from({length:52},(_,i)=><i key={i} style={{left:(i*73)%100+'%',top:(i*41)%100+'%',animationDelay:-i*.43+'s'}}/>)}
 </div>
}
