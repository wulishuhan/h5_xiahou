// Test the real input handlers against a fixed clock. No test hooks in the build.
const {chromium}=require('playwright-core')
const fs=require('fs'),assert=require('node:assert/strict')
const raid=process.argv.includes('--raid'),giants=process.argv.includes('--giants'),combo=process.argv.includes('--combo'),fps=combo?30:24
const code=require('esbuild').buildSync({stdin:{contents:fs.readFileSync('main.js','utf8')
 .replace("import {soundEngine} from './sound'",()=>fs.readFileSync('sound.js','utf8')
  .replace('new AudioContext()', 'new OfflineAudioContext(1,48000*26,48000);window.offline=audio')
  .replace('audio.resume()','').replace('audio.resume()','')
  .replaceAll('audio.currentTime','(last/1000)').replace('n.start()','n.start(last/1000)'))
 .replaceAll('requestAnimationFrame(frame)','window.ready=true')+`
window.advanceReel=(i)=>{
  if(${raid}){
    if(i===0){
      $('pause').click();$('quit').click();$('retinue').setAttribute('aria-pressed','true')
      launchDuel=5;$('start').click();skipArrival()
    }
    const f=foes[0],s=f?.duel
    if(threat?.hit===f&&threat?.eta<=.15&&s?.move==='storm'&&available())dash()
    if(counter&&counter.left<.29)returnCut()
    if(i>115&&energy>=100&&available())burst()
    if(i>160&&available()&&leapWait===0)art('vault')
    frame(last+1000/24)
    return [mode,wave,kills,s?.move,move?.thunder?'lightning':move?.name||s?.phase]
  }
  if(${giants}){
    if(i===0||i===120){
      $('pause').click();$('quit').click()
      launchDuel=i===0?2:5;$('start').click();skipArrival()
      if(i===0)foes[0].hp=Math.round(foes[0].max*.47)
    }
    frame(last+1000/24)
    const s=foes[0]?.duel
    return [mode,wave,kills,s?.move,s?.phase]
  }
  if(${combo}){
    if(i===0){
      const here=battles[7]
      p.set(here.x-1.2,0,here.z+1);focus.copy(p);wave=7;spawn()
    }
    if(i===21)charge()
    if(link>.33&&link<.44)follow()
    frame(last+1000/30)
    return [mode,wave,kills,move?.name,combo]
  }
  for(let j=0;j<2;j++){
    if(mode!=='play')break
    if(!target&&foes.length&&!move)target=closest()
    if(i===30&&j===0)charge()
    if(link>.25&&link<.365)follow()
    if(wave===2&&i%5===0&&energy>=100&&foes.filter(f=>f.pos.distanceTo(p)<5.15).length>=4)burst()
    if(wave===3&&available()&&stamina>50&&foes.length&&kills===14&&nearestIsClose())dash(closest().pos.clone().sub(p).normalize(),true)
    if(wave===3&&kills>17&&energy>=100&&foes.some(f=>f.pos.distanceTo(p)<4))burst()
    frame(last+1000/48)
  }
  function nearestIsClose(){return closest()&&closest().pos.distanceTo(p)<4}
  return [mode,wave,kills]
}
`,resolveDir:__dirname},bundle:true,write:false,loader:{'.glb':'binary','.jpeg':'dataurl','.jpg':'dataurl','.png':'dataurl','.mp3':'dataurl'}}).outputFiles[0].text
;(async()=>{
  const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const dir=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'siege-reel-'))
    fs.copyFileSync('index.html',dir+'/index.html')
    fs.writeFileSync(dir+'/play.js',code)
    try{await page.goto(require('url').pathToFileURL(dir+'/index.html').href)}
    finally{fs.unlinkSync(dir+'/index.html');fs.unlinkSync(dir+'/play.js');fs.rmdirSync(dir)}
    await page.waitForFunction(()=>window.ready)

    await page.click('#start')

    const cp=require('node:child_process')
    const path=cp.execFileSync('python',['-c','import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'],{encoding:'utf8'}).trim()
    const file=cp.spawn(path,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-pix_fmt','yuv420p','-c:v','libx264','-crf','17','-preset','veryfast','-movflags','+faststart','../.tmp_shots/reel-silent.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
    const finished=new Promise((ok,no)=>file.once('close',n=>n?no(Error('ffmpeg '+n)):ok()))
    for(let i=0;i<(raid?224:giants?278:combo?120:520);i++){
      const [mode,wave,kills,action,chain]=await page.evaluate(i=>advanceReel(i),i)
      const shot=await page.screenshot({type:'jpeg',quality:94})
      if(raid&&i%3===0){
        console.log(i,action,chain,kills)
        fs.writeFileSync('../.tmp_shots/raid-'+i+'.jpg',shot)
      }
      if(giants&&i%4===0||combo&&i%2===0){
        console.log(i,action,chain)
        fs.writeFileSync((giants?'../.tmp_shots/giant-':'../.tmp_shots/strike-')+i+'.jpg',shot)
      }
      if(i%48===0){console.log(i,wave,kills);fs.writeFileSync('../.tmp_shots/reel'+i+'.jpg',shot)}
      if(!file.stdin.write(shot))await new Promise(ok=>file.stdin.once('drain',ok))
      if(mode==='end'||wave===3&&kills>=24)break
    }
    file.stdin.end()
    await finished
    const raw=await page.evaluate(async()=>{
      const f=(await window.offline.startRendering()).getChannelData(0)
      const bytes=new Uint8Array(f.buffer);let s=''
      for(let j=0;j<bytes.length;j+=18000)s+=String.fromCharCode(...bytes.subarray(j,j+18000))
      return btoa(s)
    })
    const audio=Buffer.from(raw,'base64')
    assert.ok(audio.some(v=>v!==0))
    fs.writeFileSync('../.tmp_shots/game-audio.f32',audio)
    cp.execFileSync(path,['-hide_banner','-loglevel','error','-y','-i','../.tmp_shots/reel-silent.mp4','-f','f32le','-ar','48000','-ac','1','-i','../.tmp_shots/game-audio.f32','-shortest','-c:v','copy','-c:a','aac','-b:a','128k','-movflags','+faststart',raid?'raid.mp4':giants?'giants.mp4':combo?'combo.mp4':'snowpass.mp4'],{windowsHide:true})
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})()
