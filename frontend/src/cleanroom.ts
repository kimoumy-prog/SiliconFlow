import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {Station} from './data'

// Schematic metres. Positive Z faces the operator aisle.
export const bays = [[-7.6,-3.6],[0,-3.6],[7.6,-3.6],[7.6,3.6],[0,3.6],[-7.6,3.6]]
export function tool(n:number,j:number){
 const scale=Math.min(1.13,3.48/n)
 return {x:(j-(n-1)/2)*1.96*scale,scale}
}
const shell=0xc1d0d8, ice=0xd7f5ff, dark=0x132435, trim=0x40576b, steel=0x90a4b6
const brass=0xdb8a38, blue=0x147599
type Part='box'|'round'|'alloy'|'glass'|'light'|'tube'|'drum'|'disc'|'rubber'
type Instance={matrix:T.Matrix4;color:T.Color;bay:number}

/** Group repeated components by geometry and finish to keep draw calls bounded. */
export function cleanroom(rows:Station[],economy:boolean){
 const batches=new Map<Part,Instance[]>()
 const dummy=new T.Object3D()
 let bx=0,bz=0,scale=1,bay=-1
 function add(part:Part,c:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0){
  dummy.position.set(bx+x*scale,y,bz+z)
  dummy.scale.set(w*scale,h,d)
  dummy.rotation.set(rx,ry,rz)
  dummy.updateMatrix()
  if(!batches.has(part))batches.set(part,[])
  batches.get(part)!.push({matrix:dummy.matrix.clone(),color:new T.Color(c),bay})
 }
 const box=(c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>add('box',c,x,y,z,w,h,d)
 const led=(c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>add('light',c,x,y,z,w,h,d)
 const drum=(c:number,x:number,y:number,z:number,w:number,h:number)=>add('drum',c,x,y,z,w,h,w)
 function vents(x:number,y:number,z:number,w:number){
  if(economy)return
  for(let i=0;i<6;i++)box(dark,x,y+i*.035,z,w,.014,.015)
 }
 function handler(x:number,y:number,z:number){
  drum(trim,x,y,z,.24,.18)
  drum(shell,x,y+.15,z,.18,.22)
  add('round',brass,x+.12,y+.35,z,.17,.48,.17,0,0,-.58)
  add('tube',dark,x+.24,y+.53,z,.19,.23,.19,Math.PI/2)
  add('round',brass,x+.43,y+.46,z,.47,.12,.13,0,0,-.33)
  drum(steel,x+.64,y+.32,z,.092,.21)
  box(shell,x+.64,y+.2,z+.12,.13,.025,.36)
 }
 function carrier(x:number,y:number,z:number){
  add('round',dark,x,y,z,.5,.4,.42)
  for(let n=0;n<5;n++)box(0xb88238,x,y-.12+n*.06,z+.21,.44,.035,.03)
  box(steel,x,y+.22,z,.28,.04,.25)
 }
 function consolePanel(){
  box(trim,.74,1.38,1.06,.08,.53,.09)
  add('round',dark,.65,1.46,1.18,.38,.32,.08)
  led(0x1b7091,.65,1.48,1.225,.32,.2,.01)
  for(let i=0;i<3;i++)led(ice,.59,1.53-i*.047,1.233,.15-i*.028,.012,.008)
  add('tube',0xd34b2d,.74,1.35,1.24,.065,.055,.065,Math.PI/2)
 }
 function toolBody(i:number){
  box(dark,0,.12,0,1.58,.2,1.96)
  box(0x060d14,0,.109,0,1.88,.015,2.28)
  add('round',shell,0,.48,0,1.74,.64,2.08)
  box(trim,0,.81,0,1.76,.06,2.1)
  for(const s of [-1,1]){
   box(steel,s*.41,.49,1.045,.79,.54,.025)
   box(dark,s*.1,.56,1.07,.04,.14,.03)
   vents(s*.56,.28,1.066,.34)
  }
  // Rear utility spine, power feed and common operator hardware.
  box(trim,0,1.4,-.84,1.68,1.22,.35)
  for(let k=0;k<3;k++)drum(k===1?blue:steel,-.55+k*.2,2,-.84,.105,.55)
  drum(dark,.73,2.23,-.69,.055,.64)
  if(!economy){
   // Cable trays, latches and filter grilles along the service side.
   for(const sign of [-1,1]){
    box(dark,sign*.865,.48,0,.02,.44,1.48)
    for(let n=0;n<10;n++)box(steel,sign*.882,.48,-.65+n*.145,.018,.42,.079)
    for(const y of [.27,.69])add('tube',dark,sign*.765,y,1.063,.042,.03,.042,Math.PI/2)
    box(steel,sign*.56,1.56,-1.037,.065,1.39,.095)
   }
   const roof=[0,2.28,0,2.425,0,2.45][i]
   if(roof){
    box(trim,0,roof,0,1.35,.038,1.21)
    for(let n=0;n<13;n++)box(steel,0,roof+.027,-.54+n*.09,1.26,.028,.044)
    for(const x of [-.55,.55])box(shell,x,roof+.044,0,.024,.022,1.17)
    box(trim,0,roof+.07,-.68,1.34,.13,.18)
   }
   for(const x of [-.38,-.19,0]){
    drum(steel,x,2.34,-.95,.085,.48)
    add('tube',steel,x,2.56,-1.29,.085,.67,.085,Math.PI/2)
    drum(trim,x,2.56,-1.6,.115,.16)
   }
   box(dark,-.52,.69,1.07,.39,.106,.009)
   box(0xffc558,-.65,.69,1.08,.08,.079,.01)
   for(let n=0;n<3;n++)box(shell,-.48,.67+n*.022,1.08,.17,.009,.01)
  }
  consolePanel()
  switch(i){
   case 0: // Cluster tool with vacuum vessels and slit valves
    drum(steel,0,1.18,-.02,1.37,.63)
    for(const s of [-1,1]){
     drum(trim,.53*s,1.42,-.28,.66,1.19)
     for(const y of [1.05,1.71,1.94])drum(steel,.53*s,y,-.28,.71,.09)
     drum(shell,.53*s,2.07,-.28,.54,.17)
     drum(steel,.53*s,2.21,-.28,.27,.18)
    }
    add('round',shell,0,1.28,.69,1.63,.92,.62)
    box(dark,0,1.29,1.012,1.42,.54,.04)
    led(0x6cdeed,0,1.47,1.044,1.32,.025,.02)
    carrier(-.28,1.07,1.16)
    break
   case 1: // Plating cells, gantry and plumbing
    for(const s of [-1,1]){
     box(shell,.8*s,1.51,0,.105,1.37,2)
     for(const z of [-.32,.52]){
      drum(steel,.36*s,1.07,z,.68,.5)
      drum(dark,.36*s,1.34,z,.61,.08)
      drum(brass,.36*s,1.392,z,.51,.03)
     }
    }
    for(const x of [-.5,0,.5])box(steel,x,2,0,.05,.1,1.85)
    box(blue,0,1.92,.5,1.28,.14,.24)
    box(shell,0,2.2,0,1.78,.14,2.07)
    add('glass',0xffb859,0,1.5,1,1.5,1.26,.04)
    led(0xffcc77,0,2.09,.91,1.42,.045,.04)
    break
   case 2: // Probe ring, chuck, suspended optics
    drum(trim,0,1,.15,1.47,.4)
    drum(steel,0,1.23,.15,1.29,.12)
    add('disc',0x4562ba,0,1.31,.15,1.02,.03,1.02)
    for(let k=0;k<16;k++){
     const a=Math.PI*k/8
     add('alloy',brass,.56*Math.cos(a),1.37,.15+.56*Math.sin(a),.23,.045,.052,0,-a)
    }
    box(shell,.04,2.1,-.21,.41,.18,1.06)
    drum(dark,0,1.92,.15,.46,.39)
    drum(steel,0,1.65,.15,.25,.19)
    drum(ice,0,1.53,.15,.14,.08)
    break
   case 3: // Twin lane assembly robot behind safety glazing
    for(const x of [-.76,.76])for(const z of [-.7,.92])box(steel,x,1.57,z,.07,1.5,.07)
    box(shell,0,2.33,0,1.73,.17,2.04)
    for(const z of [.43,.8])box(trim,0,.96,z,1.74,.11,.1)
    handler(-.46,.93,.05)
    for(let k=0;k<6;k++)box(0x3f6972,-.6+k*.24,1,.6,.18,.04,.27)
    add('glass',0x55a5b5,0,1.6,.95,1.45,1.32,.03)
    led(ice,0,2.2,.73,1.42,.05,.07)
    break
   case 4: // Molding press with four tie bars and stacked platens
    for(const x of [-.67,.67])for(const z of [-.48,.73])drum(steel,x,1.52,z,.13,1.38)
    for(const y of [1.05,1.64,2.02])add('round',y===1.64?blue:shell,0,y,.1,1.62,.22,1.56)
    drum(steel,0,1.83,0,.48,.29)
    drum(dark,0,2.23,0,.67,.24)
    for(let k=0;k<4;k++)box(brass,0,1.2+k*.05,.2,1.12,.025,1.07)
    add('glass',0x388997,0,1.37,.92,1.41,.83,.04)
    break
   case 5: // Instrument racks and test handler
    add('round',shell,0,1.61,-.09,1.69,1.66,1.86)
    for(const x of [-.4,.4]){
     box(dark,x,1.65,.86,.73,1.32,.08)
     for(let k=0;k<6;k++){
      box(trim,x,1.12+k*.21,.92,.68,.18,.065)
      led(k%3?0x69d2fa:0x70eac7,x-.22,1.12+k*.21,.96,.12,.034,.02)
      if(!economy)for(let h=0;h<4;h++)box(dark,x+h*.066,1.12+k*.21,.96,.035,.06,.02)
     }
    }
    carrier(-.37,1.03,1.15)
    break
  }
 }
 // Raised access floor, service aisles and wall of glazed airlocks.
 box(0x273c50,0,-.18,0,82,.3,60)
 for(let i=-17;i<=17;i++)box(0x182938,i,0,0,.014,.01,30)
 for(let i=-15;i<=15;i++)box(0x182938,0,0,i,36,.01,.014)
 for(const z of [-.48,.48,6.58,-6.58]){
  box(steel,0,.011,z,30,.012,.047)
  for(let i=-14;i<15;i++)box(0xe3b465,i,.014,z+.11,.52,.01,.035)
 }
 for(let j=-10;j<=10;j++){
  const x=j*2.15
  box(0x354c62,x,3.55,-10.2,2.12,7.1,.25)
  box(dark,x,2.25,-10,1.91,2.25,.2)
  box(0x355e76,x,2.3,-9.88,1.81,2.03,.06)
  box(steel,x,2.2,-9.8,.06,2.2,.06)
  for(const y of [3.9,6.5])led(0xb9e1ff,x,y,-9.94,1.88,.08,.08)
  if(j%2===0){
   box(trim,x,4,-9.5,.23,8,.26)
   box(trim,x,7.8,-6,.23,.32,7.3)
   led(ice,x,7.61,-6,.19,.025,6.7)
  }
 }
 for(const side of [-1,1]){
  for(let k=-5;k<7;k++){
   box(trim,side*16.4,2.6,k*2.3,.23,5.2,2.26)
   box(0x162e42,side*16.24,2.18,k*2.3,.12,2.75,2.05)
   box(0x32586d,side*16.16,2.18,k*2.3,.04,2.56,1.91)
   if(k%3===0)box(steel,side*16.02,2.54,k*2.3+1.13,.16,5.12,.16)
   led(0x99ceee,side*16.25,4.3,k*2.3,.04,.11,2.13)
  }
  for(let k=0;k<4;k++)add('tube',k===1?blue:steel,0,4.4+k*.34,-9.39,.19,38,.19,0,0,Math.PI/2)
 }
 for(const z of [-5.37,1.83]){
  for(const dz of [-.17,.17]){
   box(steel,0,3.38,z+dz,23,.15,.095)
   led(0x8ab5d0,0,3.29,z+dz,23,.024,.04)
  }
  box(trim,0,2.55,z+.15,22.77,.17,.13)
  for(let j=-11;j<=11;j++){
   box(steel,j,2.97,z+.14,.047,.74,.09)
   if(!economy)for(let k=0;k<4;k++)box(steel,j+k*.25,3.43,z,.034,.034,.42)
  }
  for(const x of [-11.36,-3.8,3.8,11.36]){
   box(trim,x,1.69,z,.15,3.38,.21)
   box(steel,x,3.5,z,.3,.15,.84)
   box(0xd3a450,x,.39,z,.22,.69,.27)
  }
 }
 for(const dz of [-.17,.17])box(steel,7.6+dz,3.38,-1.77,.09,.15,7.2)
 bays.forEach(([x,z],i)=>{
  const row=rows[i]
  bay=i
  const accent=row.constraint?0xffb656:0x75cddd
  box(0x142536,x,.055,z,7.13,.09,3.26)
  for(const side of [-1,1]){
   box(accent,x,.045,z+side*1.78,7.14,.04,.049)
   box(accent,x+side*3.58,.045,z,.045,.04,3.6)
   for(let k=0;k<6;k++)add('box',accent,x+side*(3.4-.13*k),.039,z+1.96,.064,.02,.29,0,.4)
  }
  box(dark,x,.038,z+2.2,5.45,.03,.1)
  led(accent,x-2.72*(1-row.utilization),.06,z+2.2,5.44*row.utilization,.022,.064)
  for(let j=0;j<row.machines;j++){
   const t=tool(row.machines,j)
   bx=x+t.x;bz=z;scale=t.scale
   toolBody(i)
  }
  bx=0;bz=0;scale=1
 })
 const group=new T.Group()
 for(const [part,items] of batches){
  const cylinder=['tube','drum','disc'].includes(part)
  const geometry=cylinder?new T.CylinderGeometry(.5,.5,1,economy?10:24):
   part==='round'&&!economy?new RoundedBoxGeometry(1,1,1,1,.055):new T.BoxGeometry()
  const glass=part==='glass',metal=cylinder||part==='alloy'
  const material=part==='light'?new T.MeshBasicMaterial({color:new T.Color(2.4,2.4,2.4)}):
   new T.MeshStandardMaterial({metalness:metal?.82:glass?.45:.35,roughness:metal?.24:glass?.11:.41,
    transparent:glass,opacity:glass?.36:1,depthWrite:!glass})
  const batch=new T.InstancedMesh(geometry,material,items.length)
  batch.userData.ids=items.map(item=>item.bay)
  items.forEach(({matrix,color},index)=>{batch.setMatrixAt(index,matrix);batch.setColorAt(index,color)})
  batch.castShadow=!glass&&part!=='light'
  batch.receiveShadow=true
  group.add(batch)
 }
 return group
}
