const {chromium}=require('playwright-core')
const fs=require('fs'),assert=require('node:assert/strict')
const code=require('esbuild').buildSync({stdin:{contents:fs.readFileSync('main.js','utf8').replace('requestAnimationFrame(frame)','window.ready=true')+`
window.run=(useSkill)=>{
 if(mode==='end')$('quit').click()
 $('start').click()
 let skills=0
 for(let i=0;i<30000&&mode==='play';i++){
   if(useSkill&&foes.length===1)target=foes[0]
   if(useSkill&&available()&&energy>=100&&foes.some(f=>f.pos.distanceTo(p)<4)){burst();skills++}
   tick(1/60)
 }
 return [mode,hp,wave,kills,skills]
}`,resolveDir:__dirname},bundle:true,write:false,loader:{'.glb':'binary','.jpeg':'dataurl','.jpg':'dataurl','.png':'dataurl','.mp3':'dataurl'}}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e.message))
 await page.setContent(fs.readFileSync('index.html','utf8').replace('<script defer src="play.js"></script>',''))
 await page.addScriptTag({content:code})
 await page.waitForFunction(()=>window.ready)
 const results=await page.evaluate(()=>[run(false),run(true)])
 console.log(results)
 assert.equal(results[0][1],0)
 assert.ok(results[1][1]>0)
 assert.equal(results[1][2],10)
 assert.equal(results[1][3],222)
 assert.ok(results[1][4]>0)
 }finally{await browser.close()}
})()
