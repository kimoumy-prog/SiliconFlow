import {useEffect,useMemo,useRef} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import * as T from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
export type Quality='Performance'|'Balanced'|'Cinematic Ultra'

/** One depth-aware composite in Ultra. Sample linear light before the output transform. */
function effects(){
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(1,1)})
 const shader=new T.ShaderMaterial({
  uniforms:{colorMap:{value:target.texture},depthMap:{value:target.depthTexture},pixel:{value:new T.Vector2()},
   clips:{value:new T.Vector2()},focus:{value:0}},
  depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   uniform sampler2D colorMap,depthMap;
   uniform vec2 pixel,clips;
   uniform float focus;
   varying vec2 uv0;
   float dist(vec2 p){
    float z=texture2D(depthMap,p).r;
    return clips.x*clips.y/(clips.y-z*(clips.y-clips.x));
   }
   void main(){
    float d=dist(uv0);
    float radius=focus>0.?smoothstep(.12,.62,abs(d-focus)/focus)*3.:0.;
    vec3 col=texture2D(colorMap,uv0).rgb, blur=vec3(0.), glow=vec3(0.);
    float occ=0.;
    for(int i=0;i<12;i++){
     float a=float(i)*2.39996;
     vec2 dir=vec2(cos(a),sin(a))*pixel*sqrt((float(i)+.5)/12.);
     float diff=d-dist(uv0+dir*clamp(115./d,3.,14.));
     occ+=smoothstep(.04,.21,diff)*(1.-smoothstep(.25,.85,diff));
     glow+=max(texture2D(colorMap,uv0+dir*7.).rgb-vec3(1.18),vec3(0.));
     if(radius>0.)blur+=texture2D(colorMap,uv0+dir*radius).rgb;
    }
    if(radius>0.)col=mix(col,blur/12.,.78);
    col=col*(1.-.38*occ/12.)+glow*.012;
    col*=vec3(.978,1.,1.024)*(1.-.27*dot(uv0-.5,uv0-.5));
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const quad=new FullScreenQuad(shader)
 return {target,shader,quad}
}

export function Optics({quality,moving,focus}:{quality:Quality;moving:boolean;focus:{current:number}}){
 const {gl,scene,setDpr,invalidate}=useThree()
 const ultra=quality==='Cinematic Ultra'&&gl.extensions.has('EXT_color_buffer_float')
 const fx=useMemo(()=>ultra?effects():null,[ultra])
 const perf=useRef({frames:0,total:0,ratio:1})
 useEffect(()=>{
  const ratio=Math.min(window.devicePixelRatio,quality==='Performance'?1:ultra?1.8:1.35)
  perf.current={frames:0,total:0,ratio};setDpr(ratio)
  if(quality==='Performance')return
  const generator=new T.PMREMGenerator(gl)
  const room=new RoomEnvironment()
  const env=generator.fromScene(room,.045)
  scene.environment=env.texture;scene.environmentIntensity=.7
  room.dispose();generator.dispose();invalidate()
  return ()=>{scene.environment=null;env.dispose()}
 },[gl,scene,quality,ultra,setDpr,invalidate])
 useEffect(()=>()=>{fx?.quad.dispose();fx?.shader.dispose();fx?.target.dispose()},[fx])
 useFrame(({camera,size},delta)=>{
  const stat=perf.current
  if(delta<.25&&delta>0){
   stat.frames++;stat.total+=delta
   if(stat.frames>=36){
    const ms=stat.total*1000/stat.frames
    const max=Math.min(devicePixelRatio,quality==='Performance'?1:ultra?1.8:1.35)
    const next=ms>48?Math.max(.68,stat.ratio*.82):ms<19?Math.min(max,stat.ratio+.1):stat.ratio
    if(next!==stat.ratio){setDpr(next);stat.ratio=next}
    stat.frames=0;stat.total=0
   }
  }
  if(!fx){gl.render(scene,camera);return}
  const w=Math.max(1,Math.round(size.width*gl.getPixelRatio())),h=Math.max(1,Math.round(size.height*gl.getPixelRatio()))
  fx.target.setSize(w,h)
  const u=fx.shader.uniforms
  u.pixel.value.set(1/w,1/h);u.clips.value.set(camera.near,camera.far)
  u.focus.value=moving?focus.current:0
  gl.setRenderTarget(fx.target);gl.render(scene,camera)
  gl.setRenderTarget(null);fx.quad.render(gl)
 },1)
 return null
}
