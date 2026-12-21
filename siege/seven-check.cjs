const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({headless:true,channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[]
 p.setDefaultTimeout(150000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto("http://127.0.0.1:63946/#seven",{waitUntil:'domcontentloaded',timeout:150000})
 await p.waitForSelector('#folio.heads img')
 await p.evaluate(()=>document.querySelector('#turnaround').decode())
 assert.equal(await p.locator('#turnaround').evaluate(i=>i.naturalWidth),2000)
 for(const [hash,n] of [['front',6],['cover',5]]){
 await p.evaluate(h=>location.hash=h,hash)
 await p.waitForSelector('#inspectModes button:nth-child('+n+')[aria-pressed=true]')
 }
 assert.deepEqual(errors,[])
 console.log('seven / front / cover passed')
}finally{await b.close()}
})()
