import * as T from 'three'
const TAU=Math.PI*2
const ring=new T.RingGeometry(.94,1,72)
export function circle(parent,r,color,alpha=1,geo=ring){
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false,side:T.DoubleSide}))
  m.rotation.x=-Math.PI/2
  m.scale.setScalar(r)
  m.position.y=.04
  parent.add(m)
  return m
}
// A tapered ribbon, defined in the swordsman's local forward direction (+Z).
function ribbon(angle,width,offset){
  const points=[],indices=[],colors=[]
  for(let i=0;i<=56;i++){
    const t=i/56,a=(t-.5)*angle
    const s=Math.sin(Math.PI*t)**.68
    for(const k of [0,1]){
      const r=1+offset-width*s*k
      points.push(Math.sin(a)*r,0,Math.cos(a)*r)
      const b=Math.max(0,(1-k*.76)*s)
      colors.push(b,b,b)
    }
    const j=i*2
    if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  return g
}
const swoosh=[ribbon(4.15,.32,0),ribbon(4.22,.058,0),ribbon(3.7,.022,.064)]
const cuts=[ribbon(2.82,.139,0),ribbon(2.56,.019,.009),ribbon(1.9,.009,.069)]
export function effects(scene,camera,canvas){
  const jobs=[],labels=[],bits=[],ctx=canvas.getContext('2d'),tmp=new T.Vector3()
  function clear(){
    for(const j of jobs){scene.remove(j.m);j.m.material.dispose()}
    jobs.length=labels.length=bits.length=0
    ctx.clearRect(0,0,1280,720)
  }
  function pulse(pos,r,color,y=.09,d=.4){
    const m=circle(scene,r,color)
    m.position.copy(pos);m.position.y=y
    jobs.push({m,r,d,t:0})
  }
  function slice(pos,angle,r,color,tilt){
    cuts.forEach((g,i)=>{
      const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
        transparent:true,depthWrite:false,color:i===1?0xfffbd4:color,blending:T.AdditiveBlending}))
      m.position.copy(pos);m.position.y=1.02
      m.rotation.set(.045,angle,tilt,'YXZ')
      scene.add(m)
      jobs.push({m,r:r*.89,d:.18+i*.016,t:0,angle,tilt,cut:true,alpha:[.59,.94,.84][i]})
    })
  }
  function slash(pos,angle,r,color,tilt=.2,d=.28,y=1){
    swoosh.forEach((g,i)=>{
      const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,
        color:i===1?0xfffcd8:color,blending:T.AdditiveBlending}))
      m.position.copy(pos);m.position.y=y
      m.rotation.set(.05,angle,tilt,'YXZ')
      scene.add(m)
      jobs.push({m,r,d,t:0,angle,tilt})
    })
  }
  function tag(pos,text,color='#ffe59f',big=false){
    labels.push({pos:pos.clone(),text,color,big,t:0,d:.54,shift:Math.random()*30-15})
  }
  // World-space ballistic fragments. Their projected length follows velocity,
  // and dust, chips, hot streaks and cores each decay at a different rate.
  const glow=document.createElement('canvas')
  glow.width=glow.height=96
  const brush=glow.getContext('2d'),grad=brush.createRadialGradient(48,48,0,48,48,48)
  grad.addColorStop(0,'#fff');grad.addColorStop(.13,'#ffe9aaee')
  grad.addColorStop(.36,'#ff9a3880');grad.addColorStop(1,'#ff571000')
  brush.fillStyle=grad;brush.fillRect(0,0,96,96)
  function eject(pos,kind,color,n,dir,heavy){
    const angle=dir?Math.atan2(dir.x,dir.z):0
    for(let i=0;i<n;i++){
      const dusty=kind==='dust',chip=kind==='chip'
      const a=angle+(Math.random()-.5)*(dir&&i%3?2.1:TAU)
      const v=(.23+Math.random())*(heavy?13:8)*(dusty?.39:chip?.6:1)
      const at=pos.clone();at.y+=dusty||chip?.09:.88+Math.random()*.24
      bits.push({kind,at,color,x:Math.sin(a)*v,z:Math.cos(a)*v,y:(Math.random()-.1)*(dusty?1.6:chip?6:10),
        drag:dusty?3:chip?2:5,t:0,d:(dusty?.41:chip?.39:.18)+Math.random()*(dusty?.39:.27),size:Math.random()+.52,rot:a})
    }
    if(bits.length>560)bits.splice(0,bits.length-560)
  }
  function sparks(pos,color='#ffbf55',count=11){eject(pos,'hot',color,count,null,false)}
  function dust(pos,count=5,dir){
    const x=pos.x
    eject(pos,'dust',x<110?'#d0ecff':x<142?'#91e0ab':x<168?'#80cddd':x<225?'#e99a62':'#ae9aea',count,dir,false)
  }
  function impact(pos,dir,hard,tint='#ffad47',swing,secondary=false){
    const at=pos.clone();at.y+=1.02
    if(swing&&!secondary){
      const slash=swing==='cleave'||swing==='vault'||swing==='rise'?1.29:swing==='back'||swing==='riposte'?.69:-.29
      bits.push({kind:'cutline',at:at.clone(),t:0,d:hard?.224:.17,rot:slash,color:tint,size:hard?1.28:.88})
    }
    bits.push({kind:'burst',at,t:0,d:hard?.158:.109,size:(secondary?.64:1)*(hard?1.13:.73),rot:(Math.random()-.5)*1.2,color:tint})
    eject(pos,'hot',tint,secondary?7:hard?22:13,dir,hard)
    if(hard){eject(pos,'chip','#433549',9,dir,true);dust(pos,7,dir)}
  }
  function fracture(pos,rad=2.5){
    for(let i=0;i<10;i++){
      const a=i*TAU/10+Math.random()*.4
      const path=[]
      const len=rad*(.45+.55*Math.random())
      for(let j=0;j<7;j++){
        const k=len*(j+1)/7,h=a+(Math.random()-.5)*.24
        path.push(pos.clone().add(new T.Vector3(Math.sin(h)*k,.07,Math.cos(h)*k)))
      }
      bits.push({kind:'crack',at:pos.clone(),path,d:.82,t:0})
    }
    eject(pos,'chip','#453e4c',24,null,true);dust(pos,18)
  }
  function particles(dt){
    for(let i=bits.length-1;i>=0;i--){
      const b=bits[i],u=(b.t+=dt)/b.d
      if(u>=1){bits.splice(i,1);continue}
      if(b.kind==='crack'){
        ctx.save();ctx.globalAlpha=Math.min(1,2*(1-u))
        ctx.beginPath();ctx.moveTo(...project(b.at))
        for(let j=0;j<Math.min(7,Math.ceil(u*58));j++)ctx.lineTo(...project(b.path[j]))
        ctx.lineWidth=5*(1-u);ctx.strokeStyle='#4e2418';ctx.stroke()
        ctx.lineWidth=2*(1-u);ctx.strokeStyle=u<.42?'#ffeda6':'#ff651b';ctx.stroke();ctx.restore()
        continue
      }
      let [x,y]=project(b.at)
      if(b.kind==='cutline'){
        ctx.save();ctx.translate(x,y);ctx.rotate(b.rot)
        ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-u)**1.35
        for(let j=-1;j<=1;j++){
          const len=b.size*(44+96*Math.sqrt(u))*(1-.38*Math.abs(j))
          ctx.fillStyle=j?b.color:'#fffada'
          const d=j*(4+12*u),w=(1-u)*(j?1.25:3.3)
          ctx.beginPath();ctx.moveTo(-len,d-w);ctx.lineTo(4,d+w)
          ctx.lineTo(len,d-w*2);ctx.lineTo(8,d-w);ctx.fill()
        }
        ctx.restore();continue
      }
      if(b.kind==='burst'){
        ctx.save();ctx.translate(x,y);ctx.rotate(b.rot);ctx.scale(b.size,b.size)
        ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-u)**1.4
        ctx.drawImage(glow,-82,-82,164,164)
        for(let j=0;j<4;j++){
          const len=(j%2?40:93)*(.45+u)
          ctx.rotate(Math.PI*.5);ctx.fillStyle=j%2?b.color:'#fff8dd'
          ctx.beginPath();ctx.moveTo(-len,0);ctx.lineTo(0,5*(1-u));ctx.lineTo(len,0);ctx.lineTo(0,-5*(1-u));ctx.fill()
        }
        ctx.restore();continue
      }
      const air=Math.exp(-dt*b.drag)
      b.at.x+=b.x*dt;b.at.z+=b.z*dt;b.at.y+=b.y*dt
      b.x*=air;b.z*=air;b.y-=dt*(b.kind==='dust'?1.35:27)
      if(b.at.y<.04){b.at.y=.04;b.y=Math.abs(b.y)*.34;b.x*=.66;b.z*=.66}
      const [nx,ny]=project(b.at)
      ctx.save();ctx.translate(nx,ny);ctx.globalAlpha=1-u*u
      if(b.kind==='dust'){
        const r=b.size*(6+u*21)
        ctx.globalAlpha=.24*(1-u);ctx.fillStyle=b.color;ctx.scale(1,.53)
        ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill()
      }else if(b.kind==='chip'){
        ctx.rotate(b.rot+b.t*11);ctx.scale(b.size,b.size)
        ctx.fillStyle=b.color;ctx.beginPath();ctx.moveTo(-2,4);ctx.lineTo(-4,-2);ctx.lineTo(4,-4);ctx.lineTo(2,2);ctx.fill()
        ctx.fillStyle='#c4dfec';ctx.fillRect(-3,-3,6,1.7)
      }else{
        const l=Math.min(44,Math.max(2,Math.hypot(nx-x,ny-y)*.029/Math.max(dt,.003)))
        ctx.rotate(Math.atan2(ny-y,nx-x));ctx.globalCompositeOperation='lighter'
        ctx.scale(1,b.size*(1-.76*u))
        ctx.drawImage(glow,-l,-4,l+6,8)
        ctx.fillStyle=b.color;ctx.beginPath();ctx.moveTo(3,0);ctx.lineTo(-2,1.55);ctx.lineTo(-l,0);ctx.lineTo(-2,-1.55);ctx.fill()
        ctx.fillStyle='#fff9dc';ctx.fillRect(-3,-.77,4,1.54)
      }
      ctx.restore()
    }
  }
  function bolt(pos){
    const path=[0]
    for(let i=1;i<34;i++)path.push((path[i-1]*.60+Math.random()*35-17.5))
    labels.push({pos:pos.clone(),path,t:0,d:.52})
    pulse(pos,1.63,0xdb92ff,.11)
    sparks(pos,'#cf93ff',18)
  }
  function project(pos,y=0){
    tmp.copy(pos);tmp.y+=y;tmp.project(camera)
    return [(tmp.x+1)*640,(1-tmp.y)*360]
  }
  function paint(dt,inBattle,time,focus,charge,window,mark){
    ctx.clearRect(0,0,1280,720)
    for(let i=jobs.length-1;i>=0;i--){
      const q=jobs[i],m=q.m,k=Math.min(1,(q.t+=dt)/q.d)
      if(q.cut){
          m.rotation.y=q.angle+(k-.29)*1.59*Math.sign(q.tilt)
          m.scale.setScalar(q.r*(1-.26*(1-k)**4))
        }else if(q.angle!=null){
        m.rotation.y=q.angle+(k-.44)*2.46*Math.sign(q.tilt)
        m.scale.setScalar(q.r*(1.03-.31*(1-k)**3))
      }else m.scale.setScalar(q.r*(1-.89*(1-k)**2))
      m.material.opacity=q.cut?q.alpha*(1-k**1.45):1-k*k
      if(k>=1){scene.remove(m);m.material.dispose();jobs.splice(i,1)}
    }
    if(!inBattle){
      for(let i=0;i<94;i++){
        const k=(i*.736+time*(.14+i%7*.014))%1
        ctx.fillStyle=i%4?'#ffd58d':'#fff'
        ctx.globalAlpha=Math.sin(k*Math.PI)*.84
        ctx.fillRect((i*271.8+time*48+17*Math.sin(i+k*6))%1280,720*(1-k),1+i%4,1+i%2)
      }
      ctx.globalAlpha=1
    }
    particles(dt)
    const occupied=[]
    for(let i=labels.length-1;i>=0;i--){
      const l=labels[i],k=Math.min(1,(l.t+=dt)/l.d)
      const [x,y]=project(l.pos,l.text?1.87:l.path?.15:.95)
      ctx.save();ctx.translate(x,y);ctx.globalAlpha=1-k*k
      if(l.text){
        // Keep a label's lane for its lifetime to avoid jitter during camera kicks.
        if(l.lane==null){
          l.lane=0
          for(const offset of [0,56,-56,112,-112,168,-168]){
            const cx=x+l.shift+offset,cy=y-k*72-10
            if(Math.abs(cx-640)<119&&cy<205)continue
            if(occupied.some(([u,v])=>Math.abs(cx-u)<53&&Math.abs(cy-v)<29))continue
            l.lane=offset;break
          }
        }
        const dx=l.shift+l.lane,dy=-k*72-10
        occupied.push([x+dx,y+dy])
        ctx.translate(dx,dy)
        const pop=1+.18*Math.sin(Math.min(k*5,1)*Math.PI)
        ctx.scale(pop,pop)
        ctx.fillStyle=l.color;ctx.strokeStyle='#1b0e21';ctx.lineWidth=4
        ctx.textAlign='center';ctx.lineJoin='round'
        ctx.font='italic 900 '+(l.big?30:23)+'px Georgia,KaiTi,serif'
        ctx.strokeText(l.text,0,0);ctx.fillText(l.text,0,0)
      }else if(l.path){
        ctx.shadowBlur=14;ctx.shadowColor='#ba22ff';ctx.lineJoin='round'
        for(const [color,w] of [['#8e28fe',10],['#e99cff',5],['white',2.4]]){
          ctx.beginPath();ctx.moveTo(0,0)
          l.path.forEach((dx,i)=>ctx.lineTo(dx,-i*25))
          ctx.lineWidth=w*(1-k);ctx.strokeStyle=color;ctx.stroke()
          ctx.beginPath()
          for(const n of [3,8,14,21,28]){
            ctx.moveTo(l.path[n],-n*25)
            for(let j=1;j<=4;j++)ctx.lineTo(l.path[n+j]*.6+j*(n%2?14:-13),-n*25-j*12)
          }
          ctx.lineWidth=w*.31*(1-k);ctx.stroke()
        }
      }
      ctx.restore()
      if(k>=1)labels.splice(i,1)
    }
    if(mark){
      const [x,y]=project(mark,2.4)
      ctx.fillStyle='#ffbe47';ctx.beginPath();ctx.moveTo(x-9,y-7);ctx.lineTo(x,y+4);ctx.lineTo(x+9,y-7);ctx.fill()
    }
    if(charge||window){
      const [x,y]=project(focus,1.1)
      ctx.save();ctx.translate(x,y);ctx.shadowColor='#f38d13';ctx.shadowBlur=9
      function arc(radius,color,amount=1){
        ctx.lineWidth=4;ctx.strokeStyle=color;ctx.beginPath()
        ctx.arc(0,0,radius,-TAU/4,amount*TAU-TAU/4);ctx.stroke()
      }
      arc(64,'#fff9cb88')
      if(charge)arc(64,'#ffca42',charge)
      else arc(64+Math.max(0,window-.28)*86,window<=.46?'#fff492':'#f2aa44')
      ctx.restore()
    }
  }
  function indicators(foes){
    for(const f of foes){
      const [x,y]=project(f.pos,1)
      if(x>12&&x<1268&&y>0&&y<720)continue
      const dx=x-640,dy=y-360,k=Math.min(594/Math.abs(dx),260/Math.abs(dy))
      ctx.save();ctx.translate(640+dx*k,360+dy*k);ctx.rotate(Math.atan2(dy,dx))
      ctx.fillStyle=f.boss?'#fc96ff':'#ffa66a';ctx.strokeStyle='#531d22';ctx.lineWidth=2
      ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-9,9);ctx.lineTo(-5,0);ctx.lineTo(-9,-9);ctx.closePath()
      ctx.fill();ctx.stroke();ctx.restore()
    }
  }
  // One directional cue per beat, even if a whole formation is about to strike.
  function alert(player,source,remaining,reverse,perfect){
    if(!source)return
    const [x,y]=project(player,1.1),[sx,sy]=project(source,1.1)
    const color=reverse?'#90f4ff':perfect?'#ffe19a':'#ff6b45'
    const a=Math.atan2(sy-y,sx-x)
    ctx.save()
    ctx.translate(x,y);ctx.rotate(a)
    ctx.lineCap='round'
    ctx.shadowColor='#160b0b';ctx.shadowBlur=4
    const radius=reverse?85:74+remaining*22
    for(const pass of [0,1]){
      ctx.strokeStyle=pass?color:'#1c0b09cd'
      ctx.lineWidth=pass?3:7
      ctx.beginPath();ctx.arc(0,0,radius,-.68,.68);ctx.stroke()
      ctx.beginPath();ctx.moveTo(radius+14,-10);ctx.lineTo(radius+4,0);ctx.lineTo(radius+14,10);ctx.stroke()
    }
    ctx.strokeStyle='#fff9df'
    ctx.lineWidth=2;ctx.beginPath()
    ctx.arc(0,0,radius-6,-.68*remaining,.68*remaining);ctx.stroke()
    if(reverse){
      ctx.rotate(-a)
      ctx.translate(sx-x,sy-y)
      ctx.strokeStyle=color;ctx.lineWidth=3
      ctx.shadowColor='#038faa';ctx.shadowBlur=9
      for(let j=0;j<4;j++){
        ctx.rotate(Math.PI/2);ctx.beginPath()
        ctx.moveTo(24,-8);ctx.lineTo(32,0);ctx.lineTo(24,8);ctx.stroke()
      }
    }
    ctx.restore()
  }
  return {slice,alert,pulse,slash,sparks,bolt,clear,paint,tag,dust,impact,fracture,indicators}
}
