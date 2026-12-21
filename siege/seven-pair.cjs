const {chromium}=require('playwright-core'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
  const p=await b.newPage({viewport:{width:1300,height:650}})
  const src=file=>'data:image/'+(file.endsWith('png')?'png':'jpeg')+';base64,'+fs.readFileSync(file).toString('base64')
  const pair=[['art/ember-title.png','封面原画'],['seven-cover.jpg','实机模型']]
  await p.setContent(`<style>body{margin:0;display:flex;background:#100d10;gap:4px;padding:0 2px;color:#e5c9a1}figure{width:646px;height:650px;overflow:hidden;margin:0;position:relative}img{position:absolute;top:-56px;left:-235px}figure:nth-child(2):after{content:'';position:absolute;inset:0 0 auto;height:62px;background:linear-gradient(#100d10 48%,transparent)}figure:first-child img{width:2450px;left:-1400px;top:-95px}figcaption{position:absolute;bottom:0;width:100%;padding:45px 0 17px;font:bold 27px KaiTi;text-align:center;letter-spacing:8px;background:linear-gradient(transparent,#100d10 42%)}</style>`+pair.map(([file,title])=>'<figure><img src="'+src(file)+'"><figcaption>'+title+'</figcaption></figure>').join(''))
  await p.screenshot({path:'seven-compare.jpg',quality:97})
 }finally{await b.close()}
})()
