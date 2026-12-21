const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('fs')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await b.newPage({viewport:{width:1440,height:810}})
 page.setDefaultTimeout(90000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(require('url').pathToFileURL(__dirname+'/烬夜关.html').href+'#inspect')
 await page.waitForSelector('#inspect')
 await page.waitForTimeout(600)
 await page.screenshot({path:'blacksteel.jpg',quality:96})
 await page.click('#toggleBlade')
 assert.equal(await page.innerText('#toggleBlade'),'持刀')
 await page.mouse.move(710,450)
 await page.mouse.wheel(0,-435)
 await page.waitForTimeout(400)
 await page.screenshot({path:'blacksteel-detail.jpg',quality:97})
 await page.click('#toggleBlade')
 await page.click('#return')
 await page.waitForSelector('#menu')
 assert.equal(new URL(page.url()).hash,'')
 assert.deepEqual(errors,[])
 const images=['../.tmp_shots/wolf-before/shuolang-q-sheet.jpg','shuolang-q-sheet.jpg'].map(f=>'data:image/jpeg;base64,'+fs.readFileSync(f,'base64'))
 const pair=await page.evaluate(async sources=>{
  const c=document.createElement('canvas');c.width=1440;c.height=895
  const ctx=c.getContext('2d')
  ctx.fillStyle='#151112';ctx.fillRect(0,0,c.width,c.height)
  for(const [i,src] of sources.entries()){
    const img=new Image();img.src=src;await img.decode()
    ctx.drawImage(img,0,0,720,820,i*720,0,720,820)
    ctx.fillStyle='#edd6b4';ctx.textAlign='center';ctx.font='bold 30px KaiTi'
    ctx.fillText(i?'新版 · 朔狼':'旧版 · 朔狼',i*720+360,867)
  }
  return c.toDataURL('image/jpeg',.96)
 },images)
 fs.writeFileSync('blacksteel-pair.jpg',Buffer.from(pair.split(',')[1],'base64'))
 console.log('Turntable hash, blade visibility, zoom, return and rendering OK')
 }finally{await b.close()}
})()
