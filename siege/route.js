export const sections=[[-17,17,13.3],[17,36,5.2],[36,70,15.7],[70,78,5.9],[78,110,12.3],
  [110,115,5],[115,142,10],[142,168,5.4],[168,195,12],[195,199,4],[199,222,9],[222,226,5],[226,254,11],[254,258,5],[258,288,13]]
export const battles=[
  [0,0,'落雪驿',7,-1,'雪原遭遇',[[-10,-8,7,'西坡'],[-7,9,8,'南哨'],[11,-4,8,'东寨']]],
  [24,0,'断魂桥',7,0,'霜獠突阵',[[33,0,7,'桥头']]],
  [46,-4,'赤旗营',7,1,'赤翎火阵',[[51,9,7,'粮场'],[62,-8,8,'主帐']]],
  [88,-2,'烬夜关',8,2,'鬼王镇关',[[95,8,8,'南墙'],[104,-6,8,'城楼']]],
  [123,-3,'青篁道',6,-1,'两翼伏兵',[[129,7,7,'竹径'],[137,-5,8,'林口']]],
  [150,0,'沉舟渡',7,3,'断潮双钳',[[162,0,8,'东渡口']]],
  [174,-4,'熔铁谷',6,-1,'落火围城',[[181,8,7,'炉台'],[190,-6,8,'北坡']]],
  [205,-2,'焚灯寺',7,4,'金羽梵焰',[[215,5,8,'灯楼'],[218,-6,7,'正殿']]],
  [232,-3,'葬剑陵',7,-1,'雷池伏兵',[[239,7,8,'碑林'],[249,-6,8,'剑冢']]],
  [265,-4,'无明殿',7,5,'苍龙镇殿',[[272,8,8,'祭坛'],[282,-5,9,'殿前']]]
].map(([x,z,title,first,boss,tip,posts],i)=>{
  const extra=4
  first+=extra
  posts=posts.map(([x,z,n,name])=>[x,z,n+extra,name])
  const guards=boss<0?0:[4,4,5,5,6,6][boss]
  const units=first+posts.reduce((n,a)=>n+a[2],0)+Number(boss>=0)+guards*2
  return {x,z,title,first,boss,tip,posts,guards,units,
    number:'壹贰叁肆伍陆柒捌玖拾'[i],hazard:i>=8?'thunder':i>=6?'fire':null}
})
export const east=sections.at(-1)[1]

