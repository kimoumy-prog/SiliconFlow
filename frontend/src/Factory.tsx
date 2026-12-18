import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {useEffect,useMemo,useRef,type RefObject} from 'react'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import * as T from 'three'
import type {Station,Frame} from './data'
import {bays,cleanroom,tool} from './cleanroom'
import {Optics,type Quality} from './Optics'

export type Shot='Overview'|'Inspect'|'Tour'|'Arrival'|'Manual'
export type SceneProps={
 rows:Station[];snapshot?:Frame;time:number;selected:number;pick:(i:number)=>void;still:boolean
 quality?:Quality;shot?:Shot;paused?:boolean;labels?:RefObject<(HTMLButtonElement|null)[]>
 changeShot?:(s:Shot)=>void
}
const indicators={service:'#ffb233',repair:'#ff3853',idle:'#7b99ae',start:'#31f5b0',resume:'#31f5b0',queue:'',pass:'',scrap:''}
function Rig({props,focus}:{props:SceneProps;focus:{current:number}}){
 const {camera,gl,size,invalidate}=useThree()
 const {shot='Overview',selected,still,paused,labels,changeShot}=props
 const controls=useMemo(()=>new OrbitControls(camera,gl.domElement),[camera,gl])
 const anim=useRef({elapsed:0,from:new T.Vector3(),aim:new T.Vector3(),initial:true,fov:42})
 const manual=useRef(changeShot)
 manual.current=changeShot
 useEffect(()=>{
  const start=()=>manual.current?.('Manual')
  const draw=()=>invalidate()
  controls.enablePan=false;controls.minPolarAngle=.16;controls.maxPolarAngle=1.47
  controls.minDistance=2.2;controls.maxDistance=64
  controls.addEventListener('start',start);controls.addEventListener('change',draw)
  return ()=>{controls.removeEventListener('change',draw);controls.removeEventListener('start',start);controls.dispose()}
 },[controls,invalidate])
 useEffect(()=>{
  const a=anim.current
  a.elapsed=paused||still||a.initial&&shot!=='Arrival'?2:0
  a.fov=(camera as T.PerspectiveCamera).fov
  a.initial=false
  a.from.copy(camera.position);a.aim.copy(controls.target);invalidate()
 },[shot,selected,still,size,controls,camera,invalidate])
 useFrame((_,dt)=>{
  const a=anim.current
  if(!paused)a.elapsed+=Math.min(.12,dt)
  const t=a.elapsed,aspect=size.width/Math.max(1,size.height)
  const distance=Math.max(24,36/aspect)
  const dest=new T.Vector3(.28,.66,.72).normalize().multiplyScalar(distance)
  const target=new T.Vector3(0,.9,.65)
  let fov=42
  let u=Math.min(t/1.15,1)
  if(shot==='Arrival'){
   u=still?1:Math.min(t/4.8,1)
   if(u>=1)changeShot?.('Overview')
  }else if(shot==='Inspect'){
   const [x,z]=bays[selected]
   target.set(x,1.27,z)
   // Stay inside the service aisle, in front of the next suspended track.
   const rear=z<0
   const depth=rear?4.87:Math.max(6.1,Math.min(10,10/aspect))
   dest.set(x+(rear?.82:1.35),rear?2.85:3.23,z+depth)
   fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(4.05/((depth-.78)*aspect))),42,79)
  }else if(shot==='Tour'){
   const yaw=Math.sin(t*.23)*.59
   const approach=.85+.16*Math.cos(t*.32)
   dest.set(Math.sin(yaw)*distance*.81, distance*(.46+.16*Math.cos(t*.2)),Math.cos(yaw)*distance*.81).multiplyScalar(approach)
  }
  if(shot!=='Manual'){
   const ease=u*u*(3-2*u)
   const lens=camera as T.PerspectiveCamera
   lens.fov=T.MathUtils.lerp(a.fov,fov,ease)
   lens.updateProjectionMatrix()
   camera.position.lerpVectors(a.from,dest,ease)
   controls.target.lerpVectors(a.aim,target,ease)
   if(!paused&&(u<1||shot==='Tour'))invalidate()
  }
  controls.update()
  focus.current=camera.position.distanceTo(controls.target)
  camera.updateMatrixWorld()
  const taken:{x:number;y:number}[]=[]
  const order=[selected,...bays.map((_,i)=>i).filter(i=>i!==selected)]
  for(const i of order){
   const el=labels?.current[i]
   if(!el)continue
   const pos=new T.Vector3(bays[i][0],2.85,bays[i][1]).project(camera)
   const x=(pos.x+1)*size.width*.5,y=(1-pos.y)*size.height*.5
   const hidden=pos.z>1||x<32||x>size.width-32||y<48||y>size.height-36||
    (shot==='Inspect'&&i!==selected)||taken.some(p=>Math.abs(p.x-x)<(size.width<640?55:145)&&Math.abs(p.y-y)<48)
   el.style.visibility=hidden?'hidden':'visible'
   el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)'
   if(!hidden)taken.push({x,y})
  }
 })
 return null
}
function Plant({props}:{props:SceneProps}){
 const {rows,quality='Balanced',time,snapshot,selected,still,shot}=props
 const economy=quality==='Performance'
 const focus=useRef(20)
 const plant=useMemo(()=>cleanroom(rows,economy),[rows,economy])
 useEffect(()=>()=>plant.traverse(o=>{
  if(o instanceof T.InstancedMesh){o.dispose();o.geometry.dispose();o.material.dispose()}
 }),[plant])
 return <>
 <Rig props={props} focus={focus}/>
 <Optics quality={quality} moving={shot==='Tour'||shot==='Arrival'} focus={focus}/>
 <color attach="background" args={['#132636']}/>
 <fogExp2 attach="fog" args={['#162c42',.016]}/>
 <hemisphereLight intensity={economy?1.2:.66} color="#dcf3ff" groundColor="#36485c"/>
 <directionalLight position={[8,16,5]} intensity={2.7} color="#f3f9ff" castShadow={!economy}
 shadow-mapSize-width={quality==='Cinematic Ultra'?2048:1024} shadow-mapSize-height={quality==='Cinematic Ultra'?2048:1024}
 shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={15} shadow-camera-bottom={-15}
 shadow-normalBias={.025} shadow-bias={-.00035}/>
 <directionalLight position={[-10,7,-8]} color="#87caff" intensity={1.65}/>
 {!economy&&<pointLight position={[0,5.4,.15]} color="#a7dfff" intensity={39} distance={15} decay={2}/>}
 <primitive object={plant} onClick={(e:{instanceId?:number;object:T.Object3D;delta:number})=>{
  if(e.delta>5||e.instanceId===undefined)return
  const id=e.object.userData.ids?.[e.instanceId]
  if(id>=0)props.pick(id)
 }}/>
 {rows.map((s,i)=>{
  const [x,z]=bays[i]
  return <group key={i} position={[x,0,z]}>
   {selected===i&&<mesh position={[0,.082,1.75]}><boxGeometry args={[7.1,.052,.092]}/><meshBasicMaterial color="#4cfff0" toneMapped={false}/></mesh>}
   {Array.from({length:s.machines},(_,j)=>{
    const t=tool(s.machines,j),m=snapshot?.machines[i][j]
    return <mesh key={j} position={[t.x+t.scale*.73,2.61,-.69]}>
     <cylinderGeometry args={[.07,.07,.25,10]}/><meshBasicMaterial toneMapped={false} color={m?indicators[m.state]:'#799ab8'}/>
    </mesh>
   })}
   {Array.from({length:Math.min(snapshot?.queues[i]??0,5)},(_,k)=><mesh key={k} position={[-2.8+k*.48,.2,2.6]} castShadow>
    <boxGeometry args={[.41,.37,.44]}/><meshStandardMaterial color="#df9c4d" metalness={.42}/>
   </mesh>)}
  </group>
 })}
 {!still&&snapshot?.transfers.map(([at,,i,,lot])=>{
  const u=Math.min(1,(time-at)/.65),[x,z]=bays[i-1],[a,b]=bays[i]
  return <group key={lot+'-'+i} position={[x+(a-x)*u,3.04,z+(b-z)*u-1.77]}>
   <mesh castShadow><boxGeometry args={[.52,.56,.46]}/><meshStandardMaterial color="#d9e7ee" metalness={.45}/></mesh>
   <mesh position={[0,0,.24]}><boxGeometry args={[.4,.09,.035]}/><meshBasicMaterial color="#51ffd2"/></mesh>
  </group>
 })}
 </>
}
export default function Factory(props:SceneProps){
 return <Canvas key={props.quality} camera={{position:[-6,3.1,10],near:.12,far:110,fov:42}}
  shadows={props.quality==='Performance'?false:'soft'} frameloop="demand"
  gl={{antialias:true,powerPreference:props.quality==='Performance'?'low-power':'default',toneMapping:T.ACESFilmicToneMapping}}>
   <Plant props={props}/>
 </Canvas>
}
