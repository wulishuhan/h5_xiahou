import {branches} from './route'

// Leave the real openings clear in the old walls and cliff decorations.
export function atGate(x,z,pad){
  return branches.some(b=>Math.abs(z-b.sign*b.base)<5.2&&b.gates.some(([l,r])=>x>=l-pad&&x<=r+pad))
}

// Split at neighbouring corners and omit internal edges, including loop junctions.
function shoreline({rects,sign,base},emit){
  for(const [l,r,t,b] of rects){
    for(const [x,z,dx,dz,len,nx,nz] of [
      [l,t,1,0,r-l,0,-1],[l,b,1,0,r-l,0,1],[l,t,0,1,b-t,-1,0],[r,t,0,1,b-t,1,0]
    ]){
      if(nz===-sign&&Math.abs(z-sign*base)<.01)continue
      const cuts=[0,len]
      for(const [a,c,u,v] of rects)for(const d of dx?[a-x,c-x]:[u-z,v-z])if(d>0&&d<len)cuts.push(d)
      cuts.sort((a,b)=>a-b)
      for(let i=1;i<cuts.length;i++){
        const d=cuts[i]-cuts[i-1],mid=cuts[i]-.5*d
        if(d<.01)continue
        const X=x+dx*mid+.02*nx,Z=z+dz*mid+.02*nz
        if(rects.some(([a,c,u,v])=>X>=a&&X<=c&&Z>=u&&Z<=v))continue
        emit(x+dx*cuts[i-1],z+dz*cuts[i-1],dx,dz,d,nx,nz)
      }
    }
  }
}

export function sideLands({T,scene,paint,maps,part,ball,light,pine,tower,rnd}){
  const slate=0x15253c,brass=0xe5b05f
  const oct=new T.CylinderGeometry(.92,1,1,8).toNonIndexed()
  const roof=new T.ConeGeometry(1,1,6).toNonIndexed()
  function beacon(x,z,col){
    for(const [y,r,h,c] of [[.09,.6,.25,slate],[.28,.46,.14,brass],[.74,.26,.85,slate],[1.13,.48,.16,brass],[1.3,.55,.16,slate],[2.14,.56,.14,brass]]){
      part(x,y,z,r,h,r,c,0,oct)
    }
    part(x,1.7,z,.36,.77,.36,col,0,oct,light)
    for(const s of [-1,1])for(const k of [-1,1])part(x+s*.28,1.7,z+k*.28,.075,.8,.075,slate)
    part(x,2.48,z,.82,.68,.82,slate,0,roof)
    part(x,2.86,z,.13,.23,.13,brass,0,ball)
  }
  for(const br of branches){
    const {x,sign,base,rects,gates,secret}=br
    const hot=x>=168&&x<226,violet=x>=226&&x<258,snow=x<110
    const tint=hot?0xff976b:violet?0xb7a2f9:snow&&sign<0?0xadcdf9:0x78b7b1
    const fire=hot?0xffbe5d:violet?0xdeaeff:sign<0?0x86ffff:0xffcd70
    const ink='#'+fire.toString(16)
    const left=Math.min(...rects.map(q=>q[0])),right=Math.max(...rects.map(q=>q[1]))
    const top=Math.min(...rects.map(q=>q[2])),bottom=Math.max(...rects.map(q=>q[3]))
    const w=right-left,h=bottom-top
    // One continuous projection across the whole fork, including its turns.
    const points=[],uv=[]
    for(const [l,r,t,b] of rects){
      part((l+r)/2,-2.12,(t+b)/2,r-l,4.19,b-t,slate)
      for(const [X,Z] of [[l,t],[l,b],[r,b],[l,t],[r,b],[r,t]]){
        points.push(X,.004,Z);uv.push((X-left)/w,(bottom-Z)/h)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({map:maps[snow&&sign<0?0:1],color:tint})))
    const tex=paint(768,768,c=>{
      c.scale(768/w,768/h);c.translate(-left,-top)
      function wash(X,Z,r,col){
        const g=c.createRadialGradient(X,Z,0,X,Z,r)
        g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
        c.fillStyle=g;c.fillRect(X-r,Z-r,2*r,2*r)
      }
      shoreline(br,(X,Z,dx,dz,len,nx,nz)=>{
        const n=Math.ceil(len/1.6)
        for(let i=0;i<n;i++){
          const m=(i+.5)*len/n,u=X+dx*m,v=Z+dz*m
          wash(u,v,2.4,'#051329a0')
          part(u+nx*.26,-1.59,v+nz*.26,1.16,2.02,1.12,0x294157,rnd()*.35,ball)
          part(u+nx*.26,-.07,v+nz*.26,1,.25+rnd()*.36,.94,tint,rnd()*.15,ball)
          if(i%5===2&&nz!==1){
            if(snow)pine(u+nx*1.15,v+nz*1.15,2.7+rnd()*2.8)
            else if(hot||violet){
              for(const s of [-1,1])part(u+.44*s,1,v+.5*nz,.56,3+rnd()*2,.63,slate,s*.25,roof)
              part(u,1.1,v+.5*nz,.11,2.6,.11,fire,0,roof,light)
            }else beacon(u+nx*.3,v+nz*.3,fire)
          }
        }
      })
      for(const [a,b] of gates){
        for(const u of [a-.34,b+.34]){
          beacon(u,sign*(base+.31),fire)
          wash(u,sign*(base+.4),3,ink+'8c')
        }
        c.save();c.translate((a+b)/2,sign*base);c.scale(1,sign)
        for(let j=0;j<3;j++){
          c.strokeStyle=ink+['cd','99','66'][j];c.lineWidth=.11
          c.beginPath();c.moveTo(-1,.56+j*.56);c.lineTo(0,1+j*.56);c.lineTo(1,.56+j*.56);c.stroke()
        }
        c.restore()
      }
      for(let j=0;j<620;j++){
        c.save();c.translate(left+rnd()*w,top+rnd()*h);c.rotate(rnd()*6.28)
        c.fillStyle=j%3?ink+'46':'#2315286f'
        c.beginPath();c.ellipse(0,0,.04+rnd()*.14,.034,0,0,6.29);c.fill();c.restore()
      }
      const [sx,sz]=secret
      wash(sx,sz,4,'#06122ac9')
      c.translate(sx,sz)
      for(const r of [1.64,1.84,2.4,2.52]){
        c.strokeStyle=ink+'b0';c.lineWidth=.038;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()
      }
      for(let j=0;j<16;j++){
        c.rotate(Math.PI/8)
        c.strokeStyle='#ffd790c8';c.lineWidth=.046;c.beginPath()
        c.moveTo(0,1.84);c.lineTo(-.34,2.12);c.lineTo(0,2.4);c.lineTo(.34,2.12);c.closePath();c.stroke()
        c.fillStyle=ink+'63';c.beginPath();c.moveTo(0,1.65)
        c.quadraticCurveTo(-.39,1.27,0,.5);c.quadraticCurveTo(.39,1.27,0,1.65);c.fill()
      }
    })
    const overlay=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
    overlay.position.y=.011;overlay.renderOrder=-4;scene.add(overlay)
    if(sign<0){
      const far=rects.find(r=>r[2]===top)
      const mid=(far[0]+far[1])/2
      part(mid,-2.21,top-2.9,9,4.45,5.6,slate)
      tower(mid,0,top-2.9,6,2.98)
      if(!snow)tower(mid,4.42,top-2.9,3,1.82)
    }
  }
}
