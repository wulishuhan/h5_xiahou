import {prepareArmour} from './general'
// One shared vertex-coloured geometry per articulated part and enemy class.
const cache = new Map()

function sculpt(T, type) {
  const sentinel=type==='sentinel', king = type === 'boss'||sentinel, swift = type === 'runner'
  const iron = king ? 0x47346b : swift ? 0x30505a : 0x364056
  const trim = king ? 0xffbe57 : swift ? 0x96cfc4 : 0xb79358
  const dark = 0x151529, cloth = sentinel?0x992122:king ? 0x841552 : swift ? 0x117069 : 0x772c38
  const steel = 0xbcd7e2, bone = 0xd9cab0, jade = 0x42ffca
  const silver=[0xe2f1ec,0xa6c5c9,0x7595a0,0xfafff3]
  const parts = {}
  let xyz = [], rgb = []
  function part(name) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.computeVertexNormals()
    parts[name] = g
    xyz = []; rgb = []
  }
  function shape(g,c,x,y,z,rz=0,rx=0) {
    g.rotateX(rx).rotateZ(rz).translate(x,y,z)
    const col = new T.Color(c)
    const a = g.attributes.position
    for(let i=0; i<(g.index?.count ?? a.count); i++){
      const j = g.index ? g.index.getX(i) : i
      xyz.push(a.getX(j),a.getY(j),a.getZ(j))
      rgb.push(col.r,col.g,col.b)
    }
  }
  const box = (c,x,y,z,w,h,d,...r)=>shape(new T.BoxGeometry(w,h,d),c,x,y,z,...r)
  const ring = (c,x,y,z,t,b,h,...r)=>shape(new T.CylinderGeometry(t,b,h,8).scale(1,1,.79),c,x,y,z,...r)
  const gem = (c,x,y,z,w,h,d)=>shape(new T.OctahedronGeometry().scale(w,h,d),c,x,y,z)
  // Compact tapered curved strips, baked once into the class mesh.
  function lock(color,width,points,segments=6){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const g=new T.TubeGeometry(path,segments,width,5,false)
    const a=g.attributes.position,q=new T.Vector3()
    for(let j=0;j<=segments;j++){
      const t=j/segments,center=path.getPointAt(t)
      for(let i=j*6;i<j*6+6;i++){
        q.fromBufferAttribute(a,i).lerp(center,.998*t*t)
        a.setXYZ(i,q.x,q.y,q.z)
      }
    }
    shape(g,color,0,0,0)
  }
  ring(dark,0,.99,0,.32,.23,.64)
  ring(cloth,0,.68,0,.22,.36,.37)
  for(let j=0;j<3;j++){
    const r = .27+j*.038
    ring(iron,0,.93+j*.133,0,r,r+.025,.14)
    ring(trim,0,.87+j*.133,0,r+.026,r+.026,.023)
    for(const s of [-1,1]) box(iron,.153*s,.76-j*.09,.21,.26,.114,.064,.13*s)
  }
  ring(dark,0,.845,0,.302,.302,.104)
  gem(trim,0,.84,.25,.106,.112,.05)
  gem(jade,0,.84,.29,.043,.065,.032)
  ring(cloth,0,1.34,0,.26,.35,.17)
  for(const s of [-1,1]){
    box(trim,.14*s,1.205,.239,.323,.038,.059,s*.48)
    box(cloth,s*.148,.97,-.244,.27,.9,.05,s*.1,.32)
    if(king) box(trim,s*.298,.99,-.24,.032,.93,.06,s*.1,.32)
  }
  const crown=xyz.length
  function fitHead(from){
    const wide=king?1.13:swift?1.21:1.24
    for(let i=from;i<xyz.length;i+=3){
      xyz[i]*=wide
      xyz[i+1]=1.56+(xyz[i+1]-1.56)*1.13
      xyz[i+2]*=wide
    }
  }
  ring(dark,0,1.579,0,.257,.2,.38)
  if(swift){
    shape(new T.SphereGeometry(1,12,8).scale(.284,.267,.275),silver[2],0,1.696,-.047)
    ring(0xd99d52,0,1.93,-.116,.101,.136,.072)
    ring(cloth,0,1.393,0,.304,.351,.108,.13)
    ring(0x14a492,0,1.434,0,.285,.32,.046,-.12)
    gem(0x152434,0,1.492,.217,.189,.145,.11)
    gem(0x86bdc7,0,1.498,.314,.016,.127,.014)
    for(const s of [-1,1]){
      for(let j=0;j<5;j++){
        const x=.08+j*.047
        lock(silver[j%4],.066,[[s*.021,1.921,-.132],[s*x,1.906,.074],
          [s*.18*j/4,1.785,.248-j*.02],[s*x,1.598-j*.042,.267-j*.043]])
      }
      lock(0xdec18c,.017,[[s*.02,1.398,.27],[s*.1,1.502,.28],[s*.2,1.554,.172]],4)
      lock(cloth,.067,[[s*.173,1.391,-.08],[s*.326,1.456,-.368],[s*.344,1.27,-.83],[s*.521,1.382,-1.05]])
    }
  }else{
    shape(new T.SphereGeometry(1,16,7,0,Math.PI*2,0,Math.PI*.5).scale(.332,.249,.272),iron,0,1.676,0)
    for(let j=0;j<4;j++){
      const band=new T.TorusGeometry(.334,.014,4,16,Math.PI)
      band.scale(1,.756,.82).rotateY(j*Math.PI/4)
      shape(band,trim,0,1.676,0)
    }
    ring(trim,0,1.676,0,.32,.333,.041)
    ring(trim,0,1.91,0,.067,.114,.068)
    gem(cloth,0,1.933,-.075,.086,.08,.178)
    gem(trim,0,1.728,.243,.067,.139,.04)
    gem(king?trim:bone,0,1.477,.195,.174,.134,.061)
    gem(king?0x6c3712:dark,0,1.516,.251,.036,.058,.027)
    if(!king){
      box(dark,0,1.425,.234,.177,.081,.023)
      for(let j=-2;j<=2;j++){
        box(bone,j*.035,1.455,.25,.029,.044,.021)
        box(bone,j*.035,1.4,.25,.028,.036,.021)
      }
    }
  }
  for(const s of [-1,1]){
    if(swift)continue
    for(let j=0;j<3;j++){
      const r=.25+j*.017
      box(j===2?trim:iron,s*r,1.635-j*.077,-.104,.105,.091,.335,s*.16)
    }
    box(iron,s*.218,1.522,.037,.102,.272,.286,.21*s)
    box(king?trim:bone,s*.106,1.641,.211,.19,.047,.071,s*.26)
    gem(king?0xd58223:bone,s*.146,1.497,.184,.067,.102,.061)
    gem(trim,s*.179,1.489,.212,.019,.046,.013)
    gem(trim,s*.142,1.754,.203,.029,.052,.017)
    if(king){
      lock(trim,.121,[[s*.17,1.744,.077],[s*.403,1.812,.107],[s*.557,1.978,.063],[s*.498,2.246,-.074]],10)
      lock(0xffe58f,.026,[[s*.215,1.783,.187],[s*.42,1.824,.201],[s*.579,2.013,.113],[s*.498,2.246,-.074]])
      lock(trim,.057,[[s*.206,1.537,.191],[s*.154,1.531,.249],[s*.075,1.459,.248],[s*.115,1.37,.222]])
      gem(iron,s*.39,1.246,-.19,.241,.29,.191)
    }
  }
  // Broken crests and cloth streamers distinguish the three silhouettes.
  if(king){
    for(const s of [-1,1]){
      for(let i=0;i<4;i++){
        box(i%2?trim:cloth,s*(.12+i*.04),1.1,-.34-i*.06,.16,.32,.67,-s*.21,-.66)
        ring(trim,s*(.25+i*.035),1.94-i*.082,-.18,.024,.097,.37,-s*.68,.39)
      }
      box(trim,.25*s,1.33,.24,.24,.065,.08,s*.49)
    }
    gem(0xff397d,0,1.82,.21,.052,.102,.085)
  }else if(!swift){
    ring(trim,0,1.92,0,.084,.12,.11)
  }
  fitHead(crown)
  part('body')
  if(swift){
    for(let j=-3;j<=3;j++){
      const x=j*.054
      lock(silver[(j+4)%4],.087,[[0,0,0],[x,.26,-.17],[x*1.32,.31,-.46],
        [x*.94-.14,.11,-.805],[x*1.21-.06,-.31+.123*Math.abs(j),-1.16+.082*Math.abs(j)]],9)
    }
    part('plume')
  }else if(!king){
    for(const s of [-1,0,1]){
      const path=new T.CatmullRomCurve3([new T.Vector3(),new T.Vector3(s*.065,.21,-.08),
        new T.Vector3(s*.078,.25,-.33),new T.Vector3(s*.052,.119,-.57),
        new T.Vector3(s*.036,-.15+Math.abs(s)*.12,-.76)])
      const plume=new T.TubeGeometry(path,10,.065,6,false),a=plume.attributes.position
      for(let i=0;i<a.count;i++){
        const t=Math.floor(i/7)/10
        const q=new T.Vector3().fromBufferAttribute(a,i).lerp(path.getPointAt(t),t**4)
        a.setXYZ(i,q.x,q.y,q.z)
      }
      shape(plume,s?0xae2232:0xff5c31,0,0,0)
    }
    part('plume')
  }
  for(const s of [-1,1]){
    box(king?0xff3411:swift?0x57eaff:jade,.099*s,1.589,.223,.143,.045,.042,s*.26)
    gem(king?0xffffae:0xe5fffd,.088*s,1.589,.25,.025,.021,.009)
  }
  fitHead(0)
  part('eyes')
  ring(dark,0,-.233,0,.118,.092,.466)
  ring(iron,0,-.46,0,.121,.101,.261)
  ring(trim,0,-.366,0,.126,.126,.035)
  box(dark,0,-.59,.05,.239,.149,.328)
  box(iron,0,-.584,.167,.246,.093,.143)
  box(trim,0,-.608,.222,.247,.025,.043)
  part('leg')
  for(const s of [-1,1]){
    ring(dark,0,-.24,.04,.111,.081,.491,0,-.18)
    for(let j=0;j<(swift?1:3);j++){
      ring(iron,s*j*.018,-.082*j,0,.133,.204,.129,s*.29)
      ring(trim,s*j*.018,-.082*j-.048,0,.198,.201,.023,s*.29)
    }
    if(king) ring(trim,s*.12,.13,0,0,.092,.324,-s*.6)
    ring(iron,0,-.36,.122,.113,.094,.204,0,-.51)
    gem(bone,0,-.483,.19,.116,.13,.13)
    if(sentinel){
      ring(trim,0,-.39,.14,.136,.13,.064,0,-.51)
      gem(trim,s*.16,.056,0,.101,.19,.14)
    }else if(s===-1 || swift){
      const len = king ? 1.26 : swift ? .53 : .86
      box(trim,0,-.48,.22,.073,.073,.597)
      box(trim,0,-.48,.448,.088,.336,.083)
      // Tapered sabre with a raised spine and a separate polished cutting edge.
      for(let i=0;i<6;i++){
        const t=i/6,u=(i+1)/6
        const point=(v,h,w)=>[w*(1-v**6),-.48+.17*v*v+h*(1-v**6),.45+len*v]
        for(const sign of [-1,1]){
          for(const [lo,hi,w1,w2,col] of [[-.104,-.043,0,.044,0xf1ffff],[-.043,.059,.044,.036,steel],[.059,.092,.036,0,iron]]){
            const corners=[point(t,lo,w1*sign),point(u,lo,w1*sign),point(u,hi,w2*sign),point(t,hi,w2*sign)]
            const g=new T.BufferGeometry()
            g.setAttribute('position',new T.Float32BufferAttribute(corners.flat(),3))
            g.setIndex(sign<0?[0,1,2,0,2,3]:[0,2,1,0,3,2])
            shape(g,col,0,0,0)
          }
        }
      }
      if(king){
        for(let j=0;j<4;j++)gem(trim,0,-.392,.57+j*.19,.057,.118,.081)
        box(0xcb40aa,0,-.5,1.05,.08,.055,1.15)
      }
    } else {
      shape(new T.CylinderGeometry(.399,.355,.105,16),0x724827,0,-.373,.313,0,Math.PI/2)
      shape(new T.TorusGeometry(.351,.027,4,20),trim,0,-.373,.377)
      shape(new T.TorusGeometry(.19,.022,4,16),trim,0,-.373,.392)
      for(let i=0;i<12;i++)gem(trim,Math.sin(i*.524)*.287,-.373+Math.cos(i*.524)*.287,.389,.031,.031,.029)
      gem(king?0xff3f94:jade,0,-.373,.402,.153,.153,.082)
    }
    part(s===-1?'right':'left')
  }
  if(sentinel){
    ring(dark,0,0,.43,.054,.054,3.28,0,Math.PI/2)
    for(const z of [-1.18,-.99,-.12,.81,1.55,1.74,1.91])
      ring(trim,0,0,z,.076,.076,.078,0,Math.PI/2)
    gem(trim,0,0,-1.31,.095,.095,.2)
    gem(steel,0,0,2.34,.089,.19,.65)
    gem(trim,0,0,2.25,.104,.052,.51)
    for(const s of [-1,1]){
      gem(trim,0,s*.18,1.95,.066,.19,.16)
      gem(steel,0,s*.324,2.14,.051,.093,.33)
      box(cloth,0,s*.13,1.48,.069,.067,.59,0,s*.32)
    }
    part('halberd')
  }
  return parts
}

