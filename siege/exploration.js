import * as T from 'three'
import {branches,sections,battles,east,limit,pathTo} from './route'

// The colour of a seal also identifies its defenders on the field.
export const seals=[
  {name:'霜牙',color:'#92dbff',effect:'重击伤害 +8%',guard:'长戟阵',line:['sentinel','grunt','runner','sentinel','grunt','grunt']},
  {name:'碧泉',color:'#77f1c2',effect:'气力每秒 +3',guard:'双刃队',line:['runner','grunt','runner','runner','grunt','runner']},
  {name:'赤焰',color:'#ff9365',effect:'击杀怒气 +2',guard:'裂山卫',line:['reaver','runner','grunt','sentinel','runner','grunt']}
]
export const sealOf=b=>seals[branches.indexOf(b)%seals.length]

// Sample the same successive portals as the movement controller.
function itinerary(from,to){
  const points=[from]
  for(let i=0;i<64;i++){
    const next=pathTo(points.at(-1),to)
    points.push(next)
    if(next===to)break
  }
  return points
}
export function guideLights(world){
  const shape=new T.Shape()
  shape.moveTo(0,.24);shape.lineTo(.29,-.13);shape.lineTo(0,0);shape.lineTo(-.29,-.13);shape.closePath()
  const mesh=new T.InstancedMesh(new T.ShapeGeometry(shape).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xffda83,transparent:true,opacity:.86,depthWrite:false}),9)
  mesh.frustumCulled=false;mesh.visible=false;world.add(mesh)
  const stamp=new T.Object3D()
  return (p,end,t)=>{
    mesh.visible=!!end
    if(!end)return
    const route=itinerary(p,end)
    let d=1.4+(t*2)%1.15,n=0
    for(let i=1;i<route.length&&n<9;i++){
      const a=route[i-1],b=route[i],len=a.distanceTo(b)
      stamp.rotation.y=Math.atan2(a.x-b.x,a.z-b.z)
      while(d<len&&n<9){
        stamp.position.lerpVectors(a,b,d/len);stamp.position.y=.105
        stamp.scale.setScalar(1-n*.063);stamp.updateMatrix()
        mesh.setMatrixAt(n++,stamp.matrix);d+=1.15
      }
      d-=len
    }
    mesh.count=n;mesh.instanceMatrix.needsUpdate=true
  }
}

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
  const mark=new T.Mesh(new T.OctahedronGeometry(.32),light.clone())
  group.add(mark)
  const halo=new T.Mesh(new T.RingGeometry(1.44,1.49,48),mark.material)
  halo.rotation.x=-Math.PI/2;halo.position.y=.11;group.add(halo)
  group.visible=false;world.add(group)
  return (p,t,found)=>{
    const nearby=branches.find(({secret:[x,z]})=>Math.hypot(p.x-x,p.z-z)<21)
    group.visible=!!nearby
    if(!nearby)return
    const [x,z]=nearby.secret,open=found.has(nearby)
    mark.material.color.set(sealOf(nearby).color)
    group.position.set(x,0,z);lid.rotation.x=open?-1.82:0;coins.visible=open
    mark.visible=halo.visible=!open
    mark.position.y=2.28+.19*Math.cos(t*3);mark.rotation.y=t*2
    mark.scale.y=1.8;halo.scale.setScalar(1+.07*Math.sin(t*3))
  }
}

export function drawChart(canvas,p,foes,posts,found,objective,travel,goal){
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
    const item=sealOf(b)
    label(X(x),Y(z)+7,seen?'✓':'◇',seen?'#84e3bf':item.color,24)
    label(X(x),Y(z)+b.sign*31+5,seen?b.title:item.name+'印',seen?'#efce8f':item.color)
  }
  for(const {pos} of posts)label(X(pos.x),Y(pos.z)+6,'⚑','#ffb158',23)
  if(objective)label(X(objective.x),Y(objective.z)+7,'◎','#ffdb58',26)
  for(const {pos,boss} of foes)dot(pos.x,pos.z,boss?6:3,'#ff7054')
  label(X(p.x),Y(p.z)+7,'◆','#72ffe1',21)
  label(37,40,'北','#e4c18a',20);label(37,66,'↑','#e4c18a',24)
  const base=document.createElement('canvas')
  base.width=canvas.width;base.height=canvas.height;base.getContext('2d').drawImage(canvas,0,0)
  const note=document.getElementById('routeHint')
  function preview(dest,b){
    c.clearRect(0,0,1136,510);c.drawImage(base,0,0,1136,510)
    note.textContent='点选道路前往　·　手动移动可中断'
    if(!dest)return
    const trail=itinerary(p,dest)
    let length=0
    c.save();c.beginPath();c.moveTo(X(p.x),Y(p.z))
    for(let i=1;i<trail.length;i++){
      length+=trail[i].distanceTo(trail[i-1])
      c.lineTo(X(trail[i].x),Y(trail[i].z))
    }
    c.strokeStyle='#131a1c';c.lineWidth=5;c.stroke()
    c.setLineDash([6,4]);c.strokeStyle='#ffd88a';c.lineWidth=2.5;c.stroke();c.restore()
    label(X(p.x),Y(p.z)+7,'◆','#72ffe1',21)
    label(X(dest.x),Y(dest.z)+7,'◎','#ffe692',22)
    const item=b&&sealOf(b)
    note.textContent=(b?found.has(b)?b.title+' · 已取秘藏':item.guard+'　'+item.name+'印 · '+item.effect:'沿道路前往')+'　约 '+Math.ceil(length)+' 步'
  }
  function pick(e){
    const r=canvas.getBoundingClientRect()
    const v=new T.Vector3(mid+((e.clientX-r.left)*1136/r.width-568)/s,0,((e.clientY-r.top)*510/r.height-255)/s)
    for(const b of branches){
      const [x,z]=b.secret
      if(Math.hypot(x-v.x,z-v.z)<3.2||Math.abs(v.x-x)<7&&Math.abs((v.z-z)*s-b.sign*31)<13)
        return [new T.Vector3(x,0,z),b]
    }
    const where=v.clone()
    limit(where)
    return where.distanceTo(v)<4?[where]:[]
  }
  canvas.onpointermove=e=>preview(...pick(e))
  canvas.onpointerleave=()=>preview(goal)
  canvas.onclick=e=>{const [where]=pick(e);if(where)travel(where)}
  preview(goal)
}
