const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('playwright-core')
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:fs.readFileSync('main.js','utf8').replaceAll('requestAnimationFrame(frame)','window.ready=true')+`
window.jump=(n)=>{
 for(let i=0;i<n&&mode==='play';i++){time+=1/60;tick(1/60)}
 frame(last+1000/60)
 return [mode,wave,challenge,foes.length,hp]
}
window.draw=()=>frame(last+1000/60)
window.blockTest=()=>{
 const f=foes[0];f.pos.copy(p).add(V(0,0,-2))
 const before=hp
 takeHit(f,30)
 return [move.name,before===hp,guardWait===.85]
}
window.poseName=()=>move?.name
window.cooldown=()=>leapWait
window.preview=()=>{for(let j=0;j<44;j++){time+=1/60;tick(1/60)}draw()}
window.won=()=>{for(let i=0;i<6;i++)routes.win(i)}

window.completeRun=()=>{
 $('start').click()
 for(let i=0;i<30000&&mode==='play';i++){
   if(foes.length===1)target=foes[0]
   if(available()&&energy>=100&&foes.some(f=>f.pos.distanceTo(p)<4))burst()
   tick(1/60)
 }
 return [mode,hp,wave,kills]
}
window.boost=()=>gust
window.clearWave=()=>{
 for(let j=0;j<3&&!objective&&!finish;j++){
   if(foes[0]?.duel?.phase==='intro'){skipArrival();tick(1/60)}
   for(const f of foes)hurt(f,9999,true)
   freeze=0;tick(1/60)
 }
 for(let i=0;i<12;i++)fx.paint(.12,true,time,p,0,0,null)
}
`},bundle:true,write:false,loader:{'.glb':'binary','.jpeg':'dataurl','.jpg':'dataurl','.png':'dataurl','.mp3':'dataurl'}}).outputFiles[0].text
;(async()=>{
const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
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
 await p.evaluate(()=>draw())
 await shot('river-hero')
 await p.click('#return')
 await p.click('#guide')
 await shot('river-help')
 await p.click('#closeHelp')
 await p.click('#start')
 await p.evaluate(()=>jump(26))
 await shot('river-story')
 await p.click('#parry')
 assert.equal(await p.evaluate(()=>poseName()),'parry')
 await p.evaluate(()=>jump(7))
 assert.deepEqual(await p.evaluate(()=>blockTest()),['riposte',true,true])
 await p.evaluate(()=>jump(18))
 await shot('river-counter')
 await p.evaluate(()=>jump(33))
 await p.click('#vault')
 await p.evaluate(()=>jump(15))
 assert.equal(await p.evaluate(()=>poseName()),'vault')
 await shot('river-vault')
 await p.evaluate(()=>jump(29))
 assert.ok(await p.evaluate(()=>cooldown()>0))
 await p.click('#pause');await p.click('#quit')
 await p.click('#campaignOpen');await p.click('#marchGrid button:nth-child(2)')
 await p.evaluate(()=>{clearWave();jump(62)})
 assert.ok(await p.isVisible('#boons'))
 await shot('river-choice')
 await p.click('#gust')
 assert.equal(await p.evaluate(()=>boost()),1)
 await p.click('#pause');await p.click('#quit')
 await p.evaluate(()=>won())
 await p.click('#campaignOpen');await p.click('#readStory')
 await shot('river-book')
 await p.click('#closeStory');await p.click('#campaignBack')
 await p.click('#lordsOpen');await p.click('#eastTab')
 for(let i=4;i<=6;i++){
   await p.click('.lordCard:nth-child('+i+')')
   await p.evaluate(()=>preview())
   await shot('river-boss-'+i)
   await p.evaluate(()=>jump(135))
   await shot('river-fight-'+i)
   await p.click('#pause');await p.click('#quit')
   await p.click('#lordsOpen')
 }
 await p.click('#closeLords')
 const result=await p.evaluate(()=>completeRun())
 console.log(result)
 assert.equal(result[3],222);assert.ok(result[1]>0)
 assert.deepEqual(errors,[])
}finally{await b.close()}
})()
