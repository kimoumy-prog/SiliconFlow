import {defineConfig} from 'vite'
import tailwind from '@tailwindcss/vite'
export default defineConfig(({mode})=>{
 const smoke=mode==='smoke'
 const proxy={'/api':smoke?'http://127.0.0.1:18741':'http://127.0.0.1:8000'}
 return {plugins:[tailwind()],optimizeDeps:{include:['react/jsx-dev-runtime','three/examples/jsm/geometries/RoundedBoxGeometry.js',
  'three/examples/jsm/environments/RoomEnvironment.js','three/examples/jsm/postprocessing/Pass.js','three/examples/jsm/controls/OrbitControls.js']},
  server:{host:'127.0.0.1',port:smoke?18742:5173,strictPort:true,proxy},preview:{proxy}}
})
