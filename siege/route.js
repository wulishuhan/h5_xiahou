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
const narrow=sections.filter(s=>s[2]<6),reverse=[...narrow].reverse()
export const east=sections.at(-1)[1]
export function limit(v,prevX){
  v.x=Math.max(-16.3,Math.min(east-.7,v.x))
  for(const [a,b,d] of sections){
    if(v.x<a||v.x>b)continue
    if(prevX!=null&&Math.abs(v.z)>d){
      if(prevX<a){v.x=a-.01;return}
      if(prevX>b){v.x=b+.01;return}
    }
    v.z=Math.min(d,Math.max(-d,v.z))
    return
  }
}
export function pathTo(from,to){
  const sign=Math.sign(to.x-from.x)
  const crossings=sign>0?narrow:reverse
  for(const [a,b,d] of crossings){
    const start=sign>0?a:b,end=sign>0?b:a
    if((to.x-start)*sign<=0||(from.x-end)*sign>=0)continue
    if((from.x-start)*sign<0&&Math.abs(from.z)>d-1)return to.clone().set(start-sign*.4,0,0)
    if((to.x-end)*sign>=0&&Math.abs(to.z)>d-1)return to.clone().set(end+sign*.5,0,0)
  }
  return to
}
export function routeDisplay(canvas){
  const c=canvas.getContext('2d')
  return (player,foes,objective,wave,posts)=>{
    const start=Math.min(east-127,Math.max(-17,player.x-51))
    const X=x=>(x-start)*1.78+9,Y=z=>39+z*1.74
    c.clearRect(0,0,246,78)
    c.save();c.beginPath();c.rect(5,0,235,78);c.clip()
    for(const [a,b,d] of sections){
      c.fillStyle='#0b1327b0';c.strokeStyle='#c08f59'
      c.fillRect(X(a),Y(-d),(b-a)*1.78,d*3.48)
      c.strokeRect(X(a),Y(-d),(b-a)*1.78,d*3.48)
    }
    c.fillStyle='#7290a3';c.fillRect(X(-13),38,(east+9)*1.78,1)
    for(const [i,s] of battles.entries()){
      c.fillStyle=i<wave-1?'#65ffd6':'#f0c575'
      c.font='bold 14px KaiTi,serif';c.textAlign='center'
      c.fillText(s.title.at(-1),X(s.x),i===1||i===5?21:14)
    }
    function dot(v,r,col){
      c.beginPath();c.arc(Math.min(234,Math.max(11,X(v.x))),Y(v.z),r,0,Math.PI*2)
      c.fillStyle=col;c.fill();c.strokeStyle='#101021';c.stroke()
    }
    for(const post of posts)dot(post.pos,3.8,'#ff942b')
    if(objective)dot(objective,4,'#ffdc56')
    for(const f of foes)dot(f.pos,f.boss?4.8:2.75,f.boss?'#fdb2ff':'#ff674b')
    dot(player,4.3,'#59fff2')
    c.restore()
  }
}