// Rectangles meet at gates without overlapping. Terrain, movement, treasure and
// minimap all use this one footprint, including the gaps inside the loops.
function branch(section,sign,title,gates,rooms,treasure){
  const base=sections[section][2]
  const rects=rooms.map(([l,r,n,f])=>sign<0?[l,r,-f,-(n??base)]:[l,r,n??base,f])
  return {x:(gates[0][0]+gates.at(-1)[1])/2,sign,title,base,gates,rects,
    depth:Math.max(...rooms.map(r=>r[3])),secret:[treasure[0],treasure[1]*sign]}
}
export const branches=[
  branch(0,-1,'雪隐祠',[[-13,-5],[5,13]],[
    [-13,-5,null,27],[5,13,null,27],[-16,16,27,35],[-7,7,35,42]
  ],[0,36]),
  branch(0,1,'寒泉谷',[[-5,5]],[
    [-5,5,null,22],[-11,5,22,30],[5,16,22,30],[2,16,30,40]
  ],[9,34]),
  branch(2,-1,'斥候密营',[[39,47],[58,66]],[
    [39,47,null,25],[58,66,null,25],[39,66,25,33],[53,69,33,42]
  ],[62,38]),
  branch(4,1,'残烽台',[[86,96]],[
    [86,96,null,22],[86,105,22,30],[96,105,30,39],[82,96,30,39]
  ],[88,35]),
  branch(6,-1,'竹影涧',[[125,134]],[
    [125,134,null,19],[116,134,19,27],[116,124,27,34],[116,140,34,42]
  ],[135,38]),
  branch(8,1,'铸魂窟',[[170,178],[185,193]],[
    [170,178,null,29],[185,193,null,29],[170,193,29,39]
  ],[181,34]),
  branch(10,1,'烛影阁',[[205,214]],[
    [205,214,null,21],[200,214,21,29],[200,208,29,40],[208,221,29,40]
  ],[216,35]),
  branch(12,-1,'断刃冢',[[228,236],[244,252]],[
    [228,236,null,23],[244,252,null,23],[228,252,23,31],[232,246,31,41]
  ],[239,36]),
  branch(14,1,'潜龙渊',[[270,280]],[
    [270,280,null,22],[260,280,22,30],[260,269,30,41],[269,285,30,41]
  ],[279,36])
]
const land=[...sections.map(([a,b,d])=>[a,b,-d,d]),...branches.flatMap(b=>b.rects)]
const cells=land.map(([l,r,n,s])=>({l:Math.max(l,-16.3),r:Math.min(r,east-.7),n,s,gates:[]}))
function cell(x,z){
  for(const c of cells)if(x>=c.l&&x<=c.r&&z>=c.n&&z<=c.s)return c
}
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
function project(v){
  if(cell(v.x,v.z))return
  let best=Infinity,x=v.x,z=v.z
  for(const c of cells){
    const u=clamp(x,c.l,c.r),w=clamp(z,c.n,c.s),d=(x-u)**2+(z-w)**2
    if(d<best){v.x=u;v.z=w;best=d}
  }
}
export function limit(v,prevX,prevZ){
  if(prevZ==null||prevX==null)return project(v)
  // Substep a long dash so it cannot tunnel through an island.
  const dx=v.x-prevX,dz=v.z-prevZ,steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.6)
  if(steps<=1)return project(v)
  v.x=prevX;v.z=prevZ
  for(let i=0;i<steps;i++){
    v.x+=dx/steps;v.z+=dz/steps;project(v)
  }
}

