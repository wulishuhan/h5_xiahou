const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('playwright-core')
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:fs.readFileSync('main.js','utf8').replaceAll('requestAnimationFrame(frame)','window.ready=true')+`
window.entry=()=>{for(let i=0;i<45;i++){time+=1/60;tick(1/60)}frame(last+1000/60)}
window.skillShot=()=>{energy=100;burst();for(let i=0;i<5;i++)frame(last+1000/24)}
window.settleCards=()=>{for(let j=0;j<17;j++)frame(last+1000/24)}
window.soulTrial=(kind)=>{
  const events=[]
  const dummy={pos:p.clone().add(V(0,0,-1.3)),hp:500}
  const testHud=document.createElement('div')
  const trial=spirits(testHud,fx,tone,(_,d)=>events.push(d))
  trial.offer()
  if(kind===0)trial.tick(5,[])
  else trial.choose(kind)
  trial.cast(['spin','roll','vault'][kind],p,V(0,0,-1))
  for(let i=0;i<60;i++)trial.tick(1/60,[dummy])
  trial.clear();fx.clear()
  return events
}
window.fieldScene=(n)=>{
 for(let i=0;i<n;i++){
   if(i<32&&i%3===0)frame(last+1000/60)
   else {time+=1/60;tick(1/60);fx.paint(1/60,true,time,p,0,0,null)}
   if(souls.choosing)break
 }
 frame(last+1000/60)
 return [kills,souls.choosing]
}
window.walkTrail=(n)=>{
 for(let i=0;i<n&&mode==='play';i++){
   if(souls.choosing)souls.choose(0)
   if(available()&&energy>=100&&foes.some(f=>f.pos.distanceTo(p)<4))burst()
   time+=1/60;tick(1/60,i%6===0)
   if(i%5===0)fx.paint(1/12,true,time,p,0,0,null)
 }
 for(let i=0;i<9;i++)frame(last+1000/30)
 return [mode,Math.round(p.x),Math.round(p.z),foes.length,kills,hp,discovered.size,offroad?.title,[...ranks]]
}
window.campTrial=()=>{checkpoint=2;$('start').click();return [...ranks]}
window.fightThrough=()=>{
 const ranks=new Set()
 for(let i=0;i<30000&&mode==='play';i++){
   if(foes.length===1)target=foes[0]
   if(available()&&energy>=100&&foes.some(f=>f.pos.distanceTo(p)<4))burst()
   time+=1/60;tick(1/60,i%6===0)
   if(i%10===0)fx.paint(1/6,true,time,p,0,0,null)
   const s=foes[0]?.duel
   if(s&&s.ranks)ranks.add(s.id+'-'+s.ranks)
 }
 return [mode,wave,kills,hp,[...ranks]]
}
window.escortScene=()=>{
 skipArrival()
 for(let i=0;i<23;i++)frame(last+1000/24)
 return [foes.length,foes[0].duel.ranks]
}
window.runUntil=(phase,attack,rage=false)=>{
 let f=foes[0]
 if(rage)f.hp=.46*f.max
 hp=100;immune=0
 for(let i=0;i<1000&&mode==='play';i++){
   // Keep the requested phase stable despite auto-attacks after a dive.
   f.hp=rage?.46*f.max:f.max
   time+=1/60;tick(1/60)
   if(i%10===0)fx.paint(1/6,true,time,p,0,0,null)
   const progress=phase==='action'?({glacier:.36,rime:.29,mountain:.18,skyfall:.74,storm:.31,breach:.76}[attack]??.48):attack==='mountain'?.77:.48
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
 const dir=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'siege-lords-'))
 try{
   fs.copyFileSync('index.html',dir+'/index.html')
   fs.writeFileSync(dir+'/play.js',code)
   await p.goto(require('url').pathToFileURL(dir+'/index.html').href+(process.argv.includes('--raid')?'#raid':''))
 }finally{
   fs.unlinkSync(dir+'/index.html');fs.unlinkSync(dir+'/play.js');fs.rmdirSync(dir)
 }
 await p.waitForFunction(()=>window.ready)
 const shot=name=>p.screenshot({path:name+'.jpg',quality:95})
 await shot('menu')
 const opening=process.argv.includes('--opening')
 const raid=process.argv.includes('--raid')
 if(process.argv.includes('--trail')){
   await p.click('#start')
   console.log(await p.evaluate(()=>fieldScene(53)));await shot('encircled')
   for(const [x,z,name] of [[0,-36,'north'],[9,34,'south']]){
     await p.keyboard.press('KeyM')
     await p.waitForSelector('#chart',{timeout:6000})
     const position={x:568+(x-81)*5.15,y:255+z*5.15}
     await p.locator('#chart').hover({position})
     assert.match(await p.textContent('#routeHint'),name==='north'?/长戟阵/:/双刃队/)
     await shot('chart-'+name)
     await p.locator('#chart').click({position})
     if(name==='north'){
       await p.evaluate(()=>walkTrail(95))
       await shot('guiding-light')
     }
     const state=await p.evaluate(n=>walkTrail(n),name==='north'?259:640)
     console.log(state);await shot('trail-'+name)
     assert.equal(state[0],'play')
     const after=await p.evaluate(()=>walkTrail(780))
     console.log(after);await shot('treasure-'+name)
     assert.equal(after[6],name==='north'?1:2)
     assert.deepEqual(after[8],name==='north'?[1,0,0]:[1,1,0])
   }
   await p.click('#pause');await p.click('#quit')
   assert.deepEqual(await p.evaluate(()=>campTrial()),[0,0,0])
   await p.keyboard.press('KeyM')
   const position={x:568+(62-81)*5.15,y:255-38*5.15-31}
   await p.locator('#chart').hover({position})
   assert.match(await p.textContent('#routeHint'),/裂山卫/)
   await p.locator('#chart').click({position})
   const camp=await p.evaluate(()=>walkTrail(1700))
   console.log(camp);await shot('treasure-fire')
   assert.deepEqual(camp[8],[0,0,1])
   assert.deepEqual(errors,[]);return
 }
 if(process.argv.includes('--cast')){
   if(raid)await p.click('#closeLords')
   await p.click('#castOpen')
   await p.waitForFunction(()=>getComputedStyle(document.querySelector('#characterArt')).backgroundImage.startsWith('url('))
   await p.waitForTimeout(400)
   await shot('cast-hero')
   for(const [i,name] of ['枯骨卫','青翎','镇岳','裂山'].entries()){
     await p.keyboard.press('ArrowRight')
     assert.equal(await p.textContent('#characterName'),name)
     await shot('cast-'+i)
   }
   await p.keyboard.press('Escape')
   await p.click('#start')
   await p.evaluate(()=>fieldScene(48));await shot('first-contact')
   await p.evaluate(()=>skillShot());await shot('hero-cut')
   await p.click('#pause');await p.click('#quit')
   if(raid)await p.evaluate(()=>{location.hash='raid'})
 }
 if(raid){
   for(const [id,n] of [[5,7],[0,5]]){
     if(!id){
       await p.click('#lordsOpen');await p.click('#westTab')
       assert.equal(await p.getAttribute('#retinue','aria-pressed'),'false')
       await p.click('#retinue')
     }else await shot('raid-menu')
     assert.equal(await p.getAttribute('#retinue','aria-pressed'),'true')
     await p.click('.lordCard:nth-child('+(id+1)+')')
     if(id===5){await p.evaluate(()=>entry());await shot('court-arrival')}
     assert.deepEqual(await p.evaluate(()=>escortScene()),[n,1])
     await shot('raid-'+id)
     await p.click('#pause');await p.click('#quit')
   }
 }
 if(opening){
   await p.click('#start')
   await p.evaluate(()=>fieldScene(47))
   await shot('snow-hud')
   const offer=await p.evaluate(()=>fieldScene(1800))
   console.log(offer);assert.deepEqual(offer,[11,true])
   await p.evaluate(()=>settleCards())
   await shot('snow-souls')
   await p.keyboard.press('Digit1')
   assert.equal(await p.textContent('#soulSign'),' 逐月')
   for(const [i,expected] of [[24],[38],[41,41,41]].entries()){
     const hits=await p.evaluate(i=>soulTrial(i),i)
     console.log('spirit',i,hits);assert.deepEqual(hits,expected)
   }
   await p.click('#pause');await p.click('#quit')
 }
 const lists=[['rush','rime','glacier','frost'],['fire','nova'],['slash','mountain','cross','soul','crush'],['pincer','breach'],['feathers','sunfall'],['storm','skyfall','breath','tail','coil']]
 for(const [id,list] of lists.entries()){
   if(raid)continue
   if(opening&&id!==0)continue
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
      if(id>=3||attack==='mountain'||id===0){
        const active=await p.evaluate(a=>runUntil('action',a),attack)
        assert.equal(active[0],'action')
        await shot('action-'+attack)
      }
      assert.equal(await p.isVisible('#bossbar'),true)
      assert.equal(r[0],'cast');assert.equal(r[1],attack);assert.ok(r[3]>0)
   }
   const rage=await p.evaluate(a=>runUntil('cast',a,true),list[0])
   assert.equal(rage[2],true)
   if(id===0){
     const ice=await p.evaluate(()=>runUntil('cast','glacier',true))
     console.log(ice);assert.equal(ice[3],7)
     await shot('rage-glacier')
   }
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
 if(opening||raid){
   await p.click('#start')
   const result=await p.evaluate(()=>fightThrough())
   console.log(result);assert.deepEqual(result.slice(0,3),['end',10,398]);assert.ok(result[3]>0)
   assert.equal(result[4].length,12)
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
})()
