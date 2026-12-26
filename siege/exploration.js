import * as T from 'three'
import {branches,sections,battles,east,limit} from './route'

// Keep one set of shared crate meshes. Only the nearest cache needs to be drawn.
export function reliquary(world){
  const group=new T.Group(),box=new T.BoxGeometry(),lid=new T.Group()
  const wood=new T.MeshStandardMaterial({color:0x982d20}),gold=new T.MeshStandardMaterial({color:0xffbf52,metalness:.36})
  const light=new T.MeshBasicMaterial({color:0xffeb91})
  function plank(parent,m,x,y,z,w,h,d){
    const piece=new T.Mesh(box,m)
    piece.position.set(x,y,z);piece.scale.set(w,h,d);parent.add(piece)
    return piece
  }
  plank(group,wood,0,.48,0,1.82,.81,1.15)
  plank(group,gold,0,.14,0,1.93,.13,1.24)
  plank(group,gold,0,.89,0,1.92,.09,1.21)
  plank(group,light,0,.945,0,1.68,.04,.93)
  const coins=new T.Group(),coin=new T.CylinderGeometry(.15,.15,.054,12)
  group.add(coins)
  for(let i=0;i<18;i++){
    const piece=new T.Mesh(coin,i%3?gold:light)
    piece.position.set((i%6-2.5)*.26,1+.06*Math.sin(i*3.7),.27*(Math.floor(i/6)-1))
    piece.rotation.z=Math.sin(i)*.46;coins.add(piece)
  }
  lid.position.set(0,.95,-.58);group.add(lid)
  plank(lid,wood,0,.16,.58,1.91,.31,1.22)
  plank(lid,gold,0,.05,.58,1.97,.08,1.26)
  for(const x of [-.36,.36]){
    plank(group,gold,x,.51,.59,.22,.22,.046).rotation.z=Math.PI/4
    plank(lid,gold,x,.33,.58,.28,.04,.28).rotation.y=Math.PI/4
  }
  for(const x of [-.75,0,.75]){
    plank(group,gold,x,.52,0,.12,.79,1.21)
    plank(lid,gold,x,.17,.58,.13,.36,1.27)
  }
  plank(group,gold,0,.86,.64,.39,.39,.08).rotation.z=Math.PI/4
  const mark=new T.Mesh(new T.OctahedronGeometry(.32),light)
  group.add(mark)
  const halo=new T.Mesh(new T.RingGeometry(1.44,1.49,48),light)
  halo.rotation.x=-Math.PI/2;halo.position.y=.11;group.add(halo)
  group.visible=false;world.add(group)
  return (p,t,found)=>{
    const nearby=branches.find(({secret:[x,z]})=>Math.hypot(p.x-x,p.z-z)<21)
    group.visible=!!nearby
    if(!nearby)return
    const [x,z]=nearby.secret,open=found.has(nearby)
    group.position.set(x,0,z);lid.rotation.x=open?-1.82:0;coins.visible=open
    mark.visible=halo.visible=!open
    mark.position.y=2.28+.19*Math.cos(t*3);mark.rotation.y=t*2
    mark.scale.y=1.8;halo.scale.setScalar(1+.07*Math.sin(t*3))
  }
}

export function drawChart(canvas,p,foes,posts,found,objective,travel){
  const c=canvas.getContext('2d'),s=5.15,mid=Math.min(east-100,Math.max(81,p.x))
  const X=x=>568+(x-mid)*s,Y=z=>255+z*s
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,1136,510)
  c.lineWidth=1
  for(let i=-20;i<=300;i+=10){
    c.fillStyle='#adceba12';c.fillRect(X(i),0,1,510)
    c.fillRect(0,Y(i-40),1136,1)
  }
  const rooms=[...sections.map(([a,b,d])=>[a,b,-d,d]),...branches.flatMap(b=>b.rects)]
  for(const pad of [2,0]){
    c.fillStyle=pad?'#aa915c':'#273f42'
    for(const [a,b,u,v] of rooms)c.fillRect(X(a)-pad,Y(u)-pad,(b-a)*s+pad*2,(v-u)*s+pad*2)
  }
  function label(x,y,name,col,size=17){
    c.textAlign='center';c.font='bold '+size+'px KaiTi,serif'
    c.strokeStyle='#0b1416';c.lineWidth=4;c.strokeText(name,x,y)
    c.fillStyle=col;c.fillText(name,x,y)
  }
  function dot(x,z,r,col){
    c.beginPath();c.arc(X(x),Y(z),r,0,Math.PI*2)
    c.strokeStyle='#121317';c.lineWidth=1.5;c.stroke();c.fillStyle=col;c.fill()
  }
  for(const b of battles)label(X(b.x),Y(-5),' '+b.title,'#fff0ce',18)
  for(const b of branches){
    const [x,z]=b.secret,seen=found.has(b)
    label(X(x),Y(z)+7,seen?'✓':'◇',seen?'#84e3bf':'#ffde86',24)
    label(X(x),Y(z)+b.sign*31+5,seen?b.title:'未探秘境','#efce8f')
  }
  for(const {pos} of posts)label(X(pos.x),Y(pos.z)+6,'⚑','#ffb158',23)
  if(objective)label(X(objective.x),Y(objective.z)+7,'◎','#ffdb58',26)
  for(const {pos,boss} of foes)dot(pos.x,pos.z,boss?6:3,'#ff7054')
  label(X(p.x),Y(p.z)+7,'◆','#72ffe1',21)
  label(37,40,'北','#e4c18a',20);label(37,66,'↑','#e4c18a',24)
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect()
    const v=new T.Vector3(mid+((e.clientX-r.left)*1136/r.width-568)/s,0,((e.clientY-r.top)*510/r.height-255)/s)
    const where=v.clone()
    limit(where)
    if(where.distanceTo(v)<4)travel(where)
  }
}
