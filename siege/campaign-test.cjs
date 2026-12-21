const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('playwright-core')
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:fs.readFileSync('main.js','utf8').replaceAll('requestAnimationFrame(frame)','window.ready=true')+`
window.jump=(n)=>{
 for(let i=0;i<n&&mode==='play';i++){time+=1/60;tick(1/60)}
 frame(last+1000/60)
 return [mode,wave,challenge,foes.length,hp]
}
window.defeat=()=>{hp=0;tick(1/60)}
window.clearWave=()=>{
 for(let j=0;j<3&&!objective&&!finish;j++){
   for(const f of foes)hurt(f,9999,true)
   tick(1/60);freeze=0
 }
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
 await shot('menu')
 await p.click('#campaignOpen')
 await shot('campaign')
 for(const id of [5,6,7,8,9,10]){
   await p.click('#marchGrid button:nth-child('+id+')')
   const info=await p.evaluate(n=>jump(n),id>=7?194:65)
   console.log(info)
   assert.equal(info[1],id)
   await shot('campaign-'+id)
   if(id===7){
     await p.evaluate(()=>defeat())
     await p.click('#start')
     assert.equal((await p.evaluate(()=>jump(5)))[1],id)
   }
   await p.click('#pause');await p.click('#quit');await p.click('#campaignOpen')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
})()
