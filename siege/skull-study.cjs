const fs=require('fs'),{chromium}=require('playwright-core')
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
import * as T from 'three'
import {regalia} from './regalia'
import {bindPortrait,prepareArmour} from './general'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import bytes from './models/shuolang-q.glb'
const r=new T.WebGLRenderer({antialias:true})
r.setSize(1800,650)
document.body.append(r.domElement)
const scene=new T.Scene()
scene.background=new T.Color(0x292326)
const light=new T.DirectionalLight(0xffebcf,2)
light.position.set(-3,6,5)
scene.add(light,new T.HemisphereLight(0xffffff,0xffe6d2,1.9))
const fill=new T.DirectionalLight(0xb3dfff,2.7)
fill.position.set(2,4,-4)
scene.add(fill)
const camera=new T.OrthographicCamera(-1.22,1.22,1.389,-1.389,.1,20)
camera.position.set(0,1.22,6)
new GLTFLoader().parse(bytes.buffer,'',g=>{
 scene.add(g.scene)
 const pose=bindPortrait(g.scene)
 prepareArmour(T,r,g.scene)
 const cloth=regalia(g.scene,false);cloth(.78,.96)
 r.autoClear=false;r.clear()
 ;[0,.14,1.55].forEach((a,i)=>{
 pose(.2,i===1,i===0);g.scene.position.x=i===1?.066:0;g.scene.rotation.y=a; camera.left=-.51;camera.right=.51;camera.top=.5525;camera.bottom=-.5525;camera.position.y=1.835;camera.updateProjectionMatrix()
 r.setScissorTest(true);r.setScissor(i*600,0,600,650);r.setViewport(i*600,0,600,650)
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
 const p=await b.newPage({viewport:{width:1800,height:650}})
 await p.setContent('<body style="margin:0;background:#100e0e;color:#ffda95;font:32px KaiTi"><div style="position:absolute;bottom:9px;width:100%;display:flex;justify-content:space-around"><span>正 面</span><span>侧 面</span><span>背 面</span></div>')
 await p.addScriptTag({content:code})
 await p.waitForFunction(()=>window.ready)
 await p.screenshot({path:'skull-study.jpg',quality:96})
 }finally{await b.close()}
})()
