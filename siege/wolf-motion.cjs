const {chromium}=require('playwright-core'),fs=require('fs')
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {bindMotion} from './motion'
import {prepareArmour} from './general'
const oldMotion=bindMotion
import {prepareArmour as oldArmour} from '../.tmp_shots/wolf-before/general'
import current from './models/shuolang-q-rig.glb'
import old from '../.tmp_shots/wolf-before/models/shuolang-q-rig.glb'
import {practiceRoom} from './drill'
const loader=new GLTFLoader()
const r=new T.WebGLRenderer({antialias:true})
r.setSize(640,640)
const c=document.createElement('canvas')
c.width=1280;c.height=720
const ctx=c.getContext('2d')
const room=practiceRoom(()=>({querySelectorAll:()=>[]}),()=>{})
Promise.all([old,current].map(async(data,i)=>{
 const g=await loader.parseAsync(data.buffer,'')
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.1,20)
 scene.background=new T.Color(0x2e2829)
 scene.add(g.scene)
 const ink=(i?prepareArmour:oldArmour)(T,r,g.scene)
 const motion=(i?bindMotion:oldMotion)(g)
 camera.position.set(0,1.75,5.65)
 camera.lookAt(0,1.19,0)
 return {g,scene,camera,ink,motion}
})).then(actors=>{
let t=0,frame=0
window.render=()=>{
 const preview=frame<84
 let state
 for(let j=0;j<2;j++){
  const dt=t>=2.9&&t<4.16?1/96:1/48
  state=preview?{speed:0,action:null}:room.sample(dt);if(!preview)t+=dt
  for(const a of actors)a.motion.update(state.speed,state.action,dt,state.hit)
 }
 ctx.fillStyle='#141011';ctx.fillRect(0,0,1280,720)
 actors.forEach(({scene,g,camera,ink},i)=>{
  const u=frame/84
  const zoom=preview?T.MathUtils.smoothstep(u,.02,.52):1
  camera.position.set(0,1.76,3.48+2.17*zoom)
  camera.lookAt(0,1.68-.49*zoom,0)
  g.scene.rotation.y=preview?.14+7.36*T.MathUtils.smootherstep(u,.18,1):t<3?1.22-.84*Math.min(1,Math.max(0,t-2)*1.2):.38
  ink.animate(frame/24,state.speed?1:0)
  r.render(scene,camera)
  ctx.drawImage(r.domElement,i*640,0)
  ctx.textAlign='center';ctx.fillStyle=i?'#ffdb92':'#abb7c8';ctx.font='bold 28px Microsoft YaHei'
  ctx.fillText(i?'新版':'旧版',320+i*640,689)
 })
 ctx.fillStyle='#eee1c6';ctx.fillText(preview?'朔狼 · 模型对照':t>=2.9&&t<4.16?'连斩 × 0.5':t<2.9?'疾行':t<7.24?'蓄力连招':'受击',640,689)
 ctx.fillRect(639,0,2,640)
 frame++
 return c.toDataURL('image/jpeg',.95).split(',')[1]
}
})`},bundle:true,write:false,loader:{'.glb':'binary'}}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage()
 page.on('pageerror',console.log)
 await page.addScriptTag({content:code})
 await page.waitForFunction(()=>!!window.render,null,{timeout:90000})
 const cp=require('node:child_process')
    const path=cp.execFileSync('python',['-c','import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'],{encoding:'utf8'}).trim()
    const file=cp.spawn(path,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-an','-pix_fmt','yuv420p','-c:v','libx264','-crf','17','-preset','veryfast','-movflags','+faststart','wolf-motion.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
    const finished=new Promise((ok,no)=>file.once('close',n=>n?no(Error('ffmpeg '+n)):ok()))

 for(let i=0;i<332;i++){
   const jpg=Buffer.from(await page.evaluate(()=>window.render()),'base64')
   if(i===176)fs.writeFileSync('wolf-motion.jpg',jpg)
   if(!file.stdin.write(jpg))await new Promise(ok=>file.stdin.once('drain',ok))
 }
 file.stdin.end();await finished
 }finally{await browser.close()}
})()
