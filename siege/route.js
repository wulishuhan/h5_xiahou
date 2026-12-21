export const sections=[[-17,17,13.3],[17,36,5.2],[36,70,15.7],[70,78,5.9],[78,110,12.3],
  [110,115,5],[115,142,10],[142,168,5.4],[168,195,12],[195,199,4],[199,222,9],[222,226,5],[226,254,11],[254,258,5],[258,288,13]]
export const battles=[
  [0,0,'落雪驿',7,-1,'雪原遭遇'],
  [27,0,'断魂桥',7,0,'霜獠突阵'],
  [53,-6,'赤旗营',10,1,'赤翎火阵'],
  [94,-2,'烬夜关',8,2,'鬼王镇关'],
  [128,-3,'青篁道',12,-1,'两翼伏兵'],
  [155,0,'沉舟渡',9,3,'断潮双钳'],
  [181,-4,'熔铁谷',12,-1,'落火围城'],
  [210,-2,'焚灯寺',11,4,'金羽梵焰'],
  [240,-3,'葬剑陵',14,-1,'雷池伏兵'],
  [272,-4,'无明殿',13,5,'苍龙镇殿']
].map(([x,z,title,units,boss,tip],i)=>({x,z,title,units,boss,tip,number:'壹贰叁肆伍陆柒捌玖拾'[i],hazard:i>=8?'thunder':i>=6?'fire':null}))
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
  return (player,foes,objective,wave)=>{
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
    if(objective)dot(objective,4,'#ffdc56')
    for(const f of foes)dot(f.pos,f.boss?4.8:2.75,f.boss?'#fdb2ff':'#ff674b')
    dot(player,4.3,'#59fff2')
    c.restore()
  }
}
