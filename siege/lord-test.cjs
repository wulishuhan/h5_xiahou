const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('playwright-core')
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:fs.readFileSync('main.js','utf8').replaceAll('requestAnimationFrame(frame)','window.ready=true')+`
window.entry=()=>{for(let i=0;i<45;i++){time+=1/60;tick(1/60)}frame(last+1000/60)}
window.runUntil=(phase,attack,rage=false)=>{
 let f=foes[0]
 if(rage)f.hp=.46*f.max
 hp=100;immune=0
 for(let i=0;i<1000&&mode==='play';i++){
   // Keep the requested phase stable despite auto-attacks after a dive.
   if(!rage)f.hp=f.max
   time+=1/60;tick(1/60)
   if(i%10===0)fx.paint(1/6,true,time,p,0,0,null)
   const progress=phase==='action'?({mountain:.18,skyfall:.74,storm:.31,breach:.76}[attack]??.48):attack==='mountain'?.77:.48
   if(f.duel.phase===phase&&f.duel.move===attack&&f.duel.progress>progress&&f.duel.enraged===rage)break
 }
 frame(last+1000/60)
 return [f.duel.phase,f.duel.move,f.duel.enraged,f.stamps.filter(m=>m.visible).length,hp]
}
window.dieLord=()=>{
 const f=foes[0]
 hurt(f,9999,true)
 for(let i=0;i<100&&mode==='play';i++)tick(1/60)
 return [mode,earned,world.children.includes(f.obj),f.stamps.some(m=>!!m.parent)]
}
window.reviveLord=()=>[mode,foes.length,foes[0].duel.id,foes[0].duel.enraged]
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
 await shot('menu')
 const lists=[['rush','frost'],['fire','nova'],['slash','mountain','cross','soul','crush'],['pincer','breach'],['feathers','sunfall'],['storm','skyfall','breath','tail','coil']]
 for(const [id,list] of lists.entries()){
   if(process.argv.includes('--east')&&id<3)continue
   if(process.argv.includes('--giants')&&![2,3,5].includes(id))continue
   await p.click('#lordsOpen')
   if(id===3){await p.click('#eastTab');await p.waitForTimeout(480);await shot('east-lords')}
   if(id===0){await p.waitForTimeout(480);await shot('lords');assert.ok(await p.locator('.lordArt').first().evaluate(e=>getComputedStyle(e).backgroundImage.startsWith('url(')))}
   await p.click('.lordCard:nth-child('+(id+1)+')')
   assert.equal(await p.isVisible('#arrival'),true)
   await p.evaluate(()=>entry())
   assert.match(await p.textContent('#arrivalSub'),new RegExp(['断魂桥','赤旗营','烬夜关','沉舟渡','焚灯寺','无明殿'][id]))
   await shot('arrival-'+id)
   for(const attack of list){
      const r=await p.evaluate(a=>runUntil('cast',a),attack)
      console.log(r)
      await shot('lord-'+attack)
      if(id>=3||attack==='mountain'){
        const active=await p.evaluate(a=>runUntil('action',a),attack)
        assert.equal(active[0],'action')
        await shot('action-'+attack)
      }
      assert.equal(await p.isVisible('#bossbar'),true)
      assert.equal(r[0],'cast');assert.equal(r[1],attack);assert.ok(r[3]>0)
   }
   const rage=await p.evaluate(a=>runUntil('cast',a,true),list[0])
   assert.equal(rage[2],true)
   if(id===2){
     for(const a of ['reverse','mountain']){
       const state=await p.evaluate(name=>runUntil('cast',name,true),a)
       console.log(state)
       assert.equal(state[1],a)
       await shot('fury-'+a)
     }
   }
   assert.deepEqual(await p.evaluate(()=>dieLord()),['end',0,false,false])
   assert.ok(await p.isVisible('#quit'))
   if(id===2){
     await shot('lord-result')
     await p.click('#quit')
     assert.equal(await p.textContent('#startLabel'),'出战')
     continue
   }
   await p.click('#start')
   assert.deepEqual(await p.evaluate(()=>reviveLord()),['play',1,id,false])
   await p.click('#pause');await p.click('#quit')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
})()
