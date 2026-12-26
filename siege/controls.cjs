// Test the real input handlers against a fixed clock. No test hooks in the build.
const {chromium}=require('playwright-core')
const fs=require('fs'),assert=require('node:assert/strict')
const code=require('esbuild').buildSync({stdin:{contents:fs.readFileSync('main.js','utf8')
 .replaceAll('requestAnimationFrame(frame)','window.ready=true')+`
window.probe=()=>{
  function start(){
    if(mode==='play'){$('pause').click();$('quit').click()}
    $('start').click()
    for(let i=0;i<20;i++)tick(1/60)
    for(const f of foes)f.stun=3
  }
  function after(test){
    for(let i=0;i<=20;i++){
      if(test())return Math.round(i*1000/60)
      tick(1/60)
    }
    return null
  }
  start()
  act('cleave',.46);move.ex=true;stage=1;move.t=.38;move.fired=true
  follow()
  const chainMs=after(()=>move?.name==='rise')
  start()
  act('vault',.82);move.distance=0;move.t=.61;move.fired=true
  dash(V(1,0,0))
  const rollMs=after(()=>move?.name==='roll')
  start()
  dash(V(1,0,0));move.t=.31;move.lunged=.9;energy=100;burst()
  const burstMs=after(()=>move?.name==='fire')
  start()
  foes[0].pos.copy(p).add(V(-1.7,0,0));keys.KeyD=true
  const x=p.x
  for(let i=0;i<12;i++)tick(1/60)
  return {chainMs,rollMs,burstMs,retreat:Math.round((p.x-x)*100)/100}
}
window.inspectState=()=>({mode,x:p.x,z:p.z,stage,link,energy,stamina,gear:store.gear,m:move?.name,kills,hp,wave})
window.advanceFrames=n=>{for(let i=0;i<n-1;i++){time+=1/60;tick(1/60);fx.paint(1/60,true,time,p,0,0,null)}frame(last+1000/60);return inspectState()}
window.reset=()=>{
  if(mode==='play'){$('pause').click();$('quit').click()}
  $('start').click();advanceFrames(20)
}
window.dummy=()=>{foes[0].pos.copy(p).add(V(0,0,-1.7));hp=68}
window.fill=()=>{store.earn(1300);energy=100}
window.stopAtRing=()=>{
  for(let i=0;i<180&&!(link>0&&link<.36);i++)tick(1/60)
  return advanceFrames(1)
}
`,resolveDir:__dirname},bundle:true,write:false,loader:{'.glb':'binary','.jpeg':'dataurl','.jpg':'dataurl','.png':'dataurl','.mp3':'dataurl'}}).outputFiles[0].text
;(async()=>{
  const dir=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'siege-controls-'))
  fs.copyFileSync('index.html',dir+'/index.html')
  fs.writeFileSync(dir+'/play.js',code)
  const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(150000)
    await page.goto(require('url').pathToFileURL(dir+'/index.html').href)
    await page.waitForFunction(()=>window.ready)
    const state=()=>page.evaluate(()=>inspectState()),run=n=>page.evaluate(n=>window.advanceFrames(n),n)
    const reset=()=>page.evaluate(()=>reset())
    const screenshot=path=>page.screenshot({path,quality:95})
    const click=(x=640,y=360)=>page.mouse.click(x,y)
    const latency=await page.evaluate(()=>probe())
    console.log(latency)
    for(const ms of [latency.rollMs,latency.chainMs,latency.burstMs])assert.ok(ms!==null&&ms<=160)
    assert.ok(latency.retreat>1.45)
    await reset()
    await page.mouse.move(930,314);await page.mouse.down()
    assert.ok((await run(3)).x>.1)
    await page.mouse.up()
    await reset()
    await page.keyboard.down('ArrowRight');assert.ok((await run(6)).x>.65);await page.keyboard.up('ArrowRight')
    await reset()
    await click(930,314)
    assert.ok((await run(12)).x>1)
    await reset()
    await page.mouse.dblclick(953,382)
    assert.equal((await state()).m,'roll')
    assert.ok((await run(26)).x>3.7)
    await reset()
    await page.evaluate(()=>dummy())
    await page.mouse.move(620,450);await page.mouse.down()
    await page.mouse.move(620,270);await page.mouse.up()
    assert.equal((await state()).m,'drive')
    let result=await run(23)
    assert.ok(result.kills>0&&result.hp>68&&result.stamina<70)
    await reset()
    await page.mouse.down();await run(60);await page.mouse.up()
    assert.equal((await state()).m,'cleave')
    for(const next of ['rise','spin']){
      const r=await page.evaluate(()=>stopAtRing())
      assert.ok(r.link>0&&r.link<=.46)
      await click()
      assert.equal((await state()).m,next)
      await run(15)
    }
    await screenshot('combo.jpg')
    await reset()
    await page.keyboard.down('f');await run(50);await page.keyboard.up('f')
    assert.equal((await state()).stage,1)
    await page.evaluate(()=>fill())
    for(const [i,skill] of ['fire','wolf','storm'].entries()){
      await page.click('#pause')
      await page.click('#quit')
      await page.click('#shopOpen')
      if(i===1){
        await page.click('#tabs button:nth-child(2)')
        await page.click('#items .tile:nth-child(2)')
        await page.click('#buy')
      }
      if(i>0){
        await page.click('#tabs button:nth-child(3)')
        await page.click('#items .tile:nth-child('+(i+1)+')')
        await page.click('#buy')
      }
      await page.click('#shopBack')
      await page.click('#start')
      assert.equal((await state()).hp,i===0?100:126)
      await run(80)
      await page.evaluate(()=>fill())
      await page.keyboard.press('e')
      assert.equal((await state()).m,skill)
      const s=await run(21)
      assert.equal(s.energy,0)
      assert.ok(s.kills>=1)
      await screenshot('../.tmp_shots/'+skill+'.jpg')
    }
    assert.deepEqual(errors,[])
    console.log('Verified move, double tap, directional sweep, heal, charged combo x3, equipment stats and all 3 skills.')
  }finally{
    await browser.close()
    fs.unlinkSync(dir+'/index.html');fs.unlinkSync(dir+'/play.js');fs.rmdirSync(dir)
  }
})()
