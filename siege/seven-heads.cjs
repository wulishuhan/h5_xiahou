const fs=require('fs'),{chromium}=require('playwright-core')
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
import * as T from 'three'
import {regalia} from './regalia'
import {bindPortrait,prepareArmour} from './general'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import bytes from './models/shuolang-q.glb'
const r=new T.WebGLRenderer({antialias:true})
r.setSize(2000,1040)
document.body.append(r.domElement)
const scene=new T.Scene()
scene.background=new T.Color(0x251f20)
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
 const head=g.scene.getObjectByName('head')
 head.parent.children.forEach(ob=>{if(ob!==head)ob.visible=false})
 r.setClearColor(0x251f20);r.autoClear=false;r.clear()
 ;[0,-Math.PI/2,Math.PI,-.70,.70,Math.PI/2,-2.36].forEach((a,i)=>{
 pose(0,false,true);g.scene.rotation.y=a
 g.scene.position.x=Math.sin(a)*.12
 camera.left=-.707;camera.right=.707;camera.top=.707;camera.bottom=-.707;camera.position.y=1.985;camera.updateProjectionMatrix()
 const x=i<3?250+i*500:(i-3)*500,y=i<3?540:0
 r.setScissorTest(true);r.setScissor(x,y,500,500);r.setViewport(x,y,500,500)
 r.render(scene,camera)
 })
 window.ready=true
})`},bundle:true,write:false,loader:{'.glb':'binary'}}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:2000,height:1080}})
 await p.setContent('<body style="margin:0;background:#251f20;color:#d8bd96;font:24px KaiTi">'+['正面','左侧','背面','左前','右前','右侧','后侧'].map((label,i)=>'<div style="position:absolute;text-align:center;width:500px;top:'+(i<3?501:1041)+'px;left:'+(i<3?250+i*500:(i-3)*500)+'px">'+label+'</div>').join(''))
 await p.addScriptTag({content:code})
 await p.waitForFunction(()=>window.ready)
 await p.screenshot({path:'seven-heads.jpg',quality:96})
 }finally{await b.close()}
})()