// Shared edges form a small portal graph. Solve it once, then each pursuing
// unit only needs to compare the gates of its current and destination cells.
const gates=[]
for(const [i,a] of cells.entries())for(const b of cells.slice(i+1)){
  const l=Math.max(a.l,b.l),r=Math.min(a.r,b.r),n=Math.max(a.n,b.n),s=Math.min(a.s,b.s)
  if(!(l===r&&s>n||n===s&&r>l))continue
  const g={x:(l+r)/2,z:(n+s)/2,a,b,id:gates.length,vertical:l===r,half:Math.max(r-l,s-n)/2}
  gates.push(g);a.gates.push(g);b.gates.push(g)
}
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const cost=gates.map(g=>gates.map(h=>g.a===h.a||g.a===h.b||g.b===h.a||g.b===h.b?distance(g,h):Infinity))
const next=gates.map(()=>gates.slice())
for(const k of gates)for(const i of gates)for(const j of gates){
  const d=cost[i.id][k.id]+cost[k.id][j.id]
  if(d<cost[i.id][j.id]){
    cost[i.id][j.id]=d
    next[i.id][j.id]=next[i.id][k.id]
  }
}
function through(p,q,g){
  const u=g.vertical?'x':'z',v=g.vertical?'z':'x'
  const t=q[u]===p[u]?0:(g[u]-p[u])/(q[u]-p[u])
  return t>=0&&t<=1&&Math.abs(p[v]+(q[v]-p[v])*t-g[v])<=g.half-.42
}
export function pathTo(from,to){
  const a=cell(from.x,from.z),b=cell(to.x,to.z)
  if(a===b||!a||!b)return to
  let first,last,best=Infinity
  for(const g of a.gates)for(const h of b.gates){
    const d=distance(from,g)+cost[g.id][h.id]+distance(h,to)
    if(d<best){best=d;first=g;last=h}
  }
  if(!first)return to
  // Keep a straight approach through aligned gates. Aim slightly across a
  // blocked gate rather than at its boundary to avoid zero-length steps.
  let g=first
  for(;;){
    if(!through(from,to,g)){
      const dir=first.vertical?'x':'z'
      const waypoint=to.clone().set(first.x,0,first.z)
      waypoint[dir]+=first[dir]===(first.vertical?a.r:a.s) ? .55 : -.55
      return waypoint
    }
    if(g===last)return to
    g=next[g.id][last.id]
  }
}
// Draw each footprint as a single silhouette, overpainting interior seams.
export function routeDisplay(canvas){
  const W=246,H=120,c=canvas.getContext('2d')
  canvas.width=2*W;canvas.height=2*H
  c.scale(2,2)
  const ink=c.createLinearGradient(0,0,0,H)
  ink.addColorStop(0,'#171217e0');ink.addColorStop(.55,'#12101bcf');ink.addColorStop(1,'#0b0a12e0')
  return (player,foes,objective,wave,posts,discovered)=>{
    const center=clamp(player.x+5,23,east-41)
    const X=x=>123+(x-center)*2.45,Y=z=>60+(z-player.z*.52)*1.4
    c.clearRect(0,0,W,H);c.save()
    c.beginPath();c.roundRect(2,2,W-4,H-4,10)
    c.fillStyle=ink;c.fill();c.strokeStyle='#b48a58a6';c.stroke();c.clip()
    c.beginPath()
    for(const [l,r,n,s] of land){
      if(X(l)>W||X(r)<0)continue
      c.rect(X(l),Y(n),X(r)-X(l),Y(s)-Y(n))
    }
    c.strokeStyle='#c49862';c.lineWidth=2;c.stroke()
    c.fillStyle='#292332';c.fill();c.lineWidth=1
    c.fillStyle='#5b839757'
    for(const b of branches){
      if(Math.abs(b.x-center)>72)continue
      for(const [l,r,n,s] of b.rects)c.fillRect(X(l),Y(n),X(r)-X(l),Y(s)-Y(n))
    }
    c.setLineDash([3,4]);c.strokeStyle='#c193596e'
    c.beginPath();c.moveTo(X(-13),Y(0));c.lineTo(X(east-4),Y(0));c.stroke();c.setLineDash([])
    c.font='bold 12px KaiTi,serif';c.textAlign='center'
    for(const [i,b] of battles.entries()){
      const x=X(b.x),y=Y(0)
      if(x<10||x>W-10||Math.abs(b.x-player.x)<8)continue
      c.fillStyle=i<wave-1?'#79bfa9':'#eed3a8'
      c.fillText(b.title.at(-1),x,y+4)
    }
    function symbol(x,z,r,col,diamond=false){
      const u=clamp(X(x),9,W-9),v=clamp(Y(z),8,H-8)
      c.beginPath()
      if(diamond){
        c.moveTo(u,v-r);c.lineTo(u+r,v);c.lineTo(u,v+r);c.lineTo(u-r,v);c.closePath()
      }else c.arc(u,v,r,0,Math.PI*2)
      c.fillStyle=col;c.fill();c.strokeStyle='#110f19';c.stroke()
    }
    for(const b of branches){
      const [x,z]=b.secret
      if(X(x)<6||X(x)>W-6||Y(z)<2||Y(z)>H-2)continue
      const found=discovered?.has(b)
      symbol(x,z,5,found?'#72ad99':'#fbc065',true)
      symbol(x,z,2,found?'#75ffc6':'#6d4525',true)
    }
    for(const post of posts)symbol(post.pos.x,post.pos.z,4,'#ff913b',true)
    if(objective)symbol(objective.x,objective.z,5,'#ffea75',true)
    for(const f of foes)symbol(f.pos.x,f.pos.z,f.boss?5:2.75,f.boss?'#fdb2ff':'#ff674b')
    symbol(player.x,player.z,5,'#68fff6')
    c.strokeStyle='#e1ffff';c.stroke()
    c.fillStyle='#e6c88a';c.fillText('北',14,18)
    c.restore()
  }
}
