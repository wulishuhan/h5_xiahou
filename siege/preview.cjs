// Local preview serves only the two files of the web build. Reread after a rebuild.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const files=new Map([['/','index.html'],['/play.js','play.js']])
const server=http.createServer((req,res)=>{
  const file=files.get(req.url)
  if(!file||req.headers.host!=='127.0.0.1:'+server.address().port){
    res.writeHead(404).end()
    return
  }
  res.setHeader('Content-Type',req.url==='/'?'text/html; charset=utf-8':'text/javascript; charset=utf-8')
  res.setHeader('Cache-Control','no-store')
  fs.createReadStream(path.join(__dirname,file)).on('error',()=>res.writeHead(404).end()).pipe(res)
})
server.listen(63946,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'))