export function enemy(T,type='grunt') {
  if(!cache.has(type)) cache.set(type,sculpt(T,type))
  const geo = cache.get(type)
  const root = new T.Group(), torso = new T.Group()
  const king = type==='boss', swift = type==='runner'
  const sentinel=type==='sentinel'
  const size = sentinel?1.04:king?1.42:swift?.75:.85
  root.scale.set(size*(king?1.23:swift?.88:1),size,size)
  const torsoPivot=new T.Group()
  root.add(torsoPivot);torsoPivot.add(torso)
  torso.position.y=-.86;torsoPivot.position.y=.86
  const mat = new T.MeshStandardMaterial({vertexColors:true,roughness:.66,metalness:.23})
  function add(parent,key,x=0,y=0) {
    const mesh = new T.Mesh(geo[key],key==='eyes'?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):mat)
    mesh.position.set(x,y,0)
    parent.add(mesh)
    return mesh
  }
  add(torso,'body'); add(torso,'eyes')
  const plume=geo.plume?add(torso,'plume',0,2.02):null
  if(swift)plume.position.z=-.14
  const arms = [add(torso,'right',-.409,1.249),add(torso,'left',.409,1.249)]
  const shaft=sentinel?add(torso,'halberd'):null
  const legs = [add(root,'leg',-.154,.665),add(root,'leg',.154,.665)]
  const ink=prepareArmour(T,null,root,{enemy:true})
  const offset = Math.random()*6.28
  let recovery=0,clock=0
  root.userData.animate = (time,moving,attack,hit=0,air=0,thrust=0)=>{
    const dt=Math.min(.055,Math.abs(time-clock));clock=time
    const phase=time*(swift?16:king?8:11.4)+offset
    const step=moving?Math.sin(phase)*.66:0
    if(attack>0)recovery=1
    else recovery=Math.max(0,recovery-dt*4.8)
    const lift=attack?Math.min(1,attack*2.6):0
    const cut=attack?Math.max(0,(attack-.76)/.24):recovery
    const recoil=Math.min(1,Math.max(0,hit/.19)),up=air>0?Math.sin(air*Math.PI/.62):0
    if(plume)plume.rotation.set(.18*step-.32*cut+.15*recoil,.17*Math.sin(phase*.52)+.48*lift-.51*cut,0)
    torsoPivot.position.y=.86+(moving?Math.abs(step)*.095:.022*Math.sin(time*3+offset))+up*1.39-.123*lift
    const side=root.userData.struck||1
    torsoPivot.rotation.set((swift?.28:.12)+.24*cut-.18*lift-.47*recoil-.74*up,
        -lift*.77+cut*1.31+step*.25+side*.43*recoil,.14*step+side*.28*recoil+.21*up,'YXZ')
    arms[0].rotation.set(-.21+step*.68-lift*1.92+cut*(lift*1.29-.22)-.52*recoil,-.25-.66*lift+1.39*cut,-.29*lift-.29*up,'YXZ')
    arms[1].rotation.set(-.43-step*.58+cut*.79-.22*lift-.91*up,swift?-cut*.6:-.18,.21*lift+.56*recoil)
    if(sentinel){
      const load=Math.min(1,attack*3)*(1-thrust)
      torsoPivot.rotation.set(.06-.14*load+.17*thrust-.46*recoil,
        -.42-.32*load+.76*thrust,.07*step+side*.28*recoil,'YXZ')
      torsoPivot.position.y-=.09*thrust
      arms[0].rotation.set(-.32+.72*load-.95*thrust,0,.32)
      arms[1].rotation.set(-1.08+.41*load-.24*thrust,0,-.71)
      shaft.position.set(-.19,.989+.11*load,.234-.32*load+.74*thrust)
      shaft.rotation.set(-.52*(1-load-thrust)+.08*step-.18*recoil,-torsoPivot.rotation.y,0,'YXZ')
    }
    for(let i=0;i<2;i++){
      const s=i===0?1:-1,leg=legs[i]
      leg.rotation.set(step*s-.17*lift*s-.8*up,0,-s*(.1+.12*lift))
      leg.position.y=.665+1.39*up+(moving?.12*Math.max(0,Math.cos(phase)*s):0)
    }
    ink.animate(time,0,recoil*recoil*.54)
  }
  root.userData.animate(0,false,0)
  return root
}
