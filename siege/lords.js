import * as T from 'three'
import {portraits,eastArt} from './lord-model'
import {limit,pathTo} from './route'

export const lords=[
  {name:'寒戟 · 霜獠',place:'断魂桥',hp:310,color:'#6cdfff',art:'冰魄突阵',tip:'侧闪突阵，绕背避横扫。冰棘从脚下向两侧绽开，沿桥冲出冰墙。',moves:['rush','rime','glacier','frost'],rage:['rush','glacier','rime','frost'],speed:3.65},
  {name:'焰狐 · 赤翎',place:'赤旗营',hp:435,color:'#ff7543',art:'三烬连星',tip:'火印依次引爆，贴身躲过外圈。',moves:['fire','nova'],rage:['fire','nova','fire'],speed:3.1},
  {name:'玄甲鬼王',place:'烬夜关',hp:820,color:'#d78bff',art:'双刃断岳',tip:'快刀后别急着滚。重刀锁定变金再侧闪，狂暴时多一刀。',moves:['slash','cross','soul','crush'],rage:['slash','soul','slash','cross','crush'],speed:3.55},
  {name:'沉舟 · 铁螯',place:'沉舟渡',hp:465,color:'#58efff',art:'断潮双钳',tip:'绕到钳后，起跳时离开落点。',moves:['pincer','breach'],rage:['breach','pincer','pincer'],speed:3.75},
  {name:'日轮 · 烬禅',place:'焚灯寺',hp:565,color:'#ffba40',art:'金羽千刃',tip:'穿过羽隙，日轮落地后切回内圈。',moves:['feathers','sunfall'],rage:['sunfall','feathers','sunfall'],speed:3.36},
  {name:'碧霄 · 应渊',place:'无明殿',hp:790,color:'#40ffaf',art:'天坠惊雷',tip:'绕开落雷，龙腾空时冲出落点。落地后回身追击。',moves:['storm','skyfall','breath','tail','coil'],rage:['skyfall','storm','tail','coil','breath'],speed:3.68}
]
const attacks={
  storm:['九霄引雷','沿空隙走位',.94,1.25,16,10],
  skyfall:['坠天撼岳','冲出落点',.86,.98,24,9.4],
  slash:['掠影 · 快刀','绕到背后',.54,.22,9,4.05],
  reverse:['回锋 · 二刀','反手追斩',.46,.22,9,4.05],
  mountain:['断岳 · 重刀','等金光再侧闪',1.48,.46,26,6.8],
  rush:['冰魄突阵','向两侧闪避',1.16,.34,17,8.3],
  rime:['霜镰横扫','绕至背后',.59,.42,12,3.9],
  glacier:['冰棘封桥','穿过冰墙',.94,1.06,16,9.6],
  frost:['碎冰震','退出冰圈',1.07,.28,16,3.7],
  fire:['三烬连星','离开脚下的火印',1.14,.67,14,7.2],
  nova:['赤焰回廊','贴近焰狐',1.17,.34,17,5.2],
  cross:['幽冥十字斩','斜向闪避',1.13,.38,21,6.8],
  crush:['裂地斩','退出紫圈',1.09,.37,24,3.45],
  soul:['摄魂环','贴近鬼王',1.14,.4,21,5.9],
  pincer:['断潮双钳','绕到背后',1.09,.53,16,4.4],
  breach:['覆舟坠','离开落点',.86,.78,18,7],
  feathers:['金羽千刃','走入羽隙',1.21,.88,16,8.4],
  sunfall:['落日梵钟','先退后进',1.33,1.24,19,3.5],
  breath:['苍龙吐息','横移避开',1.07,1.08,20,8.2],
  tail:['回风摆尾','贴近龙身',1.29,1.28,18,4.7],
  coil:['青玉盘牢','冲出外圈',1.46,1.08,22,4.95]
}
export const actionDuration=name=>attacks[name][3]
const v=(x=0,z=0)=>new T.Vector3(x,0,z)
const clamp=T.MathUtils.clamp
export function lordBook($,fight,close){
  $('lordCards').innerHTML=lords.map((b,i)=>`<button class="lordCard" style="--hue:${b.color};--crop:${(i%3)*50}%">
    <span class="lordArt"></span><span class="insignia">${['壹','贰','叁','肆','伍','陆'][i]}</span>
    <div class="lordInfo"><small>${b.place}</small><h3>${b.name}</h3><strong>${b.art}</strong>
    <p>${b.tip}</p><b>挑 战　›</b></div></button>`).join('')
  document.styleSheets[0].insertRule('.lordArt,#bossbar i{background-image:url("'+portraits+'")}',0)
  document.styleSheets[0].insertRule('#lordCards .lordCard:nth-child(n+4) .lordArt,#bossbar.east i{background-image:url("'+eastArt+'")}',0)
  function page(east){
    $('eastTab').setAttribute('aria-pressed',east)
    $('westTab').setAttribute('aria-pressed',!east)
    Array.from($('lordCards').children).forEach((card,i)=>card.hidden=(i>=3)!==east)
  }
  $('eastTab').onclick=()=>page(true)
  $('westTab').onclick=()=>page(false)
  page(false)
  Array.from($('lordCards').children).forEach((card,id)=>card.onclick=()=>fight(id))
  $('closeLords').onclick=close
}
export function updateLordHud($,boss){
  $('hud').classList.toggle('arrival',boss?.duel.phase==='intro')
  $('bossbar').hidden=!boss
  $('wave').hidden=!!boss
  if(!boss)return
  const s=boss.duel,b=lords[s.id],bar=$('bossbar')
  $('arrivalSub').textContent=(s.place||b.place)+'　·　'+b.art
  if(bar.dataset.theme!==String(s.id)){
    bar.dataset.theme=s.id
    bar.style.setProperty('--hue',b.color)
    bar.classList.toggle('east',s.id>=3)
    bar.style.setProperty('--crop',(s.id%3)*50+'%')
    $('bossName').textContent=b.name
    $('arrivalTitle').textContent=b.name

    $('arrival').style.setProperty('--hue',b.color)
  }
  $('bosslife').style.width=clamp(100*boss.hp/boss.max,0,100)+'%'
  $('bossPhase').textContent=s.enraged?'贰 · 狂暴':'壹 · 镇守'
  $('bossCall').textContent=s.casting||s.action?attacks[s.move][0]+'　·　'+attacks[s.move][1]:
      s.exposed?'破绽　·　追击伤害 +35%':s.phase==='rage'?'半血变招　·　蓄势加快':s.phase==='intro'?b.place+'　·　守将现身':''
  $('bossCall').classList.toggle('chance',s.exposed)
  if(s.move==='mountain'&&s.casting&&s.locked)$('bossCall').textContent='断岳 · 已锁定　　侧闪！'
  if(s.action){
    if(s.move==='slash'&&s.enraged)$('bossCall').textContent='回锋将至　·　还有一刀'
    else if(s.move==='slash'||s.move==='reverse')$('bossCall').textContent='断岳将至　·　留力侧闪'
    else if(s.move==='mountain'||s.move==='skyfall'&&s.areas[0].spent)$('bossCall').textContent='收招　·　准备反击'
  }
  bar.classList.toggle('locked',s.casting&&s.locked)
  if(s.exposed&&s.move==='mountain')$('bossCall').textContent='收刀破绽　·　追击伤害 +35%'
  $('castFill').style.width=(s.casting?s.progress:s.exposed?1-s.progress:0)*100+'%'
}
const plane=new T.PlaneGeometry(2,2)
function sigil(){
  const uniforms={tint:{value:new T.Color()},inner:{value:0},progress:{value:0},lane:{value:0},impact:{value:0},sector:{value:0}}
  const m=new T.Mesh(plane,new T.ShaderMaterial({
    uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    uniform vec3 tint;uniform float inner,progress,lane,impact,sector;
    varying vec2 q;
    void main(){
      float d=lane>.5?max(abs(q.x),abs(q.y)):length(q);
      if(d>1.||d<inner)discard;
      if(sector>0.&&-q.y<sector*d)discard;
      float r=(d-inner)/(1.-inner);
      float edge=1.-smoothstep(.012,.042,min(1.-d,inner>0.?d-inner:1.));
      if(sector>0.)edge=max(edge,1.-smoothstep(.008,.026,-q.y-sector*d));
      float sweep=lane>.5?1.-abs(q.x):1.-r;
      float band=1.-smoothstep(.019,.049,abs(sweep-progress));
      float pattern=lane>.5?abs(fract(q.y*4.-abs(q.x)*.48)-.5):abs(fract(atan(q.y,q.x)*3.8197)-.5);
      float rune=(1.-smoothstep(.026,.051,pattern))*step(.79,r);
      float k=max(max(edge,band),rune);
      vec3 col=mix(tint*.37,tint*1.38,k)+vec3(.54,.44,.37)*(edge+.5*impact);
      gl_FragColor=vec4(col,clamp(.25+.18*progress+.69*k+.28*impact,0.,1.));
      #include <colorspace_fragment>
    }`
  }))
  m.rotation.x=-Math.PI/2;m.renderOrder=2;m.visible=false
  return m
}
// Hazard stamps are world anchored. The same radius and heading drive collision.
export function contains(a,p,upto=1,from=0){
  const x=p.x-a.x,z=p.z-a.z
  if(a.line){
    const along=x*a.dx+z*a.dz
    return Math.abs(x*a.dz-z*a.dx)<=a.r&&along>=a.length*from&&along<=a.length*upto
  }
  const r=Math.hypot(x,z)
  if(a.sector&&x*a.dx+z*a.dz<a.sector*r)return false
  return r>=a.inner&&r<=a.r
}
function disk(p,r,inner=0,delay=0){return {x:p.x,z:p.z,r,inner,delay}}
function lane(p,d,r,length){return {x:p.x,z:p.z,dx:d.x,dz:d.z,r,length,line:true,delay:0}}
const featherBlade=new T.OctahedronGeometry(1).scale(.136,.067,.68)
const featherGold=new T.MeshBasicMaterial({color:0xffb21f})
const featherShaft=new T.MeshBasicMaterial({color:0xffffdc})
function gildedFeather(){
  const plume=new T.Mesh(featherBlade,featherGold)
  const shaft=new T.Mesh(featherBlade,featherShaft)
  shaft.scale.set(.28,1.24,1.22);plume.add(shaft)
  return plume
}
export function beginLord(f,id,world,solo,fx,tone){
  const b=lords[id]
  if(id===4){
    f.plumes??=Array.from({length:5},gildedFeather)
    for(const m of f.plumes){m.visible=false;world.add(m)}
  }
  if(!f.stamps)f.stamps=Array.from({length:id===5?9:id===0?7:5},sigil)
  for(const m of f.stamps){m.visible=false;world.add(m)}
  f.duel={id,solo,phase:'intro',left:1.96,duration:1.96,index:0,progress:0,enraged:false,areas:[]}
  fx.pulse(f.pos,3,Number('0x'+b.color.slice(1)),.1,.7)
  fx.sparks(f.pos,b.color,25)
  tone(88+id*26,.96,29,.36,'triangle')
  tone(420+id*90,.81,170,.085,'sine',.2)
}
export function clearLord(f){
  if(f.plumes)for(const m of f.plumes)m.removeFromParent()
  if(!f.stamps)return
  for(const m of f.stamps){m.visible=false;m.removeFromParent()}
}
function enter(s,phase,duration){
  s.phase=phase;s.left=s.duration=duration;s.progress=0
  s.casting=phase==='cast';s.action=phase==='action';s.exposed=phase==='recover'
}
export function lordStep(f,p,time,dt,api){
  const s=f.duel,b=lords[s.id],ink=parseInt(b.color.slice(1),16)
  const {tone,fx,damage,punch}=api
  const dist=p.distanceTo(f.pos),dir=pathTo(f.pos,p).clone().sub(f.pos).normalize()
  if(dir.lengthSq()<.001)dir.set(0,0,1)
  const face=()=>{f.obj.rotation.y=Math.atan2(dir.x,dir.z)}
  let walking=false
  if(f.plumes)for(const m of f.plumes)m.visible=false
  for(const m of f.stamps)m.visible=false
  if(f.stun>0){
    s.next=null
    enter(s,'dazed',.05)
    f.obj.userData.animate(time,false,0,f.hit,0,s)
    return
  }
  if(!s.enraged&&f.hp<=.5*f.max&&!s.action){
    s.enraged=true;s.index=0;s.next=null
    api.vfx.strike('rage',f.pos,dir,4.8,ink)
    enter(s,'rage',.69)
    fx.sparks(f.pos,b.color,26);fx.pulse(f.pos,4.8,ink,.18,.63)
    tone(91,.65,315,.24,'triangle')
    punch(dir,.13)
  }
  s.left-=dt
  s.progress=clamp(1-s.left/s.duration,0,1)
  if(s.phase==='intro'||s.phase==='rage'||s.phase==='dazed'||s.exposed){
    if(s.phase==='intro')f.obj.rotation.y=.23*(1-s.progress)-.13
    else if(!s.exposed)face()
    if(s.left<=0){face();enter(s,'pursue',.18)}
  }
  if(s.phase==='pursue'){
    face()
    const list=s.enraged?b.rage:b.moves
    const linked=!!s.next
    s.move=s.next||list[s.index%list.length]
    const [, ,wind,,,range]=attacks[s.move]
    if(!linked&&(dist>range||Math.abs(dir.dot(p.clone().sub(f.pos).normalize()))<.92&&dist>3)){
      walking=true
      const x=f.pos.x;f.pos.addScaledVector(dir,dt*b.speed*(s.enraged?1.29:1));limit(f.pos,x)
    }else if(s.left<=0){
      if(!linked)s.index++
      s.next=null;s.locked=false
      enter(s,'cast',wind*(s.enraged&&s.move!=='mountain'?.81:1))
      s.origin=f.pos.clone()
      s.dir=dir.clone();s.scored=false;s.past=0
      const q=s.origin
      const side=v(dir.z,-dir.x)
      if(s.move==='rime'){
        s.areas=[{...disk(q,s.enraged?4.92:4.42,0,.075),sector:s.enraged?.055:.29,dx:dir.x,dz:dir.z}]
      }else if(s.move==='glacier'){
        // Anchor the fracture on cast, so crossing its path beats following it.
        s.areas=[disk(p,1.46,0,.09)]
        for(const j of [1,2])for(const h of [-1,1]){
          s.areas.push(disk(p.clone().addScaledVector(side,j*h*2.25),1.32,0,.09+.205*j))
        }
        if(s.enraged)for(const h of [-1,1]){
          s.areas.push(disk(p.clone().addScaledVector(dir,h*2.64),1.36,0,.77))
        }
      }else if(s.move==='storm'){
        const count=s.enraged?8:6
        s.areas=[disk(p,1.66)]
        for(let j=0;j<count;j++){
          const ray=dir.clone().applyAxisAngle(new T.Vector3(0,1,0),j*Math.PI*2/count)
          s.areas.push(disk(p.clone().addScaledVector(ray,3.78),1.48,0,.26+.19*(j%(count/2))))
        }
      }else if(s.move==='skyfall'){
        s.end=p.clone();limit(s.end,q.x)
        s.areas=[disk(s.end,4.3,0,.637)]
      }else if(s.move==='slash'||s.move==='reverse'){
        s.areas=[{...disk(q,4.35),sector:.12,dx:dir.x,dz:dir.z}]
      }else if(s.move==='mountain'){
        s.areas=[lane(q,dir,1.48,7.2)]
      }else if(s.move==='pincer'){
        s.areas=[-1,1].map(h=>{
          const start=q.clone().addScaledVector(side,1.7*h)
          const claw=dir.clone().multiplyScalar(4.6).addScaledVector(side,-2.4*h)
          return {...lane(start,claw.normalize(),s.enraged?1.21:1.02,5.2),delay:.22}
        })
      }else if(s.move==='breach'){
        s.end=p.clone();limit(s.end,q.x)
        s.areas=[disk(s.end,s.enraged?3.45:2.92,0,.56)]
      }else if(s.move==='feathers'){
        s.areas=[-2,-1,0,1,2].map(j=>{
          const d=dir.clone().applyAxisAngle(new T.Vector3(0,1,0),j*.43)
          return lane(q,d,s.enraged?.59:.46,10.3)
        })
      }else if(s.move==='sunfall'){
        s.areas=[disk(q,3.46,0,.31),disk(q,6.9,3.46,.99)]
      }else if(s.move==='breath'){
        s.areas=Array.from({length:6},(_,j)=>disk(q.clone().addScaledVector(dir,1.1+j*1.53),1.24+j*.104,0,.147*j))
      }else if(s.move==='tail'){
        s.areas=Array.from({length:9},(_,j)=>{
          const d=dir.clone().applyAxisAngle(new T.Vector3(0,1,0),j*Math.PI*2/9)
          return disk(q.clone().addScaledVector(d,3.54),1.68,0,.13*j)
        })
      }else if(s.move==='coil'){
        s.areas=[disk(q,5.45,3.72,.13),disk(q,3.72,1.95,.48),disk(q,1.95,0,.84)]
      }else if(s.move==='rush'){
        const end=q.clone().addScaledVector(dir,Math.min(9.4,dist+2.65))
        limit(end,q.x)
        s.dir.subVectors(end,q).normalize()
        s.areas=[lane(q,s.dir,s.enraged?1.38:1.13,q.distanceTo(end))]
      }else if(s.move==='fire'){
        const side=v(dir.z,-dir.x)
        s.areas=[disk(p,1.76)]
        for(const h of [-1,1])s.areas.push(disk(p.clone().addScaledVector(side,2.7*h),1.61,0,h<0?.22:.44))
        if(s.enraged)for(const h of [-1,1])s.areas.push(disk(p.clone().addScaledVector(dir,h*2.8),1.64,0,.53))
      }else if(s.move==='cross'){
        s.areas=[0,1].map(i=>{
          const d=v(Math.sin(i*Math.PI/2),Math.cos(i*Math.PI/2))
          return lane(p.clone().addScaledVector(d,-6.5),d,s.enraged?1.3:1.02,13)
        })
      }else if(s.move==='soul'||s.move==='nova')s.areas=[disk(q,6.65,s.enraged?1.98:2.37)]
      else s.areas=[disk(q,s.move==='crush'?3.96:4.12)]
      tone([295,628,154,191,771,346][s.id],s.duration,86,.14,'triangle')
    }
  }
  if(s.casting&&s.move==='mountain'&&!s.locked){
    const a=s.areas[0]
    if(s.left>.39){
      const diff=Math.atan2(dir.x,dir.z)-f.obj.rotation.y
      f.obj.rotation.y+=clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-dt*3.6,dt*3.6)
      s.dir.set(Math.sin(f.obj.rotation.y),0,Math.cos(f.obj.rotation.y))
      a.dx=s.dir.x;a.dz=s.dir.z
    }else{
      s.locked=true
      tone(940,.24,1550,.15,'triangle')
      fx.sparks(f.pos,'#ffcc62',14)
    }
  }
  if(s.casting&&s.left<=0)enter(s,'action',attacks[s.move][3])
  if(s.casting||s.action){
    const rush=s.move==='rush',feather=s.move==='feathers'
    if((s.move==='breach'||s.move==='skyfall')&&s.action){
      const travel=Math.min(1,s.progress/(s.move==='skyfall'?.65:.72))
      f.pos.lerpVectors(s.origin,s.end,travel*travel*(3-2*travel))
    }
    for(const [i,a] of s.areas.entries()){
      if(a.spent)continue
      const m=f.stamps[i],u=m.material.uniforms
      const line=!!a.line,progress=s.casting?s.progress:1
      m.position.set(a.x+(line?a.dx*a.length*.5:0),.095+i*.004,a.z+(line?a.dz*a.length*.5:0))
      m.rotation.set(-Math.PI/2,line||a.sector?Math.atan2(a.dx,a.dz):0,0,'YXZ')
      m.scale.set(a.r,line?a.length*.5:a.r,1)
      m.visible=true
      u.lane.value=+line;u.inner.value=(a.inner||0)/a.r
      u.progress.value=clamp(progress-a.delay*.44+(s.action?s.progress*.4:0),0,1)
      u.sector.value=a.sector||0
      u.tint.value.set(s.locked?0xffb32b:ink);u.impact.value=s.locked?.48:0
      if(s.move==='glacier'||s.move==='rime'){
        const eta=(s.casting?s.left:s.left-s.duration)+a.delay
        u.progress.value=clamp(1-eta/(attacks[s.move][2]+a.delay),0,1)
        u.impact.value=.72*clamp(1-eta/.22,0,1)
        if(eta<.22)u.tint.value.setHex(0xc2fbff)
      }
      if(feather){
        const plume=f.plumes[i],flight=s.action?s.progress:0
        plume.visible=true
        plume.scale.setScalar(s.action?1.16:Math.sqrt(progress))
        plume.rotation.set(.125,Math.atan2(a.dx,a.dz),time*7+i,'YXZ')
        plume.position.set(a.x+a.dx*a.length*flight+(s.casting?(i-2)*.6*a.dz:0),
          1.8-1.38*flight+(s.casting?.24*Math.cos(i+time*5):0),
          a.z+a.dz*a.length*flight-(s.casting?(i-2)*.6*a.dx:0))
      }
      if(!s.action)continue
      const elapsed=s.duration-s.left
      if(elapsed<a.delay)continue
      if(feather){
        const at=v(a.x+a.dx*a.length*s.progress,a.z+a.dz*a.length*s.progress)
        fx.sparks(at,b.color,2)
        if(!s.scored&&contains(a,p,s.progress,a.prev||0)){damage(f,attacks[s.move][4]);s.scored=true}
        a.prev=s.progress
        m.scale.y=a.length*(1-s.progress)*.5
        m.position.set(at.x+a.dx*m.scale.y,.12,at.z+a.dz*m.scale.y)
        if(s.left<=0){m.visible=false;a.spent=true;f.plumes[i].visible=false}
        continue
      }
      if(rush){
        const t=1-(1-s.progress)**2
        f.pos.copy(s.origin).addScaledVector(s.dir,a.length*t)
        fx.sparks(f.pos,b.color,2)
        if(!s.scored&&contains(a,p,t,s.past)){damage(f,attacks[s.move][4]);s.scored=true}
        s.past=t
        if(s.left>0)continue
      }else if(!s.scored&&contains(a,p)){damage(f,attacks[s.move][4]);s.scored=true}
      a.spent=true;m.visible=false
      const at=rush?f.pos:line?v(s.areas[0].x,s.areas[0].z+6.5):v(a.x,a.z)
      if(s.move==='glacier'){
        api.vfx.strike('glacier',at,s.dir,a.r,ink)
        fx.sparks(at,'#ceffff',11)
        if(!i)fx.fracture(at,a.r*1.2)
        if(i%2===0)tone(750+i*61,.29,198,.11,'triangle')
      }else if(s.move==='rime'){
        fx.slash(f.pos,f.obj.rotation.y,a.r,ink,-.14,.3,.95)
        fx.slash(f.pos,f.obj.rotation.y,a.r*.84,0xe3ffff,-.07,.22,1.04)
        const spread=Math.acos(a.sector)
        for(let j=-5;j<=5;j++){
          const angle=f.obj.rotation.y+j*spread/5
          fx.sparks(v(a.x+Math.sin(angle)*a.r,a.z+Math.cos(angle)*a.r),'#afffff',3)
        }
        tone(584,.22,64,.19,'triangle')
      }else if(s.move==='skyfall'||s.move==='storm'){
        api.vfx.strike(s.move,at,s.dir,a.r,ink)
        fx.sparks(at,b.color,s.move==='storm'?9:34)
        if(s.move==='skyfall'){
          fx.fracture(at,a.r)
          tone(104,.72,22,.58);punch(s.dir,.35)
        }else if(i%2===0)tone(243,.16,57,.22,'triangle')
      }else if(s.move==='mountain'){
        api.vfx.strike('mountain',s.origin,s.dir,1.48,0xffc65a)
        const center=s.origin.clone().addScaledVector(s.dir,2.35)
        fx.fracture(center,2.25)
        for(let j=1;j<=7;j++){
          const point=s.origin.clone().addScaledVector(s.dir,j)
          fx.sparks(point,j%2?'#ffae43':b.color,7)
          fx.dust(point,3,s.dir)
        }
        fx.slash(center,f.obj.rotation.y,2.23,0xffc65a,1.46,.32,1.2)
        tone(82,.6,24,.58);punch(s.dir,.31)
      }else if(a.sector){
        fx.slash(f.pos,f.obj.rotation.y,a.r,ink,s.move==='slash'?.17:-.17,.22,1.08)
        tone(325,.18,64,.2,'triangle')
      }else if(s.move==='breath'||s.move==='tail'){
        fx.slash(at,f.obj.rotation.y+i*.68,a.r,ink,.31,.32,.6)
        fx.sparks(at,b.color,15)
        fx.pulse(at,a.r,ink,.13,.37)
      }else if(line&&!rush){
        for(let j=0;j<=12;j++)fx.sparks(v(a.x+a.dx*j*a.length/12,a.z+a.dz*j*a.length/12),b.color,4)
        if(!i&&s.move==='cross')fx.bolt(at)
        if(s.move==='pincer')fx.slash(f.pos,f.obj.rotation.y,3.8,ink,i?.42:-.42,.28,.84)
      }else{
        if(s.move==='breach')api.vfx.strike('breach',at,s.dir,a.r,ink)
        fx.pulse(at,rush?2.3:a.r,ink,.16,.43)
        if(a.inner)fx.pulse(at,a.inner,ink,.12,.29)
        fx.slash(at,f.obj.rotation.y,rush?2.1:a.r,ink,.11,.31,.65)
        fx.sparks(at,b.color,15)
        if(s.move==='crush'||s.move==='frost'||s.move==='breach'||s.move==='sunfall')fx.fracture(at,a.r)
      }
      if(i===0&&s.move!=='mountain'&&s.move!=='skyfall'){tone(116,.42,26,.48);punch(s.dir,.12)}
    }
    if(s.action&&s.left<=0){
      if(s.move==='slash'||s.move==='reverse'){
        s.next=s.move==='slash'&&s.enraged?'reverse':'mountain'
        enter(s,'pursue',0)
      }else enter(s,'recover',s.move==='mountain'||s.move==='skyfall'?1.36:s.enraged?.65:.91)
    }
  }
  f.obj.userData.animate(time,walking,s.casting?s.progress:0,f.hit,0,s)
}
