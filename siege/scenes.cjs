// Deterministic stage selection for headless combat screenshots.
const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('playwright-core')
const dir='../.tmp_shots/scenery/'
fs.mkdirSync(dir,{recursive:true})
const source=fs.readFileSync('main.js','utf8').replaceAll('requestAnimationFrame(frame)','window.ready=true')
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:source+`
window.comboProbe=hz=>{
 if(mode==='play'){$('pause').click();$('quit').click()}
 $('start').click();spawn()
 const dummy=foes[0]
 for(const f of foes)f.wait=99
 dummy.pos.copy(p).add(V(1.5,0,0))
 dummy.hp=dummy.max=9999;target=dummy
 const trace=[],hits=[]
 let prev=0
 for(let i=0;i<2*hz;i++){
   const steps=Math.ceil(60/hz)
   for(let j=0;j<steps;j++){
     const dt=1/hz/steps
     time+=dt;tick(dt)
     if(combo!==prev){hits.push([move?.name,Math.round((i+(j+1)/steps)*1000/hz)]);prev=combo}
   }
   const tip=motion.socket.localToWorld(V(-.64,.52,1.25))
   trace.push(tip)
   if(combo>=3&&move?.t>.36)break
 }
 const gaps=trace.slice(1).map((v,i)=>v.distanceTo(trace[i]))
 return {hz,hits,stalled:gaps.filter(d=>d<.00001).length,maxStep:Math.max(...gaps).toFixed(3)}
}
window.stageView=(n,action)=>{
 if(mode==='play'){$('pause').click();$('quit').click()}
 $('start').click()
 const here=battles[n-1]
 p.set(here.x-1.2,0,here.z+1)
 focus.copy(p);wave=n-1;spawn();frame(last+1)
 if(['sweep','chop','slam'].includes(action)){
   const axe=foes.find(f=>f.type==='reaver')
   axe.pos.copy(p).add(V(1.22,0,-1.81))
   axe.obj.rotation.y=Math.atan2(-1.22,1.81)
   axe.wind=action==='slam'?.47:axe.chop?1.04:.83
   for(let i=0;i<(action==='slam'?60:31);i++){
     time+=1/60;tick(1/60);fx.paint(1/60,true,time,p,0,0,null)
     if(axe.follow>0)break
   }
   frame(last+1000/30)
   if(action==='slam')return [wave,axe.follow>0&&hp===85?'slam':null,combo,hp]
   return [wave,axe.zone.visible&&axe.wind>0?(axe.chop?'chop':'sweep'):null,combo,hp]
 }
 if(action==='guard'){
   const guard=foes.find(f=>f.type==='sentinel')
   guard.pos.copy(p).add(V(2.81,0,-1.1))
   guard.wait=0
 }
 if(action==='cleave')charge()
 for(let i=0;i<320;i++){
   time+=1/60;tick(1/60)
   fx.paint(1/60,true,time,p,0,0,null)
   if(action==='guard'){
     if(foes.some(f=>f.type==='sentinel'&&f.wind>0&&f.wind<.34))break
   }else if(action?move?.name===action&&move.contactFrame:i===52)break
 }
 const state=[wave,move?.name,combo,hp]
 frame(last+1000/30)
 if(action==='guard'&&threat?.hit.type==='sentinel')state[1]='guard'
 return state
}
`},bundle:true,write:false,loader:{'.glb':'binary','.jpeg':'dataurl','.jpg':'dataurl','.png':'dataurl','.mp3':'dataurl'}}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({headless:true,channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
   const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[]
   p.setDefaultTimeout(90000)
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
   await p.setContent(fs.readFileSync('index.html','utf8').replace('<script defer src="play.js"></script>',''))
   await p.addScriptTag({content:code})
   await p.waitForFunction(()=>window.ready)
   for(const key of process.argv.slice(2)){
     if(key==='probe'){
       for(const hz of [30,60,120]){
         const result=await p.evaluate(h=>comboProbe(h),hz)
         console.log(JSON.stringify(result))
         assert.deepEqual(result.hits.slice(0,3).map(hit=>hit[0]),['cut','back','spin'])
         assert.equal(result.stalled,0)
       }
       continue
     }
     const [n,action]=key.split('-')
     const state=await p.evaluate(([n,a])=>stageView(n,a),[+n,action])
     console.log(key,state)
     assert.equal(state[0],+n)
     if(action)assert.equal(state[1],action)
     await p.screenshot({path:dir+'battle-'+key+'.jpg',quality:96})
   }
   assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
