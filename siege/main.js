import {evadeWindow,returnWindow,warning,inStrike,spearHalfWidth,axeOffset,axeRadius,stormExit} from './evasion'
import reaverBytes from './models/reaver.glb'
import {reaver} from './reaver'
import {lords,lordBook,updateLordHud,beginLord,clearLord,lordStep} from './lords'
import {sculptLord} from './lord-model'
import {lordEffects} from './lord-fx'
import {bindMotion} from './motion'
import {practiceRoom} from './drill'
import {soundEngine} from './sound'
import {bladeTrail} from './blade'
import {contacts,rootMotion,easeInOut} from './general'
import {warTale} from './chronicle'
import {regalia} from './regalia'
import {campaign,weather} from './campaign'
import {east,battles,branches,limit,pathTo,routeDisplay} from './route'
import {reliquary,drawChart,guideLights,seals,sealOf} from './exploration'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import bytes from './models/shuolang-q.glb'
import headSheet from './seven-heads.jpg'
import artwork from './shuolang-q-sheet.jpg'
import portrait from './models/shuolang-q-face.jpeg'
import fieldBytes from './models/shuolang-q-rig.glb'
import titleArt from './art/ember-title.png'
import sky from './art/pass.png'
import {prepareArmour,bindPortrait} from './general'
import {arena} from './arena'
import {enemy} from './enemy'
import {surround,closeIn} from './encircle'
import {armory} from './shop'
import {spirits} from './spirits'
import {fieldGuide} from './portraits'
import {circle,effects} from './effects'

const $=id=>document.getElementById(id),canvas=$('game')
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,16/9,.08,110)
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp
const world=new T.Group()
scene.add(world)
const ambience=arena(T,world),ray=new T.Raycaster(),ground=new T.Plane(V(0,1))
const chest=reliquary(world),discovered=new Set(),ambushed=new Set()
const lights=guideLights(world),ranks=seals.map(()=>0)
let offroad=null,waypointGoal=null
const fx=effects(scene,camera,$('fx'))
const bossFx=lordEffects(world)
$('sky').src=sky
$('cover').src=titleArt
// Sparse sparks are composited over the menu without redrawing the 3D scene.
for(let i=0;i<36;i++){
  const spark=document.createElement('i')
  spark.style.cssText='left:'+Math.random()*100+'%;bottom:'+Math.random()*56+'%;animation-duration:'+(4+Math.random()*6)+'s;animation-delay:-'+Math.random()*10+'s'
  $('sparks').append(spark)
}
$('face').style.backgroundImage='url("'+portrait+'")'
let scale,turned,nativeRatio=1,renderRatio=1,slowFrames=0,fastFrames=0
function resize(){
  turned=innerHeight>innerWidth&&matchMedia('(pointer:coarse)').matches
  const w=turned?innerHeight:innerWidth,h=turned?innerWidth:innerHeight
  scale=Math.min(w/1280,h/720)
  $('stage').style.transform='translate(-50%,-50%) rotate('+(turned?90:0)+'deg) scale('+scale+')'
  $('expandOutside').hidden=turned||innerHeight<=innerWidth||!!document.fullscreenElement
  nativeRatio=renderRatio=clamp(scale*devicePixelRatio,.7,1.65)
  slowFrames=fastFrames=0
  renderer.setPixelRatio(renderRatio)
  renderer.setSize(1280,720,false)
}
// Only the WebGL backing buffer changes. Keep HUD, pointer and camera coordinates fixed.
function pace(ms){
  if(ms<=0||ms>180||document.hidden)return
  slowFrames=ms>24?slowFrames+1:Math.max(0,slowFrames-1)
  fastFrames=ms<18?fastFrames+1:0
  if(slowFrames<32&&fastFrames<240)return
  const ratio=clamp(renderRatio+(slowFrames>=32?-.15:.10),Math.min(.85,nativeRatio),nativeRatio)
  slowFrames=fastFrames=0
  if(Math.abs(renderRatio-ratio)<.01)return
  renderRatio=ratio
  renderer.setPixelRatio(ratio)
}
function local(e){
  const x=(e.clientX-innerWidth/2)/scale,y=(e.clientY-innerHeight/2)/scale
  return {x:640+(turned?y:x),y:360+(turned?-x:y)}
}
async function expand(){
  try{
    if(document.fullscreenElement){await document.exitFullscreen();return}
    await document.documentElement.requestFullscreen()
    if(matchMedia('(pointer:coarse)').matches)await screen.orientation?.lock?.('landscape').catch(()=>{})
  }catch{$('expand').title='请使用浏览器全屏功能'}
}
$('expand').onclick=$('expandOutside').onclick=expand
document.onfullscreenchange=()=>{$('expand').title=document.fullscreenElement?'退出全屏':'全屏';resize()}
onresize=resize
resize()

let hero,rig,p,pose,ink,motion,heavyHit=false,mode='intro',time=0,hp,wave,kills,combo,best,energy,next,immune,chain,notice,shake
let keys={},foes=[],pool=[],target,goal,move,press,lastTap,freeze=0,stamina,earned,step,link=0,stage=0
let yaw=0,pitch=0,zoom=1,previous='intro',preview=null,trialTime=0
const forward=V(0,0,-1),dashDir=V(),pointers=new Map(),disk=new T.CircleGeometry(1,32)
const marker=circle(world,.49,0xffcc67)
// Keep uncleared camps visible before their squads enter combat.
const standards=Array.from({length:Math.max(...battles.map(b=>b.posts.length))},()=>{
  const pole=new T.Group()
  const brass=new T.MeshStandardMaterial({color:0xe6ae54,metalness:.48,roughness:.45})
  const shaft=new T.Mesh(new T.CylinderGeometry(.037,.064,3.45,8),brass)
  shaft.position.y=1.72
  const tip=new T.Mesh(new T.OctahedronGeometry(.16),brass)
  tip.scale.y=2;tip.position.y=3.53
  const cloth=new T.PlaneGeometry(1.48,.96,10,2).translate(.74,2.74,0)
  const pos=cloth.attributes.position
  const flag=new T.Mesh(cloth,new T.MeshBasicMaterial({color:0xcb3523,side:T.DoubleSide}))
  const badge=new T.Mesh(new T.OctahedronGeometry(.25),new T.MeshBasicMaterial({color:0xffcf61}))
  badge.scale.set(1,1.36,.24);badge.position.set(.55,2.74,.09)
  const glow=new T.Mesh(new T.RingGeometry(1.08,1.15,40),new T.MeshBasicMaterial({color:0xffb03b,transparent:true,depthWrite:false}))
  glow.rotation.x=-Math.PI/2;glow.position.y=.08
  pole.add(shaft,tip,flag,badge,glow);world.add(pole);pole.visible=false
  return post=>{
    pole.visible=!!post
    if(!post)return
    pole.position.copy(post.pos)
    glow.material.opacity=.68+.26*Math.sin(time*4)
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i)
      pos.setZ(i,.17*x*Math.sin(time*5-x*5))
    }
    badge.position.z=.06+.09*Math.sin(time*5-2.75)
    pos.needsUpdate=true
  }
})
const store=armory((gear,skill)=>{
  preview=skill;trialTime=0;fx.clear();ink.outfit(...gear)
})
const gimbal=new T.Group()
const {start:startSound,tone,sound}=soundEngine()
const trail=bladeTrail(scene),map=routeDisplay($('map'))
const dojo=practiceRoom($,()=>{trail.clear();motion?.reset()})
const focus=V(),kick=V(),corpses=[]
const tale=warTale($)
let counter=null,threat=null,combatZoom=1
let leapWait=0,guardWait=0
let ward=0,gust=0,boon=false
function takeBoon(kind){
  if(!boon||mode!=='play')return
  if(kind==='ward')ward++
  else gust++
  boon=false
  $('boons').hidden=true
  announce(kind==='ward'?'守灯 · 见切回复 '+ward*6+' 气血':'逐风 · 踏空坠冷却 '+(5.5-gust*.7).toFixed(1)+' 秒',1.54)
  tone(617,.4,950,.1,'triangle')
}
$('ward').onclick=()=>takeBoon('ward')
$('gust').onclick=()=>takeBoon('gust')
let checkpoint=0,posts=[]
const souls=spirits($('hud'),fx,tone,hurt)
const guide=fieldGuide($)
const routes=campaign($,index=>{
  checkpoint=index;challenge=launchDuel=-1
  mode='intro';$('start').click()
})
const danger=weather(world,fx,tone,takeHit)
let pending=-1,challenge=-1,launchDuel=-1,arrivalDelay=0
let objective=null,routeActive=false,settle=0,flinch=0,foot=0,zoomKick=0,finish=0
function retire(f){
  if(f.boss)clearLord(f)
  world.remove(f.obj);f.obj.rotation.x=f.obj.rotation.z=0
  f.obj.scale.copy(f.normalScale);f.obj.position.y=0
  f.bar.visible=!f.boss
  pool.push(f)
}
function push(v,dir,distance){
  const x=v.x,z=v.z
  v.addScaledVector(dir,distance);limit(v,x,z)
}
function cameraPunch(dir,strength){
  kick.copy(dir).multiplyScalar(strength)
  zoomKick=strength;shake=strength
}
function clearField(){
  ranks.fill(0)
  offroad=waypointGoal=null;discovered.clear();ambushed.clear();$('atlas').hidden=true
  guide.reset()
  souls.clear()
  bossFx.clear()
  counter=threat=null;combatZoom=1
  tale.reset();leapWait=guardWait=ward=gust=0;boon=false;$('boons').hidden=true
  danger.reset();posts=[]
  pending=-1
  for(const f of [...foes,...corpses])retire(f)
  motion.reset();corpses.length=0;trail.clear();objective=null;routeActive=false;finish=settle=flinch=foot=zoomKick=0;kick.set(0,0,0)
  foes=[];marker.visible=false;fx.clear()
  buffered=move=goal=target=press=lastTap=null;keys={};stage=link=freeze=0
}
$('look').disabled=$('shopOpen').disabled=true
const loader=new GLTFLoader()
let reaverAsset
Promise.all([bytes,fieldBytes,reaverBytes].map(b=>loader.parseAsync(b.buffer,''))).then(([full,lite,axe])=>{
  reaverAsset=axe
  hero=new T.Group();rig=new T.Group()
  hero.add(gimbal);gimbal.position.y=1.03;gimbal.add(rig);rig.position.y=-1.03
  rig.add(full.scene,lite.scene);scene.add(hero);p=hero.position
  ink=prepareArmour(T,renderer,hero)
  const closeUp=bindPortrait(full.scene)
  motion=bindMotion(lite,hero)
  const portraitSilk=regalia(full.scene,false),battleSilk=regalia(lite.scene,true)
  const weapon=full.scene.getObjectByName('regalia')
  $('turnaround').src=artwork
  pose=(speed,action,animated,dt,hit=null)=>{
    weapon.visible=mode!=='inspect'||$('toggleBlade').getAttribute('aria-pressed')==='true'
    full.scene.visible=!animated
    lite.scene.visible=animated
    const name=action?.name,t=action?clamp(action.phase??action.t/action.duration,0,1):0
    rootMotion(gimbal,name,action?.contactFrame?contacts[name]??t:t)
    ink.animate(time,name==='drive'?1.7:speed?1:0,hit?Math.max(0,.53-hit.u*2.3):0)
    if(animated){
      const planted=motion.update(speed,action,dt,hit)
      battleSilk(time,Math.min(1,speed/8))
      if(planted&&mode==='play'){
        const at=planted.getWorldPosition(V())
        at.y=0;fx.dust(at,3,forward.clone().negate())
      }
      const color=action?.ex?0xff9827:name==='wolf'||name==='drive'?0x25eaff:name==='fire'?0xff430a:name==='storm'?0xbf77ff:[0xffc967,0x29cbff,0xff4814][store.gear[0]]
      trail.sample(motion.socket,action,dt,color,name&&name!=='hold'&&name!=='roll'&&!hit,dt===0,mode!=='play')
      if(mode==='play'&&(name==='roll'||name==='drive')){
        foot-=dt
        if(foot<=0){foot=name==='drive'?.037:.136;fx.dust(p,name==='drive'?5:2,forward.clone().negate())}
      }
    }else{closeUp(time,mode==="inspect"&&viewpoint===4,mode==='inspect'&&viewpoint===5);portraitSilk(time,0);trail.clear()}
  }
  const tex=document.createElement('canvas')
  tex.width=tex.height=128
  const ctx=tex.getContext('2d'),shade=ctx.createRadialGradient(64,64,0,64,64,64)
  shade.addColorStop(0,'#000f');shade.addColorStop(.46,'#000c');shade.addColorStop(1,'#0000')
  ctx.fillStyle=shade;ctx.fillRect(0,0,128,128)
  const shadow=circle(hero,.94,0x040517,.88,new T.PlaneGeometry(2,2))
  shadow.position.y=.008;shadow.material.map=new T.CanvasTexture(tex);shadow.scale.y=.58
  hero.userData.shadow=shadow.material.map
  hero.userData.focus=circle(hero,.73,0x6ff8fc,.79)
  ink.outfit(...store.gear)
  $('campaignOpen').disabled=$('lordsOpen').disabled=$('practice').disabled=$('look').disabled=$('shopOpen').disabled=$('start').disabled=false
  function openPreview(){
    if(!$('fieldGuide').hidden&&location.hash!=='#cast')guide.close()
    if(mode==='inspect'&&!['#seven','#front','#cover','#inspect'].includes(location.hash))inspect(false)
    if(mode==='dojo'&&location.hash!=='#dojo')leaveDojo()
    if(mode!=='intro'&&mode!=='end'&&mode!=='inspect')return
    if(location.hash==='#dojo')enterDojo()
    if(['#seven','#front','#cover','#inspect'].includes(location.hash)){
      if(mode!=='inspect')inspect(true)
      viewAt(location.hash==='#cover'?4:location.hash==='#front'?5:0)
      showArt(location.hash==='#seven',true)
    }
    if(!$('campaign').hidden&&location.hash!=='#campaign')routes.close()
    if(!$('lordBook').hidden&&!['#lords','#east','#raid'].includes(location.hash))closeBook()
    if(location.hash==='#campaign')routes.open()
    if(location.hash==='#cast')guide.open()
    if(['#lords','#east','#raid'].includes(location.hash))showBook()
  }
  openPreview()
  window.addEventListener('hashchange',openPreview)
  requestAnimationFrame(frame)
}).catch(err=>{$('menu').classList.add('failed');$('desc').textContent='模型读取失败';console.error(err)})

