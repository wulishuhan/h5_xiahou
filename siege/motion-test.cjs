const {chromium}=require('playwright-core')
const fs=require('fs'),assert=require('node:assert/strict')
const code=require('esbuild').buildSync({stdin:{contents:fs.readFileSync('main.js','utf8')
 .replaceAll('requestAnimationFrame(frame)','window.ready=true')+`
window.preview=(seconds,rotation)=>{
  dojo.select(0);yaw=rotation;pitch=.09;zoom=1
  for(let i=0;i<Math.round(seconds*60)-1;i++){time+=1/60;display(1/60)}
  frame(last+1000/60)
  const skinned=[]
  hero.traverse(o=>{if(o.isSkinnedMesh)skinned.push(o)})
  const sk=skinned[0].skeleton
  const tips=['footr','footl','Grip','hips'].map(n=>sk.bones.find(b=>b.name===n)?.getWorldPosition(V()).toArray().map(v=>+v.toFixed(3)))
  return [skinned.length,sk.bones.length,$('dojoName').textContent,tips]
}
window.checkReactions=heavy=>{
  if(!wave)spawn()
  const f=foes[0]
  f.type=heavy?'runner':'guard'
  f.pos.copy(p).add(V(0,0,-1))
  f.stun=0;f.wind=.001
  freeze=immune=0
  const before=hp
  act('cut',.329)
  tick(1/60)
  const interrupted=!move
  for(let i=0;i<10;i++)tick(1/60)
  const h=rig.children[1].getObjectByName('hips')
  return {interrupted,damage:before-hp,heavy:heavyHit,flinch,hipY:h.position.y}
}
window.group=()=>{
  const sheet=document.createElement('canvas')
  sheet.width=1440;sheet.height=1320
  const ctx=sheet.getContext('2d')
  ctx.fillStyle='#283951';ctx.fillRect(0,0,1440,1320)
  const samples=[.2,.31,.43,.54,1.9,2.07,3.05,3.1,3.24,3.45,3.57,3.87,4.9,5.46,5.56,5.99,7.36,8.13,8.28,8.5]
  const result=[]
  samples.forEach((t,i)=>{
    const state=window.preview(t,i<6?1.22:i<16?.38:.9)
    ctx.drawImage(canvas,canvas.width*.27,0,canvas.width*.46,canvas.height,i%5*288,Math.floor(i/5)*330,288,330)
    ctx.fillStyle='#faf3ce';ctx.font='16px sans-serif';ctx.fillText(t+' '+state[2],10+i%5*288,24+Math.floor(i/5)*330)
    result.push(state)
  })
  return [sheet.toDataURL('image/jpeg',.93),result]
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
 await page.click('#practice')
 const [jpeg,result]=await page.evaluate(()=>group())
 fs.mkdirSync('../.tmp_shots',{recursive:true})
 fs.writeFileSync('../.tmp_shots/motion-sheet.jpg',Buffer.from(jpeg.split(',')[1],'base64'))
 console.log(JSON.stringify(result.slice(0,2)))
 assert.ok(result.every(([meshes,bones])=>meshes>=36&&bones===17))
 await page.evaluate(()=>preview(.27,.78))
 await page.screenshot({path:'dojo.jpg',quality:94})
 await page.click('#slow')
 assert.equal(await page.innerText('#slow'),'恢复原速')
 await page.click('#dojoFight')
 assert.equal(await page.isVisible('#hud'),true)
 const light=await page.evaluate(()=>checkReactions(false))
 const heavy=await page.evaluate(()=>checkReactions(true))
 assert.ok([light,heavy].every(h=>h.interrupted&&h.damage>0&&h.flinch>0))
 assert.ok(!light.heavy&&heavy.heavy&&heavy.hipY<light.hipY-.03)
 console.log('Battle reactions',light,heavy)
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
