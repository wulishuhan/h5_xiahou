const fs=require('fs'),{chromium}=require('playwright-core')
const content=fs.readFileSync('main.js','utf8').replaceAll('requestAnimationFrame(frame)','window.ready=true').replace('portraitSilk(time,0);',`full.scene.getObjectByName('body').rotation.set(0,0,0);full.scene.getObjectByName('head').rotation.set(0,0,0);portraitSilk(time,0);`)+`
window.front=i=>{
 viewAt(i);yaw=pitch=0;zoom=i?2.38:.975
 frame(last+1000/60)
}`
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:content},bundle:true,write:false,loader:{'.glb':'binary','.jpeg':'dataurl','.jpg':'dataurl','.png':'dataurl','.mp3':'dataurl'}}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({headless:true,channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.setDefaultTimeout(120000)
 p.on('pageerror',e=>console.log(e.message.slice(0,180)))
 await p.setContent(fs.readFileSync('index.html','utf8').replace('<script defer src="play.js"></script>',''))
 await p.addScriptTag({content:code})
 await p.waitForFunction(()=>window.ready)
 await p.click('#look')
 await p.addStyleTag({content:'#inspect{visibility:hidden}'})
 for(const i of [1,0]){
 await p.evaluate(i=>front(i),i)
 await p.screenshot({path:'front-'+(i?'face':'body')+'.jpg',quality:97,clip:i?{x:280,y:0,width:720,height:720}:undefined})
 }
 }finally{await b.close()}
})()
