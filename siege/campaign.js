import {battles} from './route'
import {circle} from './effects'
export function campaign($,start){
  const key='jinye.pass.v1'
  let cleared=0
  try{cleared=Number(localStorage.getItem(key))||0}catch{}
  const panel=$('campaign'),grid=$('marchGrid')
  const colors=['#a6c4d6','#67cefa','#fc7940','#cf93fd','#55d7a4','#59b5cc','#ff7141','#ffb54d','#9384fc','#cf89ff']
  function art(i){
    const c=document.createElement('canvas');c.width=440;c.height=270
    const g=c.getContext('2d'),h=colors[i]
    let n=i*107+103
    const rand=()=> (n=n*16807%2147483647)/2147483647
    function poly(...pts){g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.closePath();g.fill()}
    const sky=g.createLinearGradient(0,0,0,260);sky.addColorStop(0,'#100e18');sky.addColorStop(.61,h+'bc');sky.addColorStop(1,'#17121b')
    g.fillStyle=sky;g.fillRect(0,0,440,270)
    const cx=i%2?140:300
    g.fillStyle=h;g.beginPath();g.arc(cx,107,62,0,7);g.fill()
    for(let l=0;l<3;l++){
      g.fillStyle=['#17142756','#15142391','#120f1ee0'][l]
      let y=100+l*38
      g.beginPath();g.moveTo(0,280)
      for(let x=0;x<=450;x+=4){y=Math.min(135+l*35,Math.max(48+l*47,y+rand()*30-15));g.lineTo(x,y)}
      g.lineTo(450,280);g.fill()
    }
    g.fillStyle='#0a0911'
    for(let j=0;j<21;j++){
      const x=rand()*440,s=rand()*85+35
      if(i===4){
        g.fillRect(x,220-s*1.6,4,220)
        for(let k=0;k<4;k++)poly([x,170-k*24],[x+30,143-k*24],[x+9,170-k*24])
      }else if(i===8){
        g.fillRect(x,225-s,7,s);g.fillRect(x-12,243-s,32,6)
      }else if(i===6)poly([x-25,255],[x+12,205-s],[x+22,249])
      else if(i===0||x<67||x>375)for(let k=0;k<4;k++)poly([x-22-k*3,235-k*14],[x,216-s-k*12],[x+22+k*3,235-k*14])
    }
    if([1,5].includes(i)){
      for(let j=0;j<14;j++){let x=j*34,y=144+.0011*(x-215)**2;g.fillRect(x,y,35,18);g.fillRect(x,y-22,6,150);g.fillRect(x,y-16,35,4)}
    }
    if([2,3,7,9].includes(i)){
      const x=i%2?253:169
      for(let k=0;k<[0,0,1,2,0,0,0,3,0,4][i];k++){
        const y=194-k*39,r=104-k*12
        g.fillStyle='#0b0910';g.fillRect(x-r*.56,y,r*1.12,57)
        poly([x-r,y-14],[x-r*.6,y-9],[x,y-47],[x+r*.6,y-9],[x+r,y-14],[x+r*.76,y+4],[x-r*.76,y+4])
        g.fillStyle='#ffbb60';for(let j=-3;j<=3;j++)g.fillRect(x+j*12,y+11,5,10)
      }
    }
    for(let j=0;j<75;j++){g.fillStyle=h;g.fillRect(rand()*440,rand()*250,1+rand()*2,2)}
    return c
  }
  battles.forEach((b,i)=>{
    const btn=document.createElement('button');btn.style.setProperty('--ink',colors[i])
    btn.innerHTML='<small>'+String(i+1).padStart(2,'0')+'</small><em>已破</em><b>'+b.title+'</b><span>'+b.tip+'</span>'
    btn.prepend(art(i));btn.onclick=()=>{close();start(i)}
    grid.append(btn)
  })
  function close(){
    panel.hidden=true;$('menu').hidden=false
    if(location.hash==='#campaign')history.replaceState(null,'',location.pathname+location.search)
  }
  function open(){
    $('menu').hidden=true;panel.hidden=false
    let count=0
    Array.from(grid.children).forEach((btn,i)=>{
      const done=!!(cleared&(1<<i))
      btn.querySelector('em').hidden=!done
      if(done)count++
    })
    $('routeScore').textContent='已破 '+count+' / '+battles.length
  }
  $('campaignOpen').onclick=open;$('campaignBack').onclick=close
  return {open,close,win(i){cleared|=1<<i;try{localStorage.setItem(key,String(cleared))}catch{}}}
}
export function weather(world,fx,tone,damage){
  const marks=Array.from({length:3},()=>[circle(world,1,0xffffff,.85),circle(world,1,0xffffff,.65)])
  let timer=0,active=false
  function reset(){timer=2.35;active=false;for(const pair of marks)for(const m of pair)m.visible=false}
  reset()
  return {reset,tick(dt,p,kind){
    const lightning=kind==='thunder',r=lightning?1.48:1.95,color=lightning?0xd49aff:0xff6424
    timer-=dt
    if(!active&&timer<=0){
      active=true;timer=1.32;tone(420,.18)
      marks.forEach((pair,i)=>{
        for(const m of pair){
          m.visible=lightning||i===0
          m.material.color.set(color);m.position.set(p.x+(i===0?0:i===1?-3:3),.074,p.z)
          m.scale.setScalar(r)
        }
      })
    }
    if(!active)return
    for(const [edge,fill] of marks){
      if(!edge.visible)continue
      fill.scale.setScalar(r*(1-Math.max(0,timer)/1.32))
      if(timer>0)continue
      const v=edge.position.clone();v.y=0
      if(lightning)fx.bolt(v)
      fx.pulse(v,r,color);fx.sparks(v,lightning?'#cd92ff':'#ff6424',14)
      if(p.distanceTo(v)<r)damage({pos:v.clone().addScalar(.01)},lightning?8:6)
    }
    if(timer<=0){reset();timer=lightning?3.4:3}
  }}
}
