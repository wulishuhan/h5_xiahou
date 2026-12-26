// Test the real input handlers against a fixed clock. No test hooks in the build.
const {chromium}=require('playwright-core')
const fs=require('fs'),assert=require('node:assert/strict')
const code=require('esbuild').buildSync({stdin:{contents:fs.readFileSync('main.js','utf8')
 .replaceAll('requestAnimationFrame(frame)','window.ready=true')+`
window.stepScene=(dt,n)=>{
  for(let i=0;i<n;i++){
    if(mode!=='play')break
    if(!target&&foes.length)target=closest()
    if(energy>=100&&available()&&foes.some(f=>f.pos.distanceTo(p)<4.5))burst()
    if(i%3===1||i===n-1)frame(last+dt*1000)
    else{time+=dt;tick(dt);fx.paint(dt,true,time,p,0,0,null)}
  }
  return [mode,Math.round(p.x),Math.round(p.z),wave,kills,move?.name,hp,foes[0]?.duel?.id]
}
`,resolveDir:__dirname},bundle:true,write:false,loader:{'.glb':'binary','.jpeg':'dataurl','.jpg':'dataurl','.png':'dataurl','.mp3':'dataurl'}}).outputFiles[0].text
;(async()=>{
  const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.setContent(fs.readFileSync('index.html','utf8').replace('<script defer src="play.js"></script>',''))
    await page.addScriptTag({content:code})
    await page.waitForFunction(()=>window.ready)

    await page.click('#start')
    const shot=filename=>page.screenshot({path:filename+'.jpg',quality:94})
    const seen=new Set()
    for(let i=0;i<800;i++){
      const [mode,x,z,wave,kills,move,hp,boss]=await page.evaluate(()=>stepScene(1/60,14))
      if(boss===0&&!seen.has('firstBoss')){assert.equal(kills,68);seen.add('firstBoss')}
      if(i%11===0)console.log(mode,x,z,wave,kills,move,hp)
      for(const [id,when] of Object.entries({snow:wave===1&&i===4,flank:wave===1&&kills>=8&&kills<13,hit:move==='cut'&&i>6,bridge:x>=23&&wave===2,camp:x>=48&&wave===3,gate:x>=87&&wave===4})){
        if(!when||seen.has(id))continue
        seen.add(id);await shot(id)
      }
      if(mode==='end'||seen.has('gate'))break
    }
    console.log(seen,errors.slice(0,2))
    assert.deepEqual(errors,[])
    assert.ok(['snow','bridge','firstBoss','camp','gate'].every(key=>seen.has(key)))
  }finally{await browser.close()}
})()
