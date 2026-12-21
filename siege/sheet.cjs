const fs=require('fs'),{chromium}=require('playwright-core')
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
import * as T from 'three'
import {regalia} from './regalia'
import {prepareArmour} from './general'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import bytes from './models/shuolang-q.glb'
const r=new T.WebGLRenderer({antialias:true})
r.setSize(2160,820)
document.body.append(r.domElement)
const scene=new T.Scene()
scene.background=new T.Color(0x292326)
const light=new T.DirectionalLight(0xffebcf,2)
light.position.set(-3,6,5)
scene.add(light,new T.HemisphereLight(0xffffff,0xffe6d2,1.9))
const fill=new T.DirectionalLight(0xb3dfff,2.7)
fill.position.set(2,4,-4)
scene.add(fill)
const camera=new T.OrthographicCamera(-1.29,1.29,1.47,-1.47,.1,20)
camera.position.set(0,1.31,6)
new GLTFLoader().parse(bytes.buffer,'',g=>{
 scene.add(g.scene)
 g.scene.getObjectByName('regalia').visible=false
 prepareArmour(T,r,g.scene)
 const cloth=regalia(g.scene,false);cloth(.78,.96)
 r.autoClear=false;r.clear()
 ;[0,-Math.PI/2,Math.PI].forEach((a,i)=>{
 g.scene.position.x=i===1?-.13:0;g.scene.rotation.y=a
 r.setScissorTest(true);r.setScissor(i*720,0,720,820);r.setViewport(i*720,0,720,820)
 r.render(scene,camera)
 })
 window.portrait=()=>{
   r.setScissorTest(false);r.setSize(512,512);r.setViewport(0,0,512,512)
   scene.background=new T.Color(0x321d21)
   g.scene.rotation.y=.17
   camera.left=-.415;camera.right=.415;camera.top=.415;camera.bottom=-.415
   camera.position.y=1.815;camera.updateProjectionMatrix()
   r.clear();r.render(scene,camera)
   return r.domElement.toDataURL('image/jpeg',.97)
 }
 window.ready=true
})`},bundle:true,write:false,loader:{'.glb':'binary'}}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:2160,height:875}})
 await p.setContent('<body style="margin:0;background:#100e0e;color:#ffda95;font:32px KaiTi"><div style="position:absolute;bottom:9px;width:100%;display:flex;justify-content:space-around"><span>正 面</span><span>侧 面</span><span>背 面</span></div>')
 await p.addScriptTag({content:code})
 await p.waitForFunction(()=>window.ready)
 await p.screenshot({path:'shuolang-q-sheet.jpg',quality:96})
 fs.writeFileSync('models/shuolang-q-face.jpeg',Buffer.from((await p.evaluate(()=>window.portrait())).split(',')[1],'base64'))
 }finally{await b.close()}
})()
