const {chromium}=require('playwright-core'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
  const p=await b.newPage({viewport:{width:1300,height:704}})
  const src=file=>'data:image/jpeg;base64,'+fs.readFileSync(file).toString('base64')
  const pair=[['skull-front-close.jpg','旧版'],['ink-front-close.jpg','新版']]
  await p.setContent(`<style>body{margin:0;display:flex;background:#100d10;gap:4px;padding:0 2px;color:#e5c9a1}figure{width:646px;height:704px;overflow:hidden;margin:0;position:relative}img{position:absolute;top:0;left:0;width:646px}figcaption{position:absolute;bottom:0;width:100%;padding:15px 0 14px;font:bold 27px KaiTi;text-align:center;letter-spacing:8px;background:linear-gradient(transparent,#100d10 77%)}</style>`+pair.map(([file,title])=>'<figure><img src="'+src(file)+'"><figcaption>'+title+'</figcaption></figure>').join(''))
  await p.screenshot({path:'ink-front-compare.jpg',quality:97})
 }finally{await b.close()}
})()