function menu(title,desc,button,state){
  mode=state;keys={};buffered=press=lastTap=null
  $('practice').hidden=$('look').hidden=$('shopOpen').hidden=state==='pause'
  $('quit').hidden=state!=='pause'&&!(state==='end')
  $('title').textContent=title;$('desc').textContent=desc;$('startLabel').textContent=button
  $('menu').classList.toggle('paused',state==='pause')
  $('menu').classList.toggle('result',state==='end')
  $('menu').hidden=false;$('hud').hidden=true
}
$('quit').onclick=()=>{
  challenge=launchDuel=-1;checkpoint=0
  clearField()
  menu('烬夜关','越断桥，破敌营，直取烬夜关。','出战','intro')
}
function showBook(){
  if(mode!=='intro'&&mode!=='end')return
  $('lordBook').hidden=false
  if(location.hash==='#east'||location.hash==='#raid')$('eastTab').click()
  $('retinue').setAttribute('aria-pressed',String(location.hash==='#raid'))
  $('menu').hidden=true
}
function closeBook(){
  $('lordBook').hidden=true
  $('menu').hidden=false
  if(['#lords','#east','#raid'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search)
}
$('lordsOpen').onclick=showBook
$('retinue').onclick=()=>{const b=$('retinue');b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'))}
lordBook($,id=>{
  closeBook()
  launchDuel=id
  $('start').click()
},closeBook)
function pause(){
  if(!$('atlas').hidden){$('atlas').hidden=true;return}
  if(!$('chronicle').hidden)return tale.close()
  if(!$('campaign').hidden)return routes.close()
  if(!$('lordBook').hidden)closeBook()
  else if(!$('help').hidden)$('help').hidden=true
  else if(mode==='dojo')leaveDojo()
  else if(mode==='shop')$('shopBack').click()
  else if(mode==='inspect'&&!$('folio').hidden)showArt(false)
  else if(mode==='inspect')inspect(false)
  else if(mode==='play')menu('暂歇','第 '+wave+' 阵 · 斩敌 '+kills+' · 铜钱 +'+earned,'继续','pause')
  else if(mode==='pause')$('start').click()
}
$('pause').onclick=pause
function atlas(){
  if(mode!=='play'||challenge>=0||foes[0]?.duel?.phase==='intro'||souls.choosing)return
  $('atlas').hidden=!$('atlas').hidden
  if($('atlas').hidden)return
  keys={};buffered=press=lastTap=null
  if(move?.name==='hold')move=null
  $('found').textContent='已取秘藏　'+discovered.size+' / '+branches.length
  $('sealRow').replaceChildren(...seals.map((item,i)=>{
    const label=document.createElement('span')
    label.style.color=item.color
    label.textContent=item.name+' '+ranks[i]+' · '+['重击 +'+8*ranks[i]+'%','回气 +'+3*ranks[i]+'/秒','回怒 +'+2*ranks[i]+'/敌'][i]
    return label
  }))
  drawChart($('chart'),p,foes,posts,discovered,objective,v=>{
    $('atlas').hidden=true
    waypointGoal=goal=v;target=null;routeActive=true;settle=-3
  },waypointGoal||goal||objective)
}
$('map').onclick=$('fold').onclick=$('atlasKey').onclick=atlas
$('guide').onclick=()=>{$('help').hidden=false}
$('closeHelp').onclick=()=>{$('help').hidden=true}
$('shopOpen').onclick=()=>{
  previous=mode;mode='shop';$('menu').hidden=true;$('shop').hidden=false
  store.open()
}
$('shopBack').onclick=()=>{
  mode=previous;trail.clear();motion.reset();$('shop').hidden=true;$('menu').hidden=false;fx.clear()
  ink.outfit(...store.gear)
}
function showArt(open,heads=false){
  const detail=open&&heads
  $('turnaround').src=detail?headSheet:artwork
  $('turnaround').alt=detail?'朔狼头部七个角度':'朔狼正面、侧面、背面模型'
  $('folio').classList.toggle('heads',detail)
  $('folio').querySelector('figcaption').textContent=detail?'朔狼 · 头部七视图':'朔狼 · 全身三视图'
  $('heads').setAttribute('aria-pressed',String(detail))
  $('heads').textContent=detail?'看模型':'头部七视图'
  $('folio').hidden=!open
  $('art').textContent=open&&!detail?'看模型':'三视图'
  $('art').setAttribute('aria-pressed',String(open&&!detail))
  $('gesture').hidden=$('toggleBlade').hidden=open
}
$('toggleBlade').onclick=()=>{
  const visible=$('toggleBlade').getAttribute('aria-pressed')!=='true'
  $('toggleBlade').setAttribute('aria-pressed',String(visible))
  $('toggleBlade').textContent=visible?'收刀':'持刀'
}
let viewpoint=0
const views=[[.19,.975,.055],[.255,2.32,.023],[.58,1.83,.065],[.29,2.16,.11],[.14,2.30,.105],[0,1.90,0]]
const viewButtons=Array.from($('inspectModes').children)
function viewAt(i){
  viewpoint=i
  ;[yaw,zoom,pitch]=views[i]
  viewButtons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
}
viewButtons.forEach((b,i)=>b.onclick=()=>viewAt(i))
function inspect(show){
  if(!show&&['#seven','#front','#cover','#inspect'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search)
  showArt(false)
  if(show)previous=mode
  mode=show?'inspect':previous
  $('menu').hidden=show;$('inspect').hidden=!show
  pointers.clear()
  viewAt(0)
  canvas.style.cursor=show?'grab':''
}
function enterDojo(){
  previous=mode;mode='dojo'
  $('menu').hidden=true;$('dojo').hidden=false
  pointers.clear();yaw=.83;pitch=.12;zoom=1
  canvas.style.cursor='grab'
  dojo.select(0)
}
function leaveDojo(){
  mode=previous;trail.clear();pointers.clear()
  canvas.style.cursor=''
  $('dojo').hidden=true;$('menu').hidden=false
  if(location.hash==='#dojo')history.replaceState(null,'',location.pathname+location.search)
}
$('practice').onclick=enterDojo
$('dojoBack').onclick=leaveDojo
$('dojoFight').onclick=()=>{leaveDojo();$('start').click()}
$('look').onclick=()=>inspect(true)
$('art').onclick=()=>showArt($('art').getAttribute('aria-pressed')!=='true')
$('heads').onclick=()=>showArt($('heads').getAttribute('aria-pressed')!=='true',true)
$('return').onclick=()=>inspect(false)
$('start').onclick=()=>{
  startSound()
  if(mode!=='pause'){
    clearField()
    challenge=launchDuel>=0?launchDuel:mode==='end'?challenge:-1
    launchDuel=-1
    ink.outfit(...store.gear)
    hp=store.hp;energy=40;stamina=100
    wave=kills=combo=best=immune=chain=shake=step=earned=0
    next=.28;p.set(0,0,1.25);forward.set(0,0,-1);hero.rotation.y=Math.PI
    focus.set(0,.27,-.1);announce('点开舆图 · 探索南北秘境')
    if(challenge<0&&checkpoint>0){
      const b=battles[checkpoint]
      p.set(b.x-2,0,b.z+1);focus.copy(p);focus.y=.27
      wave=checkpoint;spawn()
    }
    if(challenge>=0){
      wave=battles.findIndex(b=>b.boss===challenge)+1
      const here=battles[wave-1]
      p.set(here.x-2.45,0,here.z+1.5)
      focus.copy(p);focus.y=.27
      spawnLord(challenge)
      forward.subVectors(foes[0].pos,p).normalize()
      hero.rotation.y=angle()
    }
  }else if(move?.name==='hold')move=null
  camera.fov=43;camera.clearViewOffset()
  mode='play';$('menu').hidden=true;$('hud').hidden=false
  updateHUD()
}
function bound(v){limit(v)}
function announce(s,d=1.35){$('notice').textContent=s;notice=d}
function spawn(){
  wave++
  const here=battles[wave-1]
  objective=null;routeActive=false;goal=target=null
  checkpoint=wave-1
  if(boon)takeBoon('ward')
  if(wave===1)tale.show(0,4.5)
  danger.reset()
  announce(here.number+' · '+here.title+(wave>4?'　'+here.tip:''))
  tone(110,.55)
  pending=here.boss
  arrivalDelay=0
  posts=here.posts.map(([x,z,count,title])=>({pos:V(x,0,z),count,title}))
  deploy(here,here.first,false)
}
function engagePost(post){
  posts.splice(posts.indexOf(post),1)
  if(objective){objective=null;goal=null;routeActive=false}
  announce(post.title+' · '+post.count+' 名伏兵',1.25)
  deploy(post.pos,post.count,true)
}
function deploy(here,count,second,formation){
  const phase=wave*.43+(second?Math.atan2(here.x-p.x,p.z-here.z):0)
  for(let i=0;i<count;i++){
    const sentry=i===0&&([3,5,7,9].includes(wave)||second&&wave===1&&posts.length===1)
    const axeman=i===2&&([4,6,8,10].includes(wave)||second&&wave===2)
    const f=placeEnemy(formation?.line[i]??(axeman?'reaver':sentry?'sentinel':(wave>1||second)&&i%2?'runner':'grunt'))
    surround(f,p,foes,i,count,phase,(second?5.3:5.85)+(i*7%5)*.52)
    f.wait=.74+(i%4)*.17
    fx.pulse(f.pos,1.2,formation?.color??0x7affdd)
  }
  guide.contact(foes)
}
function placeEnemy(type,id=-1){
    const boss=id>=0, fast=type==='runner',sentry=type==='sentinel'
    let j=pool.findIndex(f=>f.type===type),f
    if(j>=0)f=pool.splice(j,1)[0]
    else{
      const obj=boss?sculptLord(id):type==='reaver'?reaver(reaverAsset):enemy(T,type)
      const footShadow=circle(obj,boss?1.29:.84,0x04081b,.85,new T.PlaneGeometry(2,2))
      footShadow.material.map=hero.userData.shadow
      footShadow.scale.y=.62;footShadow.position.y=.012
      const warn=circle(obj,1,0xff3821,.75,sentry?new T.PlaneGeometry(1,1):undefined)
      const zone=circle(obj,1,0xff2419,.15,sentry?new T.PlaneGeometry(1,1):disk)
      if(sentry){
        warn.position.y=.082
        for(const s of [-1,1]){
          const edge=new T.Mesh(new T.PlaneGeometry(.025,1),warn.material)
          edge.position.set(s*.49,0,.008);zone.add(edge)
          const tip=new T.Mesh(new T.PlaneGeometry(.61,.012),warn.material)
          tip.position.set(s*.225,-.428,.009);tip.rotation.z=s*.28
          zone.add(tip)
        }
      }
      zone.position.y=.045
      const bar=new T.Group()
      bar.position.y=2.32
      const fill=new T.Mesh(new T.PlaneGeometry(1.06,.081),new T.MeshBasicMaterial({color:sentry?0xffbf40:0xff6432}))
      const back=new T.Mesh(new T.PlaneGeometry(1.12,.145),new T.MeshBasicMaterial({color:0x220e14}))
      fill.position.z=.01;bar.add(back,fill);obj.add(bar);bar.visible=!boss
      f={type,obj,warn,zone,bar,fill,pos:obj.position,normalScale:obj.scale.clone(),recoil:V()}
    }
    const max=boss?Math.round(lords[id].hp*(challenge>=0?1.34:wave>=5?1.18:1)):fast?58:wave===1?77:93
    Object.assign(f,{hint:false,boss,escort:false,max,hp:max,speed:boss?lords[id].speed:fast?4.64:2.67,reach:boss?3.6:1.92,wind:0,wait:.4,hit:0,stun:0,air:0})

    if(sentry)Object.assign(f,{reach:4.1,speed:2.3,thrust:0})
    if(type==='reaver'){
      Object.assign(f,{reach:2.34,follow:0,chop:wave===6||wave===10})
      f.fill.material.color.setHex(0xb78bff)
    }
    f.recoil.set(0,0,0)
    f.warn.visible=f.zone.visible=false;world.add(f.obj);foes.push(f)
    return f
}
function reinforce(lord){
  const s=lord.duel
  if(s.solo||s.phase==='intro'||lord.hp<=0||s.ranks>=2)return
  if(s.ranks===1&&lord.hp>lord.max*.60)return
  const count=battles[wave-1].guards
  const flank=s.ranks++===1
  // Rotate the second wave into the gaps left by the first.
  for(let i=0;i<count;i++){
    const type=i===0&&flank&&s.id>=2?'sentinel':i%3===1?'runner':'grunt'
    const f=placeEnemy(type)
    f.escort=true
    f.hp=f.max=type==='sentinel'?79:type==='runner'?42:56
    surround(f,p,foes,i,count,.17+(flank?Math.PI/count:0),6.55+(i%3)*.63)
    f.wait=1.1+.19*i;f.stun=.16+.055*i
    fx.pulse(f.pos,1.05,0xff9c43,.09,.48)
    fx.dust(f.pos,5,forward)
  }
  announce(flank?'援军截后　·　'+count+' 人':'亲卫合围　·　'+count+' 人',1.1)
}
function spawnLord(id){
  waypointGoal=null
  counter=threat=null
  buffered=goal=target=move=lastTap=press=null;link=stage=flinch=0;trail.clear()
  pending=-1
  const f=placeEnemy('lord'+id,id)
  danger.reset()
  const here=battles[wave-1]
  f.pos.set(here.x+2.1,0,here.z-1.8)
  if(p.distanceTo(f.pos)<4.3)f.pos.set(here.x-3.7,0,here.z+1.3)
  bound(f.pos)
  if(p.distanceTo(f.pos)>8.5)f.pos.copy(pathTo(p,f.pos)).sub(p).normalize().multiplyScalar(6.6).add(p)
  limit(f.pos,p.x,p.z)
  if(challenge<0)hp=Math.min(store.hp,hp+10)
  f.obj.rotation.y=Math.atan2(p.x-f.pos.x,p.z-f.pos.z)
  beginLord(f,id,world,challenge>=0&&$('retinue').getAttribute('aria-pressed')!=='true',fx,tone)
  f.duel.ranks=0
  f.duel.place=here.title

  announce('',0)
}
function stick(){
  const x=Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft))
  const z=Number(!!(keys.KeyS||keys.ArrowDown))-Number(!!(keys.KeyW||keys.ArrowUp))
  if(x||z)return V(x,0,z).normalize()
  // Holding the secondary button steers continuously as the camera moves.
  if(press?.steer){
    const dest=hitGround(press)
    if(dest&&dest.distanceToSquared(p)>.16)return dest.sub(p).normalize()
  }
  return V()
}
function aim(){
  const direction=stick()
  if(!direction.lengthSq()&&(target||goal))direction.subVectors(target?.pos||goal,p).normalize()
  return direction.lengthSq()?direction:forward.clone()
}
const basics=['cut','back','spin']
const skills=['fire','wolf','storm']
let buffered=null
const bufferTime=.16
function act(name,duration){
  buffered=counter=null
  move={name,t:0,duration,fired:false,lunged:0}
  if(['cut','back','spin','rise','cleave','fire'].includes(name))sound('cut')
}
function available(){return mode==='play'&&(!move||!move.ex&&basics.includes(move.name))}
// Only the most recent command survives. Recheck resources and cooldown on execution.
function waitForAction(kind){
  if(available())return 0
  if(!move)return Infinity
  const defend=kind==='roll'||kind==='parry'
  if(move.name==='hold')return defend||kind==='drive'?0:Infinity
  let end=move.duration
  if(defend&&!counter){
    if(move.name==='vault')end*=.69
    else if(move.name==='wolf'||move.name==='drive')end*=.78
    else if(move.ex||move.name==='riposte'||skills.includes(move.name))end*=Math.max(.52,(contacts[move.name]||.31)+.08)
  }
  return Math.max(0,end-move.t)
}
function ready(kind,run,cooldown=0){
  if(mode!=='play'||hp<=0||finish||foes[0]?.duel?.phase==='intro')return false
  const delay=Math.max(waitForAction(kind),cooldown)
  if(delay<=0)return true
  if(delay<=bufferTime)buffered={run,left:bufferTime}
  return false
}
function dash(dir=null,drive=false){
  const cost=drive?38:18
  if(stamina<cost){announce('气力不足',.7);return}
  if(!ready(drive?'drive':'roll',()=>dash(dir,drive)))return
  if(!dir){
    dir=aim()
    const s=foes[0]?.duel
    if(!drive&&!stick().lengthSq()&&!goal&&s?.move==='storm'&&(s.casting||s.action)){
      dir=stormExit(s,p,dir,limit)
    }
  }
  const incomingHit=!drive&&immune<=0&&flinch<=0?warning(foes,p):null
  stamina-=cost
  dashDir.copy(dir.lengthSq()?dir:forward).normalize();forward.copy(dashDir)
  act(drive?'drive':'roll',drive?.37:.425)
  if(!drive)souls.cast('roll',p,forward)
  routeActive=false
  move.from=p.clone();move.hits=new Set()
  immune=.49;goal=target=null;link=stage=0
  sound('roll')
  if(incomingHit&&incomingHit.eta<=evadeWindow){
    counter={foe:incomingHit.hit,left:returnWindow,thunder:incomingHit.hit.duel?.move==='storm'}
    stamina=Math.min(100,stamina+9)
    energy=Math.min(100,energy+12)
    immune=.61;press=lastTap=null
    fx.pulse(p,2.22,0x70ddff,.11,.39)
    fx.sparks(p,'#aafaff',14)
    tone(740,.28,1480,.11,'triangle')
    tone(1110,.35,740,.055,'sine',.09)
    announce(counter.thunder?'瞬闪　·　借雷反击':'瞬闪',.36)
  }
}
function counterTarget(){
  if(!counter)return null
  const f=counter.foe
  const enemy=f.hp>0&&foes.includes(f)&&p.distanceTo(f.pos)<8.6?f:closest()
  return enemy&&p.distanceTo(enemy.pos)<8.6?enemy:null
}
function returnCut(){
  const f=counterTarget()
  if(mode!=='play'||!f||finish>0||hp<=0)return false
  const distance=p.distanceTo(f.pos)
  if(distance>.01)forward.subVectors(f.pos,p).normalize()
  press=lastTap=target=goal=null;routeActive=false
  const thunder=counter.thunder
  act('riposte',.50)
  move.thunder=thunder
  move.reverse=true;move.foe=f
  move.distance=clamp(distance-1.24,0,6)
  move.from=p.clone()
  immune=.59;trail.clear()
  fx.slash(p,angle()+Math.PI,1.48,0x64eaff,-.32,.25,.78)
  announce(thunder?'引雷破阵':'回身斩',.68)
  sound('cut')
  return true
}
function art(name){
  if(!foes.length)return
  const leap=name==='vault'
  if(!ready(name,()=>art(name),leap?leapWait:guardWait))return
  const near=target?.hp>0?target:closest()
  if(!near)return
  const dir=stick()
  if(dir.lengthSq())forward.copy(dir)
  else forward.subVectors(near.pos,p).normalize()
  goal=target=press=null;routeActive=false;link=stage=0
  if(leap){
    act('vault',.82);leapWait=5.5-gust*.7
    move.distance=dir.lengthSq()?4.6:clamp(p.distanceTo(near.pos)-.76,0,5.2)
    sound('cast')
  }else{
    act('parry',.57);guardWait=2.4
    fx.pulse(p,1.48,0x86efff,.085,.36)
    tone(622,.24,857,.08,'triangle')
  }
}
function charge(){
  if(!available()||link>0)return
  routeActive=false;goal=target=null;act('hold',.72)
  sound('cast')
}
function follow(){
  if(returnCut())return true
  if(move?.ex&&stage<3&&move.duration-move.t<=bufferTime){
    buffered={run:follow,left:bufferTime}
    return true
  }
  if(link>0&&link<=.46&&stage<3){
    stage++;link=0;act(stage===2?'rise':'spin',.52)
    move.ex=true;immune=.68
    return true
  }
  return false
}
function hurt(f,dmg,hard=false,launch=false){
  if(f.hp<=0)return
  if(hard&&ranks[0])dmg=Math.round(dmg*(1+.08*ranks[0]))
  if(f.boss&&f.duel.exposed)dmg=Math.round(dmg*1.35)
  f.hp-=dmg;f.hit=.19;chain=1.94;combo++;best=Math.max(best,combo)
  const dir=f.pos.clone().sub(p).normalize()
  if(!dir.lengthSq())dir.copy(forward)
  const swing=move?.name,side=swing==='back'||swing==='riposte'?-1:1
  const finisher=swing==='spin'||swing==='cleave'||swing==='riposte'||swing==='vault'
  const torque=side*(swing==='back'?.32:swing==='cut'?.21:swing==='spin'?.48:0)
  f.obj.userData.struck=side
  const outgoing=dir.clone().applyAxisAngle(V(0,1,0),torque)
  const force=f.boss?0:f.hp<=0?12.6:hard?7.95:2.2
  f.recoil.copy(outgoing).multiplyScalar(force)
  if(!f.boss){
    if(hard){
      if((f.type==='sentinel'||f.type==='reaver')&&f.wind>0&&f.hp>0){
        f.wait=1.1;fx.tag(f.pos.clone().add(V(0,.6,0)),'破势','#ffdd85')
      }
      f.stun=.4;f.wind=0;f.thrust=0;f.follow=0
    }
    if(launch){f.air=.62;f.stun=.62}
  }
  const impact=hard||f.hp<=0
  const edgeColor=swing==='wolf'||swing==='riposte'?'#59faff':swing==='storm'?'#d681ff':
    move?.ex?'#ffb145':[swing==='back'?'#ffe3a1':'#ffab40','#50dbff','#ff6025'][store.gear[0]]
  const contact=f.pos.clone().addScaledVector(dir,-Math.min(f.boss?.68:.28,p.distanceTo(f.pos)*.24))
  fx.impact(contact,outgoing,impact,edgeColor,swing,!!move?.scored)
  if(!move?.scored){
    sound(impact?'heavy':swing==='back'?'return':'hit',f.type==='reaver'||f.type==='sentinel')
    cameraPunch(outgoing,finisher?.255:impact?.21:swing==='back'?.129:.094)
    if(move)move.scored=true
  }
  fx.tag(f.pos,String(dmg),hard?'#ffe274':'#fff4dc',hard)
  // One brief hit stop per swing, even when a blade travels through a crowd.
  if(f.boss&&f.hp<=0)freeze=.12
  else if(move&&!move.stopped){
    move.stopped=true
    freeze=Math.max(freeze,finisher?.052:impact?.032:.014)
  }
  if(f.hp<=0){
    energy=Math.min(100,energy+2*ranks[2])
    const loot=challenge>=0?0:f.boss?[46,68,100,116,138,180][f.duel.id]:f.type==='runner'?14:12
    if(loot){earned+=loot;store.earn(loot)}
    kills++;f.fallen=0;f.spinDir=Math.random()>.5?1:-1
    if(f.boss){
      clearLord(f)
      const b=lords[f.duel.id]
      fx.sparks(f.pos,b.color,40)
      fx.pulse(f.pos,4.9,parseInt(b.color.slice(1),16),.11,.58)
      tone(219,.74,47,.29,'triangle')
      cameraPunch(dir,.36)
    }else fx.sparks(f.pos,'#8cfff1',9)
    if(loot&&(f.boss||combo<3))fx.tag(f.pos.clone().add(V(.6,-.8,0)),'+'+loot,'#ffd247')
  }
}
function angle(){return Math.atan2(forward.x,forward.z)}
function strike(action){
  const ex=action.ex,spin=action.name==='spin',rise=action.name==='rise'
  const hard=ex||spin
  const reach=ex?[0,3.75,4.2,5.15][stage]:spin?3.16:2.87
  const [w]=store.gear
  const dmg=ex?[0,62,79,116][stage]+store.attack-26:spin?Math.round(store.attack*1.5)+(w===2?22:0):store.attack
  const tint=ex?0xffa91d:[0xffc05b,0x38ccff,0xff551c][w]
  const tilt=rise?-.71:action.name==='back'?-.26:spin?.09:.31
  if(action.name==='cleave'){
    const impact=p.clone().addScaledVector(forward,1.15)
    fx.fracture(impact,reach*.77)
    fx.pulse(impact,reach*.65,tint,.09,.29)
  }
  if(action.name==='cut'||action.name==='back')
    fx.slice(p,angle(),reach,tint,tilt)
  if(spin){
    souls.cast('spin',p,forward)
    fx.slash(p,angle(),reach,tint,.083,.24,.82)
    if(ex)fx.slash(p,angle()+Math.PI,reach*.93,tint,-.16,.28,1.04)
  }
  if(rise)fx.slash(p,angle(),reach,tint,tilt,.26,1.3)
  if(ex)announce(['','劈山','挑月','横断千军'][stage],.58)
  for(const f of foes){
    const delta=f.pos.clone().sub(p)
    if(delta.length()<reach&&(hard||delta.normalize().dot(forward)>-.41)){
      hurt(f,dmg,hard,rise)
      energy=Math.min(100,energy+(ex?9:w===1?10:7))
    }
  }
}
function burst(){
  if(energy<100||!ready('burst',burst))return
  const skill=store.gear[2]
  routeActive=false;energy=0;immune=.96;link=stage=0;goal=target=null
  announce(store.skill,1);sound('cast')
  guide.unleash(store.skill,skill)
  act(skills[skill],.75)
  if(skill===1){
    const near=closest()
    if(near)forward.subVectors(near.pos,p).normalize()
    move.from=p.clone();move.hits=new Set()
  }
}
function displaySkill(kind,origin,rot,scale=1){
  const color=[0xff801e,0x28ffe7,0xbe53ff][kind]
  if(kind===0){
    for(let i=0;i<3;i++){
      fx.slash(origin,rot+i*2.08,(7-i*.74)*scale,color,i%2?.13:-.12,.43+i*.057,.63+i*.23)
    }
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      fx.sparks(origin.clone().add(V(Math.cos(a)*4.08*scale,0,Math.sin(a)*4.08*scale)),'#ff8026',4)
    }
  }else if(kind===1){
    for(const side of [-1,1])fx.slash(origin,rot+side*.4,3.2*scale,color,side*.3,.54)
    fx.sparks(origin,'#29ffff',27)
  }else{
    fx.pulse(origin,6*scale,color)
    if(mode==='shop'){
      fx.bolt(origin.clone().add(V(-1.04,0,.12)))
      fx.bolt(origin.clone().add(V(1.04,0,.12)))
    }
  }
}
function advance(dt){
  if(!move)return
  const m=move,name=m.name
  m.contactFrame=false
  m.t+=dt
  const u=Math.min(1,m.t/m.duration)
  if(name==='hold'){
    if(u===1){stage=1;act('cleave',.46);move.ex=true;immune=.48}
    return
  }
  if(name==='vault'){
    const shift=easeInOut((u-.09)/.54)
    push(p,forward,m.distance*(shift-m.lunged));m.lunged=shift
    if(u>.2&&u<.56)immune=Math.max(immune,.045)
  }
  const wolf=name==='wolf',drive=name==='drive'
  if(name==='roll'||drive||wolf){
    const dist=wolf?10:drive?6.4:4.15
    const path=wolf?easeInOut((u-.09)*1.65):drive?easeInOut((u-.04)*1.43):easeInOut(u)
    push(p,forward,dist*(path-m.lunged));m.lunged=path
    if(drive||wolf){
      if(u>.1&&u<.9&&(!m.trail||u>m.trail+.13)){
        m.trail=u
        fx.dust(p,6,forward.clone().negate())
        if(wolf)fx.sparks(p,'#56faff',6)
      }
      for(const f of foes){
        if(m.hits.has(f)||f.pos.distanceTo(p)>(wolf?2.45:1.52))continue
        const first=m.hits.size===0
        m.hits.add(f)
        hurt(f,wolf?175:f.boss?66:first?f.max:42,true)
        if(first){
          hp=Math.min(store.hp,hp+(wolf?15:6))
          if(!wolf){announce('突袭 · 回血',.65);energy=Math.min(100,energy+16)}
        }
      }
    }
  }
  if(m.reverse){
    if(!m.fired&&m.foe.hp>0&&p.distanceToSquared(m.foe.pos)>.04)forward.subVectors(m.foe.pos,p).normalize()
    const shift=easeInOut((u-.025)/.32)
    push(p,forward,m.distance*(shift-m.lunged));m.lunged=shift
    if(!m.echo&&u>.13){
      m.echo=true
      fx.dust(p,8,forward.clone().negate())
      fx.pulse(m.from,1.82,0x7bebff,.12,.29)
    }
  }
  const at=contacts[name]||.31
  // Spread sub-frame overshoot over recovery, keeping the contact pose continuous.
  if(!m.fired&&u>=at&&u<1)m.overrun=u-at
  m.phase=m.overrun?u-m.overrun*(1-u)/(1-at-m.overrun):u
  if(basics.includes(name)||m.ex){
    const shift=easeInOut((u-at+.206)/.296)
    if(!m.stride){
      const near=closest()
      m.stride=Math.max(.06,Math.min(m.ex?1.32:.82,near?p.distanceTo(near.pos)-1.33:.42))
    }
    push(p,forward,m.stride*(shift-m.lunged));m.lunged=shift
  }
  if(!m.fired&&u>=at){
    m.contactFrame=m.fired=true
    if(name==='vault'||name==='riposte'){
      const leap=name==='vault',r=leap?3.6:m.reverse?3.85:4.8
      const tint=leap?0xff8e35:0x79faff
      fx.pulse(p,r,tint,.13,.42)
      if(m.reverse){
        fx.slash(p,angle(),r,0x57dcff,-.21,.31,1.08)
        fx.sparks(p,'#7af1ff',20)
        tone(395,.36,62,.17,'triangle')
        if(m.thunder){
          const victims=foes.filter(f=>f.hp>0&&f.escort&&f.pos.distanceToSquared(p)<100)
            .sort((a,b)=>p.distanceToSquared(a.pos)-p.distanceToSquared(b.pos)).slice(0,3)
          for(const f of victims){
            fx.conduit(p,f.pos)
            bossFx.strike('storm',f.pos,forward,1.14,0x69dfff)
            hurt(f,58,true,true)
          }
          if(m.foe.hp>0&&m.foe.boss){
            bossFx.strike('storm',m.foe.pos,forward,1.9,0x69dfff)
            hurt(m.foe,45,true)
          }
        }
      }
      if(leap){fx.fracture(p,r);fx.dust(p,14);cameraPunch(forward,.31);souls.cast('vault',p,forward)}
      if(!m.reverse)for(const s of [-1,1])fx.slash(p,angle()+s*.62,r,tint,s*(leap?.34:.19),.29,.72)
      for(const f of foes)if(f.hp>0&&p.distanceTo(f.pos)<r){
        if(m.reverse){
          const delta=f.pos.clone().sub(p)
          if(delta.lengthSq()>.64&&delta.normalize().dot(forward)<-.13)continue
        }
        hurt(f,Math.round(store.attack*(leap?2.55:m.reverse?4.15:3.65)),true,leap)
        energy=Math.min(100,energy+5)
      }
      sound('heavy')
    }
    if(basics.includes(name)||m.ex)strike(m)
    if(skills.includes(name)){
      const kind=skills.indexOf(name)
      displaySkill(kind,p,angle());if(kind===0)fx.fracture(p,5.45)
      for(const f of foes){
        if(kind===0&&f.pos.distanceTo(p)<7)hurt(f,150,true)
        if(kind===2){
          fx.bolt(f.pos);hurt(f,195,true)
          f.stun=1.12;f.wind=0
        }
      }
    }
  }
  if(u===1){
    if(m.ex&&stage<3)link=.46
    else if(m.ex)stage=0
    move=null
  }
}
function closest(){
  let near=null,d=Infinity
  for(const f of foes)if(f.hp>0&&p.distanceToSquared(f.pos)<d){near=f;d=p.distanceToSquared(f.pos)}
  return near
}
function updateHUD(){
  threat=immune<=0&&flinch<=0&&(available()||move?.name==='hold')&&!finish?warning(foes,p):null
  const flashReady=!!threat&&threat.eta<=evadeWindow&&stamina>=18
  $('dash').classList.toggle('instant',flashReady)
  $('parry').classList.toggle('instant',!!threat&&threat.eta<=.34&&available()&&guardWait<=0)
  $('returnCut').hidden=!counter
  if(counter)$('returnCut').querySelector('b').textContent=counter.thunder?'引雷破阵':'回身斩'
  $('hud').classList.toggle('evading',!!counter)
  if(counter)$('returnCut').style.setProperty('--left',counter.left/returnWindow)
  $('health').style.width=100*hp/store.hp+'%'
  $('stamina').style.width=stamina+'%'
  $('hp').textContent=hp+' / '+store.hp
  const here=battles[Math.max(0,wave-1)],post=posts.find(a=>a.pos===objective)
  $('wave').textContent=offroad?offroad.title+' · '+(discovered.has(offroad)?'已取秘藏':ambushed.has(offroad)&&foes.length?'击退伏兵':'寻宝'):objective&&!post?'前往 '+battles[wave].title:
    here.title+' · '+(wave&&challenge<0&&!foes[0]?.boss?'清剿 '+(here.posts.length+1-posts.length)+' / '+(here.posts.length+1):'第 '+(wave||1)+' 关')
  map(p,foes,objective,wave,posts,discovered)
  $('atlasKey').hidden=challenge>=0
  $('march').hidden=!objective||link>0||move?.name==='hold'||settle>0
  if(objective)$('march').textContent='前往 '+(post||battles[wave]).title+'   '+Math.ceil(p.distanceTo(objective))+' 步  ›'
  $('kills').textContent='斩敌 '+kills+'　铜钱 +'+earned
  $('combo').textContent=combo>1?combo+' 连击':''
  $('energy').textContent=energy>=100?'':energy+'%'
  $('energy').style.background=energy>=100?'none':'conic-gradient(transparent '+energy+'%,#040718bf 0)'
  $('burst').disabled=energy<100
  $('dash').disabled=stamina<18
  for(const [key,wait] of [['vault',leapWait],['parry',guardWait]]){
    const btn=$(key)
    btn.disabled=wait>bufferTime||!foes.length
    btn.querySelector('i').textContent=wait>0?wait.toFixed(1):''
  }
  if(notice<=0)$('notice').textContent=''
  $('timing').textContent=move?.name==='hold'?'蓄力 · 按住不放':link>0?'点按追击！':''
  const boss=foes.find(f=>f.boss)
  updateLordHud($,boss)
  if(challenge>=0)$('kills').textContent=$('retinue').getAttribute('aria-pressed')==='true'?'将魂录　·　围攻':'将魂录　·　单挑'
}
function aftermath(dt){
  for(let i=corpses.length-1;i>=0;i--){
    const f=corpses[i],k=Math.min(1,(f.fallen+=dt)/.73)
    push(f.pos,f.recoil,dt);f.recoil.multiplyScalar(Math.exp(-6*dt))
    f.obj.userData.animate(time,false,0,.19*Math.max(0,1-k*4),0)
    const flight=Math.min(1,k/.68)
    f.pos.y=Math.sin(Math.PI*flight)*(f.air>0?2.36:.83)+flight*.26
    f.obj.rotation.x=-1.42*easeInOut(flight)
    f.obj.rotation.z=f.spinDir*flight*.38
    f.obj.rotation.y+=dt*f.spinDir*2.5
    f.obj.scale.copy(f.normalScale).multiplyScalar(1-easeInOut((k-.68)/.32))
    if(k>.62&&!f.landed){f.landed=true;fx.dust(f.pos,6);fx.sparks(f.pos,'#58ffef',6)}
    if(k===1){retire(f);corpses.splice(i,1)}
  }
}
function takeHit(f,base){
  if(hp<=0)return
  if(move?.name==='parry'&&move.t<=.34){
    if(f.pos.distanceTo(p)>.01)forward.subVectors(f.pos,p).normalize()
    act('riposte',.53);immune=.72;freeze=.089;flinch=0
    if(ward){
      const healed=Math.min(store.hp-hp,ward*6)
      hp+=healed
      if(healed)fx.tag(p,'+'+healed,'#7bffd2',true)
    }
    guardWait=.85;energy=Math.min(100,energy+18)
    fx.sparks(p,'#bbfbff',26);fx.pulse(p,2.75,0x66ffff,.18,.41)
    announce('见切 · 反斩',.86);tone(1180,.46,410,.16,'triangle')
    return
  }
  if(immune>0)return
  const amount=Math.round(base*(store.gear[1]===2?.8:1))
  hp=Math.max(0,hp-amount);immune=.55;sound('heavy')
  heavyHit=!!f.boss||f.type==='runner'||f.type==='sentinel'||f.type==='reaver'
  flinch=heavyHit?.49:.36
  if(move&&(basics.includes(move.name)||move.name==='hold')){move=null;step=0;trail.clear()}
  freeze=Math.max(freeze,heavyHit?.062:.034)
  const knock=p.clone().sub(f.pos).normalize()
  if(!move)forward.copy(knock).negate()
  cameraPunch(knock,.22);fx.impact(p,knock,false,'#ff3b23')
  fx.tag(p,'−'+amount,'#ff704b',true);fx.pulse(p,.9,0xff2222,1)
}
const bossApi={tone,fx,vfx:bossFx,punch:cameraPunch,damage:takeHit}
function skipArrival(){
  const f=foes[0]
  if(mode!=='play'||f?.duel?.phase!=='intro')return false
  f.duel.left=0
  return true
}
function explore(){
  offroad=branches.find(b=>b.rects.some(([l,r,n,s])=>p.x>=l&&p.x<=r&&p.z>=n&&p.z<=s))
  if(!offroad||discovered.has(offroad)||foes.some(f=>f.boss))return
  const [x,z]=offroad.secret,d=Math.hypot(p.x-x,p.z-z)
  const seal=sealOf(offroad)
  if(d<7&&!ambushed.has(offroad)){
    ambushed.add(offroad);settle=-3
    const nearby=foes.filter(f=>f.pos.distanceTo(p)<11).length
    const count=Math.min(6,10-nearby,18-foes.length)
    if(count>0)deploy(p,count,true,seal)
    announce(offroad.title+' · '+seal.guard)
  }
  if(d>6.5||foes.length||hp<=0)return
  discovered.add(offroad)
  ranks[seals.indexOf(seal)]++
  const coins=60+wave*5
  earned+=coins;store.earn(coins)
  hp=Math.min(store.hp,hp+30);energy=Math.min(100,energy+45)
  const at=V(x,1,z)
  fx.sparks(at,seal.color,32);fx.pulse(at,3,seal.color);tone(587,.5,1174,.13,'triangle')
  fx.tag(at,seal.name+'印',seal.color,true)
  announce(seal.name+'印 · '+seal.effect+'　铜钱 +'+coins,2.6)
}
function tick(dt,paintHud=true){
  guide.tick(dt)
  shake=Math.max(0,shake-dt*1.13)
  zoomKick*=Math.exp(-dt*9)
  if(freeze>0){
    const held=Math.min(dt,freeze)
    freeze-=held
    dt-=held*.57
  }
  bossFx.tick(dt)
  if(counter){
    counter.left-=dt
    if(counter.left<=0||!counterTarget())counter=null
  }
  aftermath(dt)
  tale.tick(dt);guardWait=Math.max(0,guardWait-dt);leapWait=Math.max(0,leapWait-dt)
  immune-=dt;chain-=dt;notice-=dt;flinch-=dt
  if(chain<=0){
    combo=0
    if(!move||!basics.includes(move.name))step=0
  }
  if(link>0&&(link-=dt)<=0)stage=0
  if(!wave&&(next-=dt)<=0)spawn()
  souls.tick(dt,foes)
  if(wave&&challenge<0&&!finish&&!souls.choosing)explore()
  if(objective&&!souls.choosing){
    settle-=dt
    if(!routeActive&&settle<=0&&settle>-2){routeActive=true;goal=objective.clone();settle=-3}
    if(!posts.length&&!foes.length&&p.distanceTo(objective)<5.85&&settle<=0)spawn()
  }
  if(posts.length&&foes.length<=4&&!souls.choosing){
    const near=posts.find(a=>p.distanceTo(a.pos)<(objective?6.2:4.2))
    if(near)engagePost(near)
  }
  if(foes[0]?.duel?.phase==='intro'){
    lordStep(foes[0],p,time,dt,bossApi)
    pose(0,null,true,dt)
    if(paintHud)updateHUD()
    return
  }
  if(foes[0]?.boss)reinforce(foes[0])
  const climate=battles[wave-1]?.hazard
  if(climate&&challenge<0&&foes.length)danger.tick(dt,p,climate)
  if(target?.hp<=0)target=null
  if(buffered){
    const cmd=buffered
    buffered=null
    cmd.run()
    if(buffered){
      buffered.left=cmd.left-dt
      if(buffered.left<0)buffered=null
    }
  }
  if(press&&!press.used&&(press.age+=dt)>=.18){
    press.used=true;charge()
  }
  if(!['roll','drive'].includes(move?.name))stamina=Math.min(100,stamina+dt*((store.gear[1]===1?20:14)+3*ranks[1]))
  let dir=stick()
  const manual=dir.lengthSq()>0
  if(dir.lengthSq()){waypointGoal=goal=target=null;routeActive=false;settle=-3}
  // A strike can carry the hero away from an unopened chest after reaching it.
  // Keep map navigation armed through the ambush until the seal is collected.
  if(waypointGoal&&p.distanceTo(waypointGoal)<1){
    const cache=branches.find(({secret:[x,z]})=>x===waypointGoal.x&&z===waypointGoal.z)
    if(!cache||discovered.has(cache)||foes[0]?.boss)waypointGoal=null
  }
  if(waypointGoal&&!foes.length&&!goal&&!souls.choosing&&!move){
    goal=waypointGoal;routeActive=true;settle=-3
  }
  const nearest=target||closest()
  if(goal&&goal.distanceTo(p)<.3){goal=null;routeActive=false}
  marker.visible=!!(goal||target)
  if(marker.visible){marker.position.copy(goal||target.pos);marker.position.y=.07}
  if(goal)dir.subVectors(pathTo(p,goal),p).normalize()
  if(target&&target.pos.distanceTo(p)>2.02)dir.subVectors(pathTo(p,target.pos),p).normalize()
  const pullingAway=nearest&&(manual||goal)&&dir.dot(nearest.pos.clone().sub(p))<-.1
  if(pullingAway&&move&&!move.ex&&basics.includes(move.name)){
    move=null;trail.clear()
  }
  const moving=dir.lengthSq()>0&&available()&&flinch<=.12&&!(press?.pointed&&!press.used&&press.age>.055&&!manual)
  const speed=moving?(routeActive?9.55:7.91)*(move?(move.fired?.81:.61):1):0
  if(moving){
    push(p,dir,dt*speed)
    if(!move)forward.copy(dir)
  }
  if(!pullingAway&&!counter&&!move&&nearest&&p.distanceTo(nearest.pos)<2.6&&link<=0&&flinch<=.12){
    forward.subVectors(nearest.pos,p).normalize()
    const index=step++%3
    act(basics[index],[.329,.318,.5][index])
  }
  advance(dt)
  const turn=angle()-hero.rotation.y
  const arc=Math.atan2(Math.sin(turn),Math.cos(turn))
  const turnRate=move?(basics.includes(move.name)?42:85):23
  hero.rotation.y+=clamp(arc,-dt*turnRate,dt*turnRate)
  const hit=flinch>0&&!move?{heavy:heavyHit,u:1-flinch/(heavyHit?.49:.36)}:null
  pose(speed,move,true,dt,hit)
  let openings=foes[0]?.boss?2:4
  for(const f of foes)if(!f.boss&&f.wind>0)openings--
  for(const f of foes.slice()){
    if(f.hp<=0){
      f.bar.visible=f.warn.visible=f.zone.visible=false
      f.landed=false
      f.obj.userData.animate(time,false,0,.1,0)
      corpses.push(f);foes.splice(foes.indexOf(f),1)
      if(target===f)target=null
      continue
    }
    push(f.pos,f.recoil,dt);f.recoil.multiplyScalar(Math.exp(-9*dt))
    const sentry=f.type==='sentinel',axe=f.type==='reaver'
    f.wait-=dt;f.hit-=dt;f.stun-=dt;f.air-=dt
    if(f.boss){
      lordStep(f,p,time,dt,bossApi)
      // Let a landing carry through, then spring back out of the hero's silhouette.
      // Moving only during recovery keeps the cast origin and hit area aligned.
      const s=f.duel
      if(s.exposed&&[2,3,5].includes(s.id)){
        const away=f.pos.clone().sub(p),gap=away.length()
        const radius=s.id===5?2.28:1.86
        if(gap<radius){
          if(gap<.25)away.copy(s.dir).negate()
          push(f.pos,away.normalize(),(radius-gap)*(1-Math.exp(-14*dt)))
        }
      }
      continue
    }
    const waypoint=pathTo(f.pos,p),direct=waypoint===p||waypoint.distanceToSquared(p)<.0001
    const delta=waypoint.clone().sub(f.pos),dist=f.pos.distanceTo(p),duration=sentry?.97:axe?(f.chop?1.04:.83):.73
    let walking=false
    if(axe&&f.follow>0){
      f.follow=Math.max(0,f.follow-dt)
      if(!f.follow)f.chop=!f.chop
    }else if(sentry&&f.thrust>0){
      f.thrust=Math.max(0,f.thrust-dt)
    }else if(f.stun<=0&&f.wind>0){
      f.wind-=dt
      if(f.wind<=0){
        if(axe){
          f.follow=.48
          const a=f.obj.rotation.y
          if(f.chop){
            const at=f.pos.clone().add(V(Math.sin(a)*axeOffset,0,Math.cos(a)*axeOffset))
            fx.fracture(at,axeRadius);fx.pulse(at,axeRadius,0xff661d,.09,.24)
            sound('heavy')
          }else{
            fx.slice(f.pos,a,f.reach,0xff522a,-.09)
            sound('cut')
          }
        }else if(sentry){
          f.thrust=.38
          const a=f.obj.rotation.y,dir=V(Math.sin(a),0,Math.cos(a))
          fx.dust(f.pos,6,dir.clone().negate())
          fx.sparks(f.pos.clone().addScaledVector(dir,f.reach),'#ffaf47',8)
          sound('cut')
        }else{
          fx.pulse(f.pos,f.reach,0xff4226,.35)
          fx.slash(f.pos,f.obj.rotation.y,f.reach,0xff3314,.19,.22)
        }
        if(inStrike(f,p))takeHit(f,f.escort?6:axe&&f.chop?15:10)
        f.wait=sentry?1.28:axe?.99:.79
      }
    }else if(f.stun<=0){
      if(!direct||dist>f.reach*.73){
        walking=true;push(f.pos,closeIn(f,delta,direct,dist),dt*f.speed)
      }else if(f.wait<=0&&openings>0){f.wind=duration;openings--}
      f.obj.rotation.y=Math.atan2(delta.x,delta.z)
      for(const other of foes)if(other!==f){
        const dx=f.pos.x-other.pos.x,dz=f.pos.z-other.pos.z,d2=dx*dx+dz*dz
        if(d2>0&&d2<(other.boss?1.65**2:1.12**2)){
          const x=f.pos.x,z=f.pos.z,step=dt*2.3/Math.sqrt(d2)
          f.pos.x+=dx*step;f.pos.z+=dz*step;limit(f.pos,x,z)
        }
      }
      bound(f.pos)
    }
    f.warn.visible=f.zone.visible=f.wind>0
    f.zone.scale.set(f.reach/f.obj.scale.x,f.reach/f.obj.scale.z,1)
    f.warn.scale.copy(f.zone.scale).multiplyScalar(clamp(f.wind/duration,.01,1))
    if(sentry){
      const len=f.reach/f.obj.scale.z,width=2*spearHalfWidth/f.obj.scale.x
      f.zone.position.z=len/2
      f.zone.scale.set(width,len,1)
      f.warn.scale.set(width,.093,1)
      f.warn.position.z=len*clamp(1-f.wind/duration,0,1)
    }
    if(f.wind>0){
      if(axe){f.duration=duration;f.obj.userData.telegraph(f)}
      const urgent=f.wind<=evadeWindow
      f.zone.material.opacity=.08+.14*(1-f.wind/duration)
      f.warn.material.color.setHex(urgent?0xffe59b:0xff4725)
      f.warn.material.opacity=urgent?1:.78+.18*Math.sin(time*18)
    }
    f.fill.scale.x=f.hp/f.max;f.fill.position.x=(f.fill.scale.x-1)*.53
    f.bar.quaternion.copy(f.obj.quaternion).invert().multiply(camera.quaternion)
    const thrust=sentry?(f.wind>0?easeInOut(1-f.wind/.105):easeInOut(f.thrust/.38)):0
    f.obj.userData.animate(time,walking,f.wind>0?1-f.wind/duration:0,f.hit,f.air,thrust,f)
  }
  if(wave&&!foes.length&&!objective&&!finish){
    danger.reset()
    if(posts.length){
      hp=hp>0?Math.min(store.hp,hp+18):0
      objective=posts.reduce((a,b)=>p.distanceTo(a.pos)<p.distanceTo(b.pos)?a:b).pos
      settle=offroad||goal?-3:.95
      if(!souls.offer())announce('据点已清　·　橙点可自由选攻',.94)
    }else if(pending>=0){
      // Let the killing stroke, debris and knockback finish before the close-up.
      if(!arrivalDelay)arrivalDelay=Math.min(.74,Math.max(.48,(move?.duration||0)-(move?.t||0)+.08))
      arrivalDelay-=dt
      if(arrivalDelay<=0)spawnLord(pending)
    }
    else if(challenge>=0)finish=1.06
    else if(wave<battles.length){
      if(hp>0){routes.win(wave-1);if(wave>1)tale.show(wave-1,4.7)}
      hp=hp>0?Math.min(store.hp,hp+(wave>=4?54:24)):0
      const dest=battles[wave]
      objective=V(dest.x,0,dest.z);settle=offroad||goal?-3:.88
      if(battles[wave-1].boss>=0&&hp>0){
        boon=true;$('boons').hidden=false;if(settle>0)settle=1.6
        $('wardBonus').textContent='反击回复 '+((ward+1)*6)+' 气血'
        $('gustBonus').textContent='踏空坠冷却 '+(5.5-(gust+1)*.7).toFixed(1)+' 秒'
      }
      announce('破阵 · 气血恢复',1.05)
    }else {if(hp>0){routes.win(wave-1);tale.show(wave-1,4.3)}finish=4.35}
  }
  if(paintHud)updateHUD()
  if(!hp||(finish>0&&(finish-=dt)<=0)){
    if(challenge>=0)menu(hp?'破将':'惜败',lords[challenge].name+' · '+best+' 连击','再战','end')
    else {
      if(hp)checkpoint=0
      menu(hp?'攻破王城':'兵败关前',battles[Math.max(0,wave-1)].title+' · 斩敌 '+kills+' · 铜钱 +'+earned,hp?'再战':'重试','end')
    }
    clearField()
  }
}

