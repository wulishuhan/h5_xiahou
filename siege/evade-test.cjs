const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('playwright-core')
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:fs.readFileSync('main.js','utf8').replaceAll('requestAnimationFrame(frame)','window.ready=true')+`
window.bossTest=()=>{
 $('pause').click();$('quit').click();launchDuel=0;$('start').click();skipArrival()
 for(let i=0;i<210;i++){
   time+=1/60;tick(1/60)
   if(threat&&threat.eta<=.19){
     frame(last+1000/60)
     return [foes[0].duel.move,threat.eta]
   }
 }
 return []
}
window.bossState=()=>[hp,foes[0].hp,foes[0].max,move?.name]
window.setupEvade=(wind=0.19,distance=1.48)=>{
 if(mode==='play'){$('pause').click();$('quit').click()}
 $('start').click();spawn()
 const f=foes[0]
 for(const [i,e] of foes.entries()){
    const a=Math.PI*2*i/7
    e.pos.copy(p).add(V(Math.cos(a)*(i?4:distance),0,Math.sin(a)*4))
    e.wait=4
 }
 f.obj.rotation.y=-Math.PI/2;f.wind=wind
 target=f;notice=0
 frame(last+1000/60)
 return [threat?.eta,stamina,move?.name]
}
window.statusNow=()=>[!!counter,stamina,energy,hp,move?.name,!!move?.reverse,kills]
window.frames=n=>{for(let i=0;i<n;i++)frame(last+1000/30);return statusNow()}
window.battlePose=(stage)=>{
  for(let i=0;i<420;i++){
    time+=1/60;tick(1/60)
    if(move?.name===stage&&move.contactFrame&&freeze>0){
      frame(last+1000/60);return [move.name,hp,kills,freeze]
    }
    if(i%4===0)fx.paint(4/60,true,time,p,0,0,null)
  }
  return [move?.name,hp,kills]
}
window.jump=(n)=>{
 for(let i=0;i<n&&mode==='play';i++){time+=1/60;tick(1/60)}
 frame(last+1000/60)
 return [mode,wave,challenge,foes.length,hp]
}
window.profile=()=>{yaw=1.5;zoom=2.05;pitch=.038;frame(last+1000/60)}
window.draw=()=>frame(last+1000/60)
window.campaignTest=()=>{
 if(mode==='play'){$('pause').click();$('quit').click()}
 $('start').click()
 for(let i=0;i<30000&&mode==='play';i++){
   time+=1/60
   if(foes.length===1)target=foes[0]
   if(available()&&energy>=100&&foes.some(f=>f.pos.distanceTo(p)<4))burst()
   tick(1/60)
 }
 return [mode,hp,wave,kills]
}
window.demo=(seconds,a)=>{
  dojo.select(0);yaw=a;pitch=.085;zoom=1.15
  for(let i=0;i<Math.round(seconds*60)-1;i++){time+=1/60;display(1/60)}
  frame(last+1000/60)
  return $('dojoName').textContent
}
`},bundle:true,write:false,loader:{'.glb':'binary','.jpeg':'dataurl','.jpg':'dataurl','.png':'dataurl','.mp3':'dataurl'}}).outputFiles[0].text
;(async()=>{
const b=await chromium.launch({headless:true,channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[]
 p.setDefaultTimeout(90000)
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,900))}})
 await p.setContent(fs.readFileSync('index.html','utf8').replace('<script defer src="play.js"></script>',''))
 await p.addScriptTag({content:code})
 await p.waitForFunction(()=>window.ready)
 const shot=name=>p.screenshot({path:name+'.jpg',quality:95})

 await p.evaluate(()=>setupEvade(.50));await p.keyboard.press('Space')
 assert.equal((await p.evaluate(()=>statusNow()))[0],false)
 await p.evaluate(()=>setupEvade(.15,3));await p.keyboard.press('Space')
 assert.equal((await p.evaluate(()=>statusNow()))[0],false)
 await p.evaluate(()=>setupEvade());await shot('evade-warning')
 await p.keyboard.press('Space')
 assert.deepEqual((await p.evaluate(()=>statusNow())).slice(0,4),[true,91,52,100])
 await p.evaluate(()=>frames(10)); await shot('evade-ready')
 await p.click('#returnCut')
 assert.equal((await p.evaluate(()=>statusNow()))[5],true)
 const result=await p.evaluate(()=>frames(6));console.log(result)
 assert.ok(result[6]>0&&result[6]<7&&result[3]===100)
 await shot('evade-counter')
 await p.evaluate(()=>setupEvade());await p.click('#dash');await p.evaluate(()=>frames(3));await p.keyboard.press('f')
 assert.equal((await p.evaluate(()=>statusNow()))[5],true)
 await p.evaluate(()=>setupEvade());await p.keyboard.press('Space')
 assert.equal((await p.evaluate(()=>frames(37)))[0],false)
 const cue=await p.evaluate(()=>bossTest());console.log(cue)
 assert.equal(cue[0],'rush')
 await shot('evade-duel')
 await p.keyboard.press('Space');assert.ok((await p.evaluate(()=>frames(14)))[0])
 await shot('evade-duel-ready')
 await p.mouse.click(624,388)
 await p.evaluate(()=>frames(6))
 const boss=await p.evaluate(()=>bossState());console.log(boss);assert.ok(boss[0]===100&&boss[1]<boss[2]&&boss[3]==='riposte')
 await shot('evade-duel-cut')
 console.log('evade OK')
 const run=await p.evaluate(()=>campaignTest());console.log(run);assert.equal(run[2],10);assert.equal(run[3],103);assert.ok(run[1]>0)
 assert.deepEqual(errors,[])
}finally{await b.close()}
})()
