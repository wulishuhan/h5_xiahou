const paths=[
  ['逐月','回旋斩放出穿敌刀气','#ffcb75','M5 36Q10 7 43 5Q22 16 17 30L34 23L14 42Z'],
  ['留影','翻滚留下延迟冰爆','#7de9f2','M24 2L29 18L43 11L33 24L45 34L29 30L24 46L19 30L3 34L15 24L5 11L19 18Z'],
  ['天罚','踏空坠追击三道雷霆','#d7afff','M25 3H42L27 19H39L10 46L20 27H8Z']
]
export function spirits(hud,fx,tone,hurt){
  const style=document.createElement('style')
  style.textContent=`
  #hud:has(#souls:not([hidden])) :is(#march,#verse,#timing,#spend,.actions){visibility:hidden}
  #souls{position:absolute;left:310px;bottom:55px;width:660px;text-align:center;z-index:6;font-family:var(--kai)}
  #souls header{font-size:18px;letter-spacing:3px;background:linear-gradient(90deg,transparent,#100e11eb 27% 73%,transparent);padding:8px;color:#ffe4ae}
  #souls button{position:relative;margin:6px 4px 0;width:208px;padding:16px 0 14px;color:var(--ink);background:radial-gradient(ellipse at 50% -60%,color-mix(in srgb,var(--ink) 38%,#12101a),#100e13fa 72%);border:1px solid var(--ink);box-shadow:inset 0 0 0 4px #0b0809,inset 0 0 0 5px #cfa56755;clip-path:polygon(0 10%,6% 0,94% 0,100% 10%,100% 90%,94% 100%,6% 100%,0 90%)}
  #souls button:hover,#souls button:focus-visible{filter:brightness(1.35);transform:translateY(-5px)}
  #souls svg,#soulSign svg{vertical-align:middle;fill:currentColor;filter:drop-shadow(0 0 6px currentColor)}
  #souls b{font-size:26px;letter-spacing:5px;margin-left:10px}
  #souls small{display:block;font-size:17px;color:#f6ebdb;margin-top:8px}
  #souls i{display:block;height:2px;background:#ffd180;width:94%;margin:0 auto;transform-origin:left}
  #soulSign{position:absolute;top:143px;left:32px;background:linear-gradient(90deg,#0b090ded,transparent);font:18px var(--kai);letter-spacing:2px;padding:5px 26px 5px 7px}
  `
  document.head.append(style)
  const panel=document.createElement('section'),badge=document.createElement('div')
  panel.id='souls';badge.id='soulSign';hud.append(panel,badge)
  const icon=i=>'<svg width="27" height="27" viewBox="0 0 48 48"><path d="'+paths[i][3]+'"/></svg>'
  panel.innerHTML='<header>择一武魂　·　本次征途生效　·　默认逐月</header>'+paths.map(([title,desc,color],i)=>
    '<button style="--ink:'+color+'">'+icon(i)+'<b>'+title+'</b><small>'+(i+1)+'　'+desc+'</small></button>').join('')+'<i></i>'
  const timer=panel.querySelector('i')
  panel.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>choose(i))
  const jobs=[]
  let active=-1,remaining=0
  function clear(){
    active=-1;remaining=0;panel.hidden=badge.hidden=true
    jobs.length=0
  }
  clear()
  function offer(){
    if(active>=0||remaining)return false
    remaining=5;panel.hidden=false;timer.style.transform='scaleX(1)'
    return true
  }
  function choose(i){
    if(remaining===0||!paths[i])return
    active=i;panel.hidden=true;remaining=0
    badge.style.color=paths[i][2];badge.innerHTML=icon(i)+' '+paths[i][0];badge.hidden=false
    tone(465,.28,930,.15,'triangle')
  }
  function cast(name,pos,dir){
    if(name==='spin'&&active===0){
      jobs.push({type:0,pos:pos.clone(),dir:dir.clone(),t:0,next:0,hits:new Set()})
    }else if(name==='roll'&&active===1){
      jobs.push({type:1,pos:pos.clone(),t:0})
      fx.pulse(pos,3.25,0x63ebff,.11,.48)
      fx.sparks(pos,'#adffff',12)
    }else if(name==='vault'&&active===2){
      jobs.push({type:2,pos:pos.clone(),t:0,count:0})
    }
  }
  function tick(dt,foes){
    if(remaining>0){
      if(remaining<=dt)choose(0)
      else remaining-=dt
      timer.style.transform='scaleX('+remaining/5+')'
    }
    if(!foes.length||foes[0].duel?.phase==='intro'){jobs.length=0;return}
    for(let j=jobs.length-1;j>=0;j--){
      const a=jobs[j],q=a.pos
      a.t+=dt
      if(a.type===0){
        q.addScaledVector(a.dir,dt*17)
        if(a.t>=a.next){
          a.next+=.065
          fx.slice(q,Math.atan2(a.dir.x,a.dir.z),1.82,0xffca4c,.08)
          fx.sparks(q,'#ffe391',3)
        }
        for(const f of foes)if(f.hp>0&&!a.hits.has(f)&&q.distanceToSquared(f.pos)<3.61){
          a.hits.add(f);hurt(f,24)
        }
        if(a.t<.48)continue
      }else if(a.type===1){
        if(a.t<.43)continue
        fx.slash(q,0,3.25,0x68ecff,.12,.29,.44)
        fx.pulse(q,3.25,0x91faff,.13,.31);fx.sparks(q,'#9cffff',24)
        for(const f of foes)if(f.hp>0&&q.distanceToSquared(f.pos)<=3.25**2)hurt(f,38,true)
        tone(720,.21,145,.16,'triangle')
      }else{
        if(a.t<.15+a.count*.19)continue
        const near=foes.filter(f=>f.hp>0&&q.distanceToSquared(f.pos)<6.4**2)
          .sort((a,b)=>q.distanceToSquared(a.pos)-q.distanceToSquared(b.pos))
        if(near.length){
          const target=near[a.count%near.length]
          fx.bolt(target.pos);hurt(target,41,true);tone(228,.24,48,.21)
        }
        if(++a.count<3)continue
      }
      jobs.splice(j,1)
    }
  }
  return {offer,choose,clear,cast,tick,get choosing(){return remaining>0}}
}