function hitGround(q){
  ray.setFromCamera({x:q.x/640-1,y:1-q.y/360},camera)
  const hit=ray.ray.intersectPlane(ground,V())
  if(hit)bound(hit)
  return hit
}
$('march').onclick=()=>{
  if(!objective)return
  waypointGoal=null
  goal=objective.clone();target=null;routeActive=true;settle=-3
}
function point(q){
  waypointGoal=null
  routeActive=false;settle=-3
  goal=hitGround(q);target=null
  if(!goal)return
  // Ignore warning rings and other non-character meshes when locking on.
  let best=1.12
  for(const f of foes){
    const top=f.pos.clone();top.y=f.boss?2:1.15
    const dist=Math.min(goal.distanceTo(f.pos),ray.ray.distanceToPoint(top))
    if(dist<best){best=dist;target=f}
  }
  if(target)goal=null
}
function pinch(){
  const [a,b]=pointers.values()
  return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
  const steer=e.button===2&&e.pointerType==='mouse'&&mode==='play'
  if(e.button!==0&&!steer)return
  if(skipArrival())return
  const q=local(e)
  if(mode==='play'&&!press){
    canvas.setPointerCapture(e.pointerId)
    if(steer){
      goal=target=lastTap=null;routeActive=false;settle=-3
      press={...q,id:e.pointerId,age:0,used:true,steer:true}
      return
    }
    const last=lastTap
    lastTap=null
    if(follow())return
    const repeat=last&&last.kind===e.pointerType&&e.timeStamp-last.at<285&&
      Math.hypot(last.x-q.x,last.y-q.y)<(e.pointerType==='touch'?90:64)
    if(repeat){
      const dest=hitGround(q)
      dash(dest?dest.sub(p).normalize():aim())
      return
    }
    // Dispatch on contact. Recasting on release would move the goal with the camera.
    point(q)
    press={...q,age:0,used:false,pointed:true,id:e.pointerId}
  }else if(mode==='inspect'||mode==='dojo'){
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,q)
    canvas.style.cursor='grabbing'
  }
}
function swipe(q){
  if(!press||press.used)return
  const x=q.x-press.x,z=q.y-press.y
  if(Math.hypot(x,z)>44){
    press.used=true;lastTap=null
    dash(V(x,0,z*1.34).normalize(),true)
  }
}
canvas.onpointermove=e=>{
  if(mode==='play'){
    if(press?.id!==e.pointerId)return
    const q=local(e)
    if(press.steer){press.x=q.x;press.y=q.y}
    else swipe(q)
    return
  }
  const a=pointers.get(e.pointerId)
  if(!a||(mode!=='inspect'&&mode!=='dojo'))return
  const q=local(e)
  const before=pointers.size===2?pinch():0
  pointers.set(e.pointerId,q)
  if(before)zoom=clamp(zoom*pinch()/before,.67,3)
  else{
    yaw+=(q.x-a.x)*5/1280
    pitch=clamp(pitch+(q.y-a.y)*.005,-.31,.65)
  }
}
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
  pointers.delete(e.pointerId)
  if(mode==='inspect'||mode==='dojo')canvas.style.cursor='grab'
  if(mode!=='play'||e.pointerId!==press?.id)return
  if(e.type==='pointerup'){
    const q=local(e)
    swipe(q)
    if(press&&!press.used){
      lastTap={...q,at:e.timeStamp,kind:e.pointerType}
    }
  }else if(press.pointed&&!press.used)goal=target=null
  if(move?.name==='hold'&&!press?.steer&&!keys.KeyF)move=null
  press=null
}
canvas.onwheel=e=>{
  if(mode!=='inspect'&&mode!=='dojo')return
  e.preventDefault()
  zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.67,3)
}
// Fire on contact so a held button never delays an evade. A detail-zero click
// still activates the button from keyboard, assistive tools and .click().
function combatButton(id,run){
  const button=$(id)
  const trigger=()=>{
    if(button.disabled||mode!=='play')return
    lastTap=null
    run()
  }
  button.onpointerdown=e=>{
    if(e.button!==0)return
    e.preventDefault()
    trigger()
  }
  button.onclick=e=>{if(e.detail===0)trigger()}
}
combatButton('vault',()=>art('vault'))
combatButton('parry',()=>art('parry'))
combatButton('dash',()=>dash())
combatButton('burst',burst)
combatButton('returnCut',returnCut)
onkeydown=e=>{
  if(guide.key(e))return
  if(mode==='play'&&(e.code==='Space'||e.code.startsWith('Arrow')))e.preventDefault()
  if(e.repeat)return
  if(e.code==='Escape'){pause();return}
  if(mode!=='play')return
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(e.code==='KeyM')return atlas()
  if(!$('atlas').hidden)return
  if(skipArrival()&&!['KeyW','KeyA','KeyS','KeyD'].includes(e.code)&&!e.code.startsWith('Arrow'))return
  if(souls.choosing&&/^Digit[123]$/.test(e.code))return souls.choose(Number(e.code.at(-1))-1)
  if(boon&&(e.code==='Digit1'||e.code==='Digit2'))return takeBoon(e.code==='Digit1'?'ward':'gust')
  keys[e.code]=true
  lastTap=null
  if(e.code==='Space')dash()
  if(e.code==='KeyE')burst()
  if(e.code==='KeyR')art('parry')
  if(e.code==='KeyG')art('vault')
  if(e.code==='KeyQ')dash(aim(),true)
  if(e.code==='KeyF'&&!follow())charge()
}
onkeyup=e=>{
  keys[e.code]=false
  if(e.code==='KeyF'&&move?.name==='hold')move=null
}
onblur=()=>{if(mode==='play')pause()}
function display(dt){
  const view=mode==='inspect',shop=mode==='shop',trial=shop&&preview!==null
  p.set(0,0,0)
  if(mode==='dojo'){
    hero.rotation.y=yaw
    const steps=Math.ceil(dt*60-.00001)||1
    for(let i=0;i<steps;i++){
      const sample=dojo.sample(dt/steps)
      pose(sample.speed,sample.action,true,sample.dt,sample.hit)
    }
    const center=1.29+.64*(1-1/Math.max(1,zoom)),dist=6.54/zoom
    camera.position.set(0,center+dist*Math.sin(pitch),dist*Math.cos(pitch))
    camera.lookAt(0,center,0);camera.fov=33
    camera.setViewOffset(1280,720,0,16,1280,720)
    return
  }
  hero.rotation.y=view?yaw:shop?(trial?.33:-.04):.21+.079*Math.sin(time*.56)
  let action=null
  if(trial){
    const old=trialTime
    trialTime=(trialTime+dt)%2.45
    if(trialTime<.92)action={name:skills[preview],duration:.92,t:trialTime}
    if(old<.31&&trialTime>=.31){
      displaySkill(preview,p,hero.rotation.y,.29)
    }
    if(preview===1&&action){
      const chase=Math.sin(trialTime/.92*Math.PI)
      p.x=.34*chase;p.z=.52*chase
    }
  }
  pose(0,action,trial,dt)
  const dist=view?5.17/zoom:trial?7.44:shop?5.45:5.26
  const center=view?1.208+([.74,1.05,.495,-.245,1.22,1.47][viewpoint])*(1-1/Math.max(1,zoom)):1.2
  const theta=view?pitch:trial?.23:.056
  camera.position.set(0,center+dist*Math.sin(theta),dist*Math.cos(theta))
  camera.lookAt(0,center,0);camera.fov=33
  camera.setViewOffset(1280,720,view?0:shop?316:-266,trial?-48:shop?-2:0,1280,720)
}
let last=0
function frame(ms){
  if(!$('atlas').hidden){last=ms;requestAnimationFrame(frame);return}
  if(mode==='play')pace(ms-last)
  else if(renderRatio!==nativeRatio){renderRatio=nativeRatio;renderer.setPixelRatio(nativeRatio)}
  const dt=Math.min(.05,(ms-last)/1000);last=ms
  if(mode!=='intro'&&mode!=='pause'&&$('folio').hidden){
    const simDt=mode==='play'&&counter?dt*.58:dt
    if(mode==='play'){
      // Keep the through-cut and its ribbon in sync on slower displays.
      const steps=Math.ceil(dt*60-.00001)||1
      for(let i=0;i<steps&&mode==='play';i++){
        time+=simDt/steps
        tick(simDt/steps,i===steps-1)
      }
    }else time+=simDt
    const playing=mode==='play'
    const actor=playing&&foes[0]?.duel?.phase==='intro'?foes[0]:null
    hero.visible=!actor
    world.visible=hero.userData.focus.visible=playing
    scene.background=playing?world.background:null
    scene.fog=playing?world.fog:null
    const filter=playing?'none':'saturate(.21) sepia(.26) brightness('+(mode==='inspect'?.32:mode==='shop'?.46:.41)+') blur(2px)'
    if($('sky').style.filter!==filter)$('sky').style.filter=filter
    if(playing){
      ambience(time,p,foes)
      standards.forEach((paint,i)=>paint(posts[i]))
      chest(p,time,discovered)
      lights(p,routeActive&&goal,time)
      const lead=routeActive&&goal?pathTo(p,goal).clone().sub(p).clampLength(0,1.86):V()
      const look=V(clamp(p.x+lead.x,-14,east-4),.27,p.z-1.14+lead.z)
      const duel=foes.find(f=>f.boss)
      const giant=duel&&[2,3,5].includes(duel.duel.id)
      const high=duel?.duel.id===2||duel?.duel.id===5
      const diving=duel?.duel.move==='skyfall'&&(duel.duel.casting||duel.duel.action)
      if(giant)look.y+=high?1.47:.58
      focus.lerp(look,1-Math.exp(-dt*(p.distanceTo(focus)>4.1?14:9)))
      const crowd=duel?Math.min(.20,(foes.length-1)*.045):0
      const framing=duel?clamp(1.14+.032*(duel.pos.distanceTo(p)-3),1.14,1.38)+(diving?.26:high?.12:giant?.06:0)+crowd:routeActive?1.56:1.4+Math.min(foes.length,10)*.015
      combatZoom+=((counter?framing*.91:framing)-combatZoom)*(1-Math.exp(-dt*6))
      const z=combatZoom-zoomKick*.29
      if(duel){
        const offset=duel.pos.clone().sub(p).multiplyScalar(giant?.55:.34).clampLength(0,3.3)
        focus.lerp(look.add(offset),1-Math.exp(-dt*14))
      }
      const recoil=Math.max(0,shake)
      // Use elapsed time from contact so every hit kicks forward before settling.
      const age=Math.max(0,(kick.length()-recoil)/1.13)
      const bump=kick.clone().multiplyScalar(zoomKick*2.9+recoil*2.45*Math.cos(age*44))
      bump.y=recoil*.36*Math.sin(age*54)
      camera.position.copy(focus).add(V(0,10.52*z,9.92*z)).add(bump)
      look.lerp(focus,.85).addScaledVector(bump,.66)
      if(actor){
        const t=actor.duel.progress,k=easeInOut((t-.7)/.3)
        const center=actor.pos.clone().add(V(-1.19,actor.duel.id===3?1.75:actor.duel.id===2?3.25:actor.duel.id===5?2.78:2.02,0))
        const eye=center.clone().add(V(1.36-t*2,(actor.duel.id===3?3.35:1.41)-1.61*t,(actor.duel.id===3?8.35:actor.duel.id>=3?7.4:6.34)-t*1.61))
        if(giant)eye.z+=high?2.65:1.85
        if(actor.duel.id===5){
          center.y+=1.03;eye.y+=1.12;eye.z+=2.8
        }
        camera.position.lerp(eye,1-k);look.lerp(center,1-k)
        hero.visible=k>.45
      }
      camera.lookAt(look)
    }else display(dt)
    camera.updateMatrixWorld()
    if(playing&&foes[0]?.boss){
      const cutout=foes[0].obj.userData.clearView
      if(actor)cutout.set(0,0,1)
      else cutout.copy(p).add(V(0,1.08,0)).applyMatrix4(camera.matrixWorldInverse)
    }
    fx.paint(playing&&freeze>0?simDt*.47:simDt,playing,time,p,move?.name==='hold'?move.t/move.duration:0,link>0?link:0,target?.pos)
    if(playing){
      fx.indicators(foes)
      if(!actor&&(counter||threat))fx.alert(p,counter?counterTarget()?.pos:threat.hit.pos,counter?counter.left/returnWindow:threat.eta/.56,!!counter,!!threat&&threat.eta<=evadeWindow&&stamina>=18)
    }
    renderer.render(scene,camera)
  }
  requestAnimationFrame(frame)
}
