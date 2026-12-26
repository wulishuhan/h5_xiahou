// Local detail for the part of each battlefield visible from the combat camera.
import {battles} from './route'
import {snowPine,snowWash} from './snow-grove'
import {jadeFloor,jadeShrine} from './jade-court'
import sources from './art/nature.json'
export function landmarks(T,scene,paint){
  const tau=2*Math.PI,props=[],lights=[]
  const library=new Map()
  function model(key){
    if(library.has(key))return library.get(key)
    const [ox,oz,vertices,indices]=sources[key]
    const buffer=atob(vertices),faces=atob(indices),points=[],rgb=new T.Color()
    for(let j=0;j<faces.length;j+=2){
      const i=(faces.charCodeAt(j)+256*faces.charCodeAt(j+1))*6
      const y=buffer.charCodeAt(i+1)/255
      rgb.setRGB(buffer.charCodeAt(i+3)/255,buffer.charCodeAt(i+4)/255,buffer.charCodeAt(i+5)/255,T.SRGBColorSpace)
      rgb.multiplyScalar(.42+.52*y)
      points.push([ox+buffer.charCodeAt(i)/255,y,oz+buffer.charCodeAt(i+2)/255,rgb.r,rgb.g,rgb.b])
    }
    library.set(key,points)
    return points
  }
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
    const ink=n===10?'#ecc88b':n===6?'#7cd6d9':'#f7c36b'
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
    if(n===10)jadeFloor(c,wash,line)
    if(n===9||n===8){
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
      const x=side*(bridge?6.52:6.22),z=bridge?-5.55:-4.18-side*.37
      wash(x,z,5,'#0c1529a9',.63)
      wash(x,z+1.01,2.32,n===10?'#ffab457d':n===9?'#b68aff88':grove?'#8bffc355':'#ff913566')
      if(!bridge){
        wash(x+side*.75,z+1.31,2.17,'#090c1cda',.53)
        wash(x+side*.38,3.96,3.24,'#101932bb',.65)
        wash(x+side*.38,4.07,1.73,'#090c1ccd',.53)
      }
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
      const col=(grove?['#cded76','#369377','#8cc955']:n===10?['#527575','#c39453','#fee8a1']:n===9?['#b48ae4','#675793','#d8ceff']:hot?['#fc8c33','#311626','#190e15']:['#bb3722','#eb883e','#662133'])[i%3]
      leaf(x,y,rand()*tau,(grove?.52:.28)*rand()+.06,col+'99')
    }
    if(n===1)snowWash(c)
    c.globalCompositeOperation='destination-in'
    for(let dir=0;dir<2;dir++){
      const r=dir?8:bridge?9:12
      const g=c.createLinearGradient(dir?0:-r,dir?-r:0,dir?0:r,dir?r:0)
      for(const t of [0,.12,.88,1])g.addColorStop(t,t===0||t===1?'#0000':'#000')
      c.fillStyle=g;c.fillRect(-12,-8,24,16)
    }
  }
  const shapes=[new T.BoxGeometry().toNonIndexed(),new T.IcosahedronGeometry(1,0),new T.CylinderGeometry(.86,1,1,8).toNonIndexed(),new T.ConeGeometry(1,1,8).toNonIndexed()]
  function cluster(n,x,z,s,near=false){
    const v=[],cols=[],col=new T.Color(),tmp=new T.Vector3()
    // Merge props with the lamp so they fade together and share a single draw call.
    function prop(key,u,d,size,angle=0,tint=0xffffff,y=-.09){
      const a=Math.cos(angle)*size,b=Math.sin(angle)*size
      const points=model(key)
      col.set(tint)
      for(let j=0;j<points.length;j++){
        const [px,py,pz,r,g,h]=points[s>0?j:j+2-2*(j%3)]
        v.push(s*(u+a*px+b*pz),y+size*py,d+a*pz-b*px)
        cols.push(r*col.r,g*col.g,h*col.b)
      }
    }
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
    const stone=n===10?0x142d35:cool?0x292341:hot?0x301922:grove?0x163634:0x27354d
    const gold=0xb67e40,light=n===10?0xffc465:cool?0xb890ff:grove?0x95ffc8:0xffb337
    const bridge=n===2||n===6
    if(n===10){
      jadeShrine(part,prop,near)
    }else if(near){
      const autumn=n===3||n===4,temple=n===8||n===10
      const colour=ice?0xbdd2f3:hot?0x633936:grove?0x779d91:0x9a85b2
      if(!grove&&(s<0||temple)){
        if(n===10||n===9)prop('statue_columnDamaged',.61,.27,1.96+.23*s,n*.77,colour)
        if(temple||autumn){
          for(let k=0;k<7;k++){
            const a=k*2.4
            prop(temple?'flower_purpleA':'flower_redA',.61+.5*Math.sin(a),.27+.43*Math.cos(a),.42+k*.044,a,0xffc6bf)
          }
        }
      }else if(n===3){
        prop('log_stack',.3,0,2.12,1.22)
      }else if(n===9){
        prop('statue_columnDamaged',.47,.29,2.52,.48,colour)
      }
      prop('rock_tallF',.58,-.42,1.39+s*.22,.45*n,colour)
      if(!hot){
        prop('plant_bushDetailed',-.34,.56,1.69,s*.7,grove?0x70eea5:colour)
        prop('grass_leafsLarge',-.66,-.05,1.12,n,colour)
      }
      if(n===1){
        part(.53,1.07+s*.19,-.42,.44,.13,.4,0xc3d9fa,1)
        // A low plum branch frames the foreground while leaving the lane open.
        for(let k=0;k<5;k++){
          const u=.8+k*.31,y=.29+.29*k
          part(u,y,.38,.115-k*.013,.61,.105,0x392434,2,-.61)
          const branch=k%2?-.68:.55
          part(u+branch*.44,y+.24,.38,.046,.77,.05,0x432634,2,-branch)
          for(let j=0;j<7;j++){
            const a=j*2.4+k
            part(u+branch*.8+.26*Math.sin(a),y+.46+.15*Math.cos(a),.38+.19*Math.cos(j*3.3),
              .11,.093,.094,j%3?0xca283e:0xff8c92,1)
          }
        }
        part(1.47,1.36,.38,.044,1.24,.04,gold,2)
        part(1.47,.94,.38,.21,.3,.21,0xe9351e,2)
        for(const h of [.77,1.1])part(1.47,h,.38,.16,.056,.16,gold,2)
        part(1.47,.63,.38,.032,.24,.032,0xff5826,2)
      }
      if(grove||temple){
        for(let j=0;j<6;j++)prop(n===8?'flower_redA':'flower_purpleA',-.88+.22*j,.34*Math.sin(j*2),.37+.18*Math.cos(j),j)
      }
    }else if(!bridge){
      for(let i=0;i<11;i++){
        const u=rand()*3-1.5,d=rand()*1.46-.73,r=rand()*.63+.25
        part(u,.05,d,r,r*.72,r*.75,stone,1,rand()*.55)
        if(ice)part(u,r*.41,d,r*.85,.15,r*.68,0xb0cce4,1,rand()*.24)
      }
      if(n===1){
        snowPine(T,v,cols,s*1.1,-.76,4.35+s*.34,713+s*41)
        snowPine(T,v,cols,-s*.25,.22,2.64-s*.26,451+s*13,4)
        if(s<0)prop('log_stack',1.26,1.28,1.87,.38)
      }else if(n===3){
        prop('tent_smallClosed',.68,-.24,3.86,-.38,0xffb091)
        prop('log_stack',-.01,1.5,1.84,1.21)
        prop('tree_detailed_fall',2.5,-.5,4.25,.69,0xff9061)
      }else if(grove){
        prop('plant_bushDetailed',.98,.81,2.45,-.27,0x8cebc7)
        prop('grass_leafsLarge',-.41,1.29,1.96,.7)
        for(let j=0;j<5;j++)prop('flower_purpleA',.65+j*.32,1.65+.23*Math.sin(j*3.8),.55+.13*Math.cos(j),j)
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
        prop(hot?'tree_tall_dead':'tree_thin_dead',1.31,-.82,4.9,.6,hot?0xc17555:0xb0a1e8)
        prop(hot?'rock_tallF':'statue_columnDamaged',1.67,.29,2.31,.42,hot?0x73362d:0x9587bc)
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
      }else if(n===8){
        prop('tree_detailed_sakura',.38,.18,4.95,s*.47,0xffb19d)
        prop('plant_bushDetailed',1.54,.8,2.26,.41,0xa89764)
        for(let j=0;j<5;j++)prop('flower_redA',j*.33,1.31+.19*Math.cos(j*2),.68+.19*Math.sin(j),j)
      }else{
        prop(n===4?'tree_detailed_fall':'tree_detailed_sakura',2.12,.41,4.54,s*.33,n===4?0xfb7a47:0xc4a2ff)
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
    if(n===6)prop('canoe',-2.65,-2.37,5.5,1.22,0xe4bda7,-2.94)
    const u=bridge?0:-1.24,d=bridge?0:.72
    if(!near){
      part(u,.58,d,.17,1.18,.17,stone,2)
      for(const [y,r] of [[.12,.5],[.3,.33],[.98,.34],[1.09,.46],[1.81,.39]])part(u,y,d,r,.14,r,stone,2)
      part(u,1.42,d,.29,.64,.29,light,2)
      for(const k of [-1,1])part(u+k*.21,1.43,d+.21,.05,.64,.05,stone)
      part(u,1.95,d,.59,.44,.59,ice?0xbdcfe3:stone,3)
      part(u,2.23,d,.105,.16,.105,gold,1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
    g.computeVertexNormals()
    const obj=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}))
    obj.position.set(x,0,z);scene.add(obj);props.push(obj)
    if(near)return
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
    for(const s of [-1,1])cluster(n,x+s*(bridge?6.52:6.22),z-(bridge?5.58:4.18+s*.37),s)
    if(!bridge)for(const s of [-1,1])cluster(n,x+s*6.6,z+3.96,s,true)
  })
  return (time,p,foes)=>{
    for(const o of props){
      const {x,z}=o.position
      o.visible=Math.abs(x-p.x)<25
      if(!o.visible)continue
      function shade(q){
        const dz=q.z-z
        if(dz>1.7||dz< -5)return 1
        const dx=Math.abs(q.x-x)
        return T.MathUtils.smoothstep(Math.hypot(dx,Math.max(0,Math.abs(dz+1.12)-.86)),1.05,2.08)
      }
      let f=shade(p)
      for(const enemy of foes)f=Math.min(f,shade(enemy.pos))
      const alpha=.13+.87*f
      if(o.material.transparent!==(alpha<1)){
        o.material.transparent=alpha<1;o.material.depthWrite=alpha===1;o.material.needsUpdate=true
      }
      o.material.opacity=alpha
      if(o.children.length)o.children[0].material.opacity=alpha
    }
    lights.forEach((l,i)=>l.scale.setScalar(2.8+.17*Math.sin(time*5+i)))
  }
}
