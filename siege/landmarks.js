// Local detail for the part of each battlefield visible from the combat camera.
import {battles} from './route'
export function landmarks(T,scene,paint){
  const tau=2*Math.PI,props=[],lights=[]
  let seed=358
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const glowMap=paint(96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48)
    g.addColorStop(0,'#fff');g.addColorStop(.25,'#ffffff88');g.addColorStop(1,'#fff0')
    c.fillStyle=g;c.fillRect(0,0,96,96)
  })
  function ground(n,c,w,h){
    c.translate(w/2,h/2);c.scale(w/24,h/16)
    function wash(x,y,r,col,scale=1){
      c.save();c.translate(x,y);c.scale(1,scale)
      const g=c.createRadialGradient(0,0,0,0,0,r)
      g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
      c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()
    }
    function line(coords,col,width){
      c.strokeStyle=col;c.lineWidth=width;c.beginPath()
      for(let j=0;j<coords.length;j+=2)c.lineTo(coords[j],coords[j+1])
      c.stroke()
    }
    function leaf(x,z,a,len,col){
      c.save();c.translate(x,z);c.rotate(a);c.scale(len,len)
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.48,-.28,1,.1)
      c.quadraticCurveTo(.49,.13,0,0);c.fillStyle=col;c.fill();c.restore()
    }
    const bridge=n===2||n===6,hot=n===7,grove=n===5
    const ink=n===10?'#d3b3ff':n===6?'#7cd6d9':'#f7c36b'
    // Silk runner with woven borders, broken diamond motifs and a weathered nap.
    if([2,3,4,6,8].includes(n)){
      c.save()
      if(n!==2&&n!==6)c.rotate(Math.PI/2)
      const r=bridge?1.84:2.54
      c.fillStyle=n===6?'#102841bd':n===8?'#903516b5':'#640f20ad'
      c.fillRect(-10,-r,20,2*r)
      for(const s of [-1,1]){
        for(const d of [.04,.15,.44,.52])line([-10,s*(r-d),10,s*(r-d)],ink+'ab',d===.15?.052:.024)
        for(let i=-10;i<10;i+=.5){
          const y=s*(r-.30)
          line([i,y,i+.25,y-.12,i+.5,y,i+.25,y+.12,i,y],ink+'ad',.032)
        }
      }
      for(let j=0;j<3600;j++){
        c.fillStyle=rand()<.5?'#160f1d24':'#ffb87610'
        c.fillRect(rand()*20-10,(rand()*2-1)*r,rand()*.56,.01+rand()*.035)
      }
      for(let x=-8;x<9;x+=4){
        c.save();c.translate(x,0)
        for(let i=0;i<8;i++){
          c.rotate(tau/8)
          line([0,.19,-.25,.67,0,1.15,.25,.67,0,.19],ink+'64',.03)
          leaf(0,.47,1.57,.48,ink+'55')
        }
        c.restore()
      }
      c.restore()
    }
    if(n===9||n===10||n===8){
      c.save()
      const r=n===10?5.24:n===8?3.55:4.43
      wash(0,0,r*1.4,n===8?'#ff7a222f':'#26143b70')
      for(const d of [r-.61,r-.48,r,r+.1,r+.44]){
        c.beginPath();c.arc(0,0,d,0,tau);c.lineWidth=d===r?.07:.031
        c.strokeStyle=ink+'ac';c.stroke()
      }
      for(let j=0;j<64;j++){
        c.rotate(tau/64)
        line([0,r+.15,0,r+(j%4?.26:.43)],ink+'bd',.043)
        if(j%4===0){
          line([-.4,r-.24,0,r-.42,.4,r-.24,0,r-.07,-.4,r-.24],ink+'dd',.04)
          if(n===10)line([-.12,r-.72,0,r-1.88,.12,r-.72],ink+'87',.042)
        }
      }
      c.restore()
    }
    if(hot||n===9){
      // Branching fissures become sparse and thin towards the centre.
      function vein(x,y,a,len,width){
        const points=[x,y]
        for(let j=0;j<9;j++){
          const b=a+(rand()-.5)*1.63
          x+=Math.cos(b)*len/9;y+=Math.sin(b)*len/9
          points.push(x,y)
          if(j===4&&width>.052)vein(x,y,b+(rand()<.5?1:-1),len*.47,width*.45)
        }
        for(let k=0;k<9;k++){
          const size=width*(.38+.62*Math.sin(k*.48+.15)**2)*(k===8?.36:1)
          const seg=points.slice(k*2,k*2+4)
          line(seg,'#150f21c9',size*2.65)
          line(seg,hot?'#ff4816b8':'#665cc6bb',size*1.52)
          line(seg,hot?'#ffbb54':'#c59ffe',size*.48)
          if(k%2===1)wash(seg[0],seg[1],.59,hot?'#ff5a1857':'#8144fd5c')
        }
      }
      for(let j=0;j<13;j++){
        const a=(j+.66*Math.sin(j*5))*tau/13
        const x=Math.cos(a)*8.25,y=Math.sin(a)*6.8
        wash(x,y,4,hot?'#ff42178b':'#754bdb6a')
        vein(x,y,a+Math.PI,2.3+rand()*3,.039+rand()*.061)
      }
    }
    if(n===1){
      for(let j=-1;j<=1;j+=2){
        for(let k=0;k<92;k++){
          let x=k*.22-10,y=j*(2.36+.34*Math.sin(x*.67))
          for(let d=0;d<2;d++)line([x,y+d*.19,x+.21,y+d*.19+.05*Math.cos(x*.67)*j],'#28284266',.064)
        }
      }
    }
    for(const side of [-1,1]){
      const x=side*6.52,z=bridge?-5.55:-5.94
      wash(x,z,5,'#0c1529a9',.63)
      wash(x,z+1.01,2.32,n===9||n===10?'#b68aff88':grove?'#8bffc355':'#ff913566')
      if(!bridge)wash(x,5.65,3.6,'#101932b5')
      if(grove||n===1){
        for(let j=0;j<22;j++){
          const u=x+(rand()-.5)*6,v=z+rand()*1.8
          const m=grove?4:2
          line([u,v,u-m,v+m*1.42],'#081c3436',.07+rand()*.1)
          for(let i=0;i<16;i++){
            const t=rand()
            leaf(u-m*t,v+m*1.42*t,rand()*3,.25+rand()*.88,grove?'#06193336':'#06193321')
          }
        }
      }
    }
    for(let i=0;i<480;i++){
      const x=rand()*22-11,y=rand()*14-7
      if(bridge&&Math.abs(y)>5.18||x*x+y*y<14&&rand()<.92)continue
      const col=(grove?['#cded76','#369377','#8cc955']:n>=9?['#b48ae4','#675793','#d8ceff']:hot?['#fc8c33','#311626','#190e15']:['#bb3722','#eb883e','#662133'])[i%3]
      leaf(x,y,rand()*tau,(grove?.52:.28)*rand()+.06,col+'99')
    }
    c.globalCompositeOperation='destination-in'
    for(let dir=0;dir<2;dir++){
      const r=dir?8:bridge?9:12
      const g=c.createLinearGradient(dir?0:-r,dir?-r:0,dir?0:r,dir?r:0)
      for(const t of [0,.12,.88,1])g.addColorStop(t,t===0||t===1?'#0000':'#000')
      c.fillStyle=g;c.fillRect(-12,-8,24,16)
    }
  }
  const shapes=[new T.BoxGeometry().toNonIndexed(),new T.IcosahedronGeometry(1,0),new T.CylinderGeometry(.86,1,1,8).toNonIndexed(),new T.ConeGeometry(1,1,8).toNonIndexed()]
  function cluster(n,x,z,s){
    const v=[],cols=[],col=new T.Color(),tmp=new T.Vector3()
    function part(u,y,d,w,h,l,color,shape=0,a=0){
      const g=shapes[shape].attributes.position
      col.set(color)
      const ca=Math.cos(a),sa=Math.sin(a)
      for(let i=0;i<g.count;i++){
        tmp.fromBufferAttribute(g,s>0?i:i+2-2*(i%3))
        v.push(s*(u+tmp.x*w*ca-tmp.y*h*sa),y+tmp.x*w*sa+tmp.y*h*ca,d+tmp.z*l)
        cols.push(col.r,col.g,col.b)
      }
    }
    const cool=n>=9,hot=n===7,grove=n===5,ice=n<=4
    const stone=cool?0x292341:hot?0x301922:grove?0x163634:0x27354d
    const gold=0xb67e40,light=cool?0xb890ff:grove?0x95ffc8:0xffb337
    const bridge=n===2||n===6
    if(!bridge){
      for(let i=0;i<11;i++){
        const u=rand()*3-1.5,d=rand()*1.46-.73,r=rand()*.63+.25
        part(u,.05,d,r,r*.72,r*.75,stone,1,rand()*.55)
        if(ice)part(u,r*.41,d,r*.85,.15,r*.68,0xb0cce4,1,rand()*.24)
      }
      if(n===1){
        for(let i=0;i<2;i++){
          const u=i*1.29-.18
          for(let j=0;j<4;j++){
            const r=(1.31-.24*j)*(i?.92:1),y=.82+j*.61+i*.4
            part(u,y,-.45,r,1.47,r,0x14303b,3,.09)
            part(u,y+.23,-.45,r*.79,1.17,r*.79,0x9bbad5,3,.09)
          }
        }
      }else if(grove){
        for(let j=0;j<8;j++){
          const a=(rand()-.5)*.42,u=rand()*3-1.37
          for(let k=0;k<6;k++){
            const y=.5+k*.88,b=u-a*y
            part(b,y,-.6,.082,.91,.08,j%2?0x2c7551:0x164437,2,a)
            part(b,y+.39,-.6,.1,.054,.1,0x88a25c,2,a)
            for(let i=0;i<3;i++)part(b+rand()-.5,y+.14,rand()-.67,.22+rand()*.53,.079,.14,[0x417d3a,0x236346,0x7ba44a][i],1,rand()*1.8-.9)
          }
        }
      }else if(hot||n===9){
        for(let j=0;j<6;j++){
          const u=j*.59-1.35,h=1.58+rand()*1.92,a=u*.39
          if(hot){
            part(u,h*.29,-.4,.86,h,.91,stone,3,-a)
            part(u,.61,.15,.12,h*.59,.1,0xff3d0a,3,-a)
          }else{
            part(u,h*.42,-.4,.23,h*.84,.079,0x9293ab,0,-a)
            part(u,h*.42,-.34,.034,h*.8,.025,0xd0acff,0,-a)
            const b=u+Math.sin(a)*h*.42,y=h*.42*(1+Math.cos(a))
            part(b,y,-.4,.82,.11,.19,gold,0,-a)
            part(b+Math.sin(a)*.31,y+.3,-.4,.107,.6,.11,stone,0,-a)
          }
        }
      }else{
        for(const u of [-.13,1.29]){
          part(u,1.64,-.21,.22,3.28,.22,0x79242b,2)
          for(const y of [.35,2.5,3.1])part(u,y,-.21,.28,.15,.28,gold,2)
        }
        for(let j=0;j<5;j++)part(.58,3.26+j*.14,-.2,3.44-j*.36,.2,1.93-j*.29,stone)
        part(.58,3.15,-.2,3.56,.09,1.97,gold)
        for(let j=0;j<3;j++){
          const u=.2+j*.38
          part(u,1.94,-.2,.38,1.84,.11,n===10?0x383264:0x921422)
          part(u,1.14,-.12,.38,.066,.06,gold)
        }
        part(.58,2,-.11,.63,.63,.03,gold,0,.785)
        part(.58,2,-.08,.49,.49,.03,stone,0,.785)
      }
    }
    const u=bridge?0:-1.24,d=bridge?0:.72
    part(u,.58,d,.17,1.18,.17,stone,2)
    for(const [y,r] of [[.12,.5],[.3,.33],[.98,.34],[1.09,.46],[1.81,.39]])part(u,y,d,r,.14,r,stone,2)
    part(u,1.42,d,.29,.64,.29,light,2)
    for(const k of [-1,1])part(u+k*.21,1.43,d+.21,.05,.64,.05,stone)
    part(u,1.95,d,.59,.44,.59,ice?0xbdcfe3:stone,3)
    part(u,2.23,d,.105,.16,.105,gold,1)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
    g.computeVertexNormals()
    const obj=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}))
    obj.position.set(x,0,z);scene.add(obj);props.push(obj)
    const lamp=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:light,depthWrite:false,blending:T.AdditiveBlending}))
    lamp.position.set(s*u,1.46,d+.36);obj.add(lamp);lights.push(lamp)
  }
  battles.forEach(({x,z},i)=>{
    const n=i+1,bridge=n===2||n===6
    const tex=paint(1152,768,(c,w,h)=>{
      ground(n,c,w,h)
      if(n===8)c.clearRect(-12,-8,24,1)
      if(bridge){c.clearRect(-12,-8,24,2.6);c.clearRect(-12,5.4,24,2.6)}
    })
    const mesh=new T.Mesh(new T.PlaneGeometry(24,16),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
    mesh.position.set(x,bridge?.026:.014,z);mesh.rotation.x=-Math.PI/2
    mesh.renderOrder=-4;scene.add(mesh)
    for(const s of [-1,1])cluster(n,x+s*6.52,z-(bridge?5.58:5.45),s)
  })
  return (time,p,foes)=>{
    for(const o of props){
      const {x,z}=o.position
      o.visible=Math.abs(x-p.x)<25
      if(!o.visible)continue
      function shade(q){
        const dz=q.z-z
        if(dz>1.7||dz< -5)return 1
        return T.MathUtils.smoothstep(Math.max(Math.abs(q.x-x),Math.abs(dz+1.5)-1),1.45,2.9)
      }
      let f=shade(p)
      for(const enemy of foes)f=Math.min(f,shade(enemy.pos))
      const alpha=.13+.87*f
      if(o.material.transparent!==(alpha<1)){
        o.material.transparent=alpha<1;o.material.depthWrite=alpha===1;o.material.needsUpdate=true
      }
      o.material.opacity=alpha;o.children[0].material.opacity=alpha
    }
    lights.forEach((l,i)=>l.scale.setScalar(2.8+.17*Math.sin(time*5+i)))
  }
}
