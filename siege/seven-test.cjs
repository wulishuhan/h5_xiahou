const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('playwright-core')
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:fs.readFileSync('main.js','utf8').replaceAll('requestAnimationFrame(frame)','window.ready=true')+`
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

 await p.click('#look')
 await p.click('#heads');await p.evaluate(()=>document.querySelector('#turnaround').decode());await shot('seven-gallery')
 await p.click('#art');await p.click('#art')
 assert.ok(await p.isHidden('#folio'))
 for(const [i,name] of ['full','face','armor','hand','cover','front'].entries()){
   await p.click('#inspectModes button:nth-child('+(i+1)+')')
   await p.evaluate(()=>draw());await shot('seven-'+name)
   if(i===5){
     await p.addStyleTag({content:'#inspect{visibility:hidden}'})
     await p.screenshot({path:'seven-front-close.jpg',quality:97,clip:{x:280,y:0,width:720,height:720}})
     await p.addStyleTag({content:'#inspect{visibility:visible}'})
   }
 }
 await p.click('#inspectModes button:nth-child(2)');await p.evaluate(()=>profile());await shot('seven-profile')
 await p.click('#return')
 await p.click('#practice')
 for(const [seconds,rot,name] of [[.34,1.17,'run'],[3.13,.69,'slash'],[3.49,-.32,'backhand'],[3.89,.37,'finish']]){
   console.log(await p.evaluate(([s,a])=>demo(s,a),[seconds,rot]))
   await shot('seven-'+name)
 }
 await p.click('#dojoBack')
 await p.click('#start')
 for(const stage of ['cut','back','spin']){
    const got=await p.evaluate(s=>battlePose(s),stage)
    console.log(got)
    await shot('seven-'+stage)
    assert.equal(got[0],stage)
    await p.evaluate(()=>jump(8))
 }
 const run=await p.evaluate(()=>campaignTest());console.log(run);assert.equal(run[2],10);assert.equal(run[3],103);assert.ok(run[1]>0)
 assert.deepEqual(errors,[])
}finally{await b.close()}
})()
