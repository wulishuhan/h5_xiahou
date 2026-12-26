import {landmarks} from './landmarks'
import {snowPine} from './snow-grove'
import road from './art/road.png'
import {sections} from './route'
import {sideLands,atGate} from './side-lands'
import {courtGates} from './jade-court'
import court from './art/court.png'
// The north gate at dusk. World units are metres.
export function arena(T, scene) {
  let seed=307
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  scene.background=new T.Color(0x263457)
  scene.fog=new T.FogExp2(0x374464,.019)
  scene.add(new T.HemisphereLight(0xd9e7ff,0xa68a91,1.55))
  const key=new T.DirectionalLight(0xffdeb1,2.1)
  key.position.set(-7,12,6)
  const rim=new T.DirectionalLight(0x84ceff,2.35)
  rim.position.set(1,5,-10)
  scene.add(key,rim)

  function paint(w,h,draw){
    const canvas=document.createElement('canvas')
    canvas.width=w; canvas.height=h
    draw(canvas.getContext('2d'),w,h)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    return map
  }


  const maps=[road,court].map(src=>{
    const tex=new T.TextureLoader().load(src)
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
  })
  for(const [i,[a,b,d]] of sections.entries()){
    if(i===1)continue
    const field=new T.Mesh(new T.PlaneGeometry(b-a,d*2+1.55),new T.MeshBasicMaterial({map:maps[i<3||i===6||i===8?0:1],color:[,,0xffefdd,,,0x91baad,0x86d4ae,0x70adc8,0xfd956e,0xb37158,0xffb88c,0x9885b1,0xa699df,0x8274ae,0xb894cf][i]??0xf7faff}))
    field.rotation.x=-Math.PI/2;field.position.x=(a+b)/2
    if(i===0)field.material.color.set(0xc7d5ef)
    if(i===2)field.rotation.z=Math.PI
    if(i===sections.length-1)field.material.color.set(0x729b98)
    scene.add(field)
  }
  const water=new T.Mesh(new T.PlaneGeometry(408,210),new T.ShaderMaterial({
    uniforms:{clock:{value:0}},
    vertexShader:'varying vec2 uv0;void main(){uv0=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 uv0;uniform float clock;
    void main(){
      vec2 p=uv0; p.y+=clock*2.;
      float a=sin(p.x*3.+sin(p.y*1.4)+cos(p.y*.8-p.x))*.6+sin(4.*p.y+cos(p.x*5.+clock))*.12;
      float k=sin(p.x*6.1+sin(p.y*2.3)+a*3.)*cos(p.y*2.+sin(p.x+clock)+a);
      vec3 c=mix(vec3(.012,.055,.12),vec3(.03,.22,.28),.46+.26*a+.2*k);
      c+=vec3(.13,.42,.53)*smoothstep(.75,.92,k)*smoothstep(.18,.36,a);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  }))
  water.rotation.x=-Math.PI/2;water.position.set(135,-3.4,0);scene.add(water)
  // Batch opaque masonry, timber and glowing inlays into two draw calls.
  const stone={},light={},chunks=new Map()
  const cube=new T.BoxGeometry().toNonIndexed(),ball=new T.IcosahedronGeometry(1,0)
  const p=new T.Vector3(),color=new T.Color()
  function part(x,y,z,w,h,d,hex,rot=0,shape=cube,b=stone){
    const kind=b===stone?'solid':'light',id=kind+Math.floor(x/12)+'/'+Math.floor(z/16)
    if(!chunks.has(id))chunks.set(id,{kind,v:[],c:[]})
    b=chunks.get(id)
    color.set(hex)
    const a=shape.attributes.position
    for(let i=0;i<a.count;i++){
      p.fromBufferAttribute(a,i)
      const u=p.x*w,v=p.y*h
      b.v.push(x+u*Math.cos(rot)-v*Math.sin(rot),y+u*Math.sin(rot)+v*Math.cos(rot),z+p.z*d)
      b.c.push(color.r,color.g,color.b)
    }
  }
  const glow=(x,y,z,w,h,d,col)=>part(x,y,z,w,h,d,col,0,cube,light)

  const red=0x822930,wood=0x472433,gold=0xdfa75d,roof=0x213048
  function tower(x,y,z,w,h){
    part(x,y+h/2,z,w,h,3,wood)
    for(let i=-4;i<=4;i++){
      const u=x+w*i/10
      glow(u,y+h*.48,z+1.51,w*.072,h*.54,.06,0xff9b46)
      part(u,y+h*.48,z+1.57,.05,h*.6,.1,wood)
    }
    for(const f of [-.48,-.25,0,.25,.48])part(x+w*f,y+h/2,z+1.7,.21,h,.22,red)
    for(const f of [.15,.47,.83])part(x,y+h*f,z+1.61,w,.08,.1,wood)
    part(x,y+h,z,w+1,.3,4,red)
    for(let i=0;i<7;i++){
      const span=w+2-i*.36
      part(x,y+h+.25+i*.17,z,span,.22,5-i*.63,roof)
      for(const s of [-1,1]){
        part(x+s*span/2,y+h+.49+i*.17,z,1.2,.24,5-i*.63,roof,s*.46)
        if(!i)part(x+s*span/2,y+h+.35,z,1.2,.09,5.05,gold,s*.46)
      }
    }
    part(x,y+h+1.55,z,w+.7,.16,.32,gold)
    part(x,y+h+.13,z+2.51,w+2,.08,.12,gold)
    for(let i=-w;i<=w;i++)part(x+i*.5,y+h+.88,z+1.46,.087,.08,2.24,0x41516a)
  }
  const flag=paint(256,512,c=>{
    c.fillStyle='#981c2a'; c.fillRect(0,0,256,512)
    c.strokeStyle='#e9a958';c.lineWidth=8;c.strokeRect(12,12,232,488)
    c.strokeRect(36,136,184,204)
    c.font='bold 153px serif';c.fillStyle='#ffe2a2';c.textAlign='center';c.fillText('魏',128,290)
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<256;i+=6)c.fillRect(i,425+rnd()*86,6,87)
  })
  const cloth=new T.MeshLambertMaterial({map:flag,alphaTest:.4,side:T.DoubleSide})
  const flags=[],fires=[]
  const halo=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#ffcc75');g.addColorStop(.22,'#ff6c1f80');g.addColorStop(1,'#ff401000')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const flare=new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,depthWrite:false})

  const pineShape=new T.ConeGeometry(1,1,8).toNonIndexed()
  const trunk=0x39282a,ice=0xbdd6f5
  function pine(x,z,h){
    if(x<=17){
      const id='solid'+Math.floor(x/12)+'/'+Math.floor(z/16)
      if(!chunks.has(id))chunks.set(id,{kind:'solid',v:[],c:[]})
      const b=chunks.get(id)
      snowPine(T,b.v,b.c,x,z,h,Math.floor(20000+x*233+z*97),3)
      return
    }
    part(x,h*.29,z,h*.09,h*.78,h*.09,trunk)
    for(let j=0;j<4;j++){
      const w=h*(.33-.049*j),y=h*(.34+j*.17)
      part(x,y,z,w,h*.42,w,0x133549,j%2?.035:-.055,pineShape)
      part(x,y+h*.056,z,w*.89,h*.36,w*.89,j===3?0xceebfc:0x97bde1,0,pineShape)
    }
  }
  function banner(x,z){
    part(x,2.5,z,.096,5,.096,wood)
    part(x,4.55,z,1.69,.097,.1,gold)
    part(x,5,z,.16,.32,.16,gold,0,ball)
    const f=new T.Mesh(new T.PlaneGeometry(1.45,2.94,6,12),cloth)
    f.position.set(x,3,z+.14);f.rotation.y=.28
    flags.push(f);scene.add(f)
  }
  function torch(x,z){
    part(x,.56,z,.39,1.12,.39,wood)
    for(const y of [.12,.96,1.2])part(x,y,z,.66,.16,.66,gold)
    for(let i=0;i<5;i++)part(x+(rnd()-.5)*.29,1.51,z+(rnd()-.5)*.38,.2,.5+rnd()*.85,.21,i%2?0xff6b0b:0xffdf6a,-rnd()*.5,pineShape,light)
    const fire=new T.Sprite(flare);fire.position.set(x,1.63,z+.24);fires.push(fire);scene.add(fire)
  }
  function box(x,z,size=1,y=0){
    const r=size*.5
    part(x,y+r,z,size,size,size,0x83472c)
    for(const s of [-1,1]){
      part(x+s*(r-.09),y+r,z,.12,size+.04,size+.045,0x392839)
      part(x,y+r+s*(r-.06),z,size+.015,.1,size+.025,0xc0854b)
      part(x,y+r,z+r+.025,size*1.25,.1,.08,0xb47a48,s*.785)
    }
    part(x,y+size+.026,z,size*.93,.048,size*.93,ice)
  }
  function tent(x,z,k){
    const sand=k%2?0xad5639:0xdbc596
    part(x,1.12,z,4.6,2.25,3.75,sand)
    part(x,1.06,z+1.91,1.45,2.15,.1,0x241929)
    for(const s of [-1,1]){
      part(x+s*1.28,2.77,z,3.34,.27,4.83,sand,-s*.531)
      part(x+s*1.28,2.93,z,3.36,.11,4.79,0xbfd1e1,-s*.531)
      part(x+s*1.28,2.76,z+2.44,3.4,.29,.13,red,-s*.531)
      part(x+s*2.26,1.25,z+2,.15,2.55,.17,trunk)
      part(x+s*.88,1.12,z+1.99,.2,2.46,.14,red,s*.13)
    }
    part(x,3.51,z,.19,.2,5.36,gold)
    part(x,2.66,z,1.1,1,3.95,sand)
  }
  // Continuous rocky banks, ice floes and a tree line below the playable rim.
  for(const [index,[a,b,d]] of sections.entries()){
    if(index===1||index===7)continue
    part((a+b)/2,-2.12,0,b-a,4.2,2*d+1.41,0x304561)
    for(const s of [-1,1]){
      for(let x=a+.4;x<b;x+=.84+rnd()){
        const z=s*(d+1.03+rnd()*.54),h=.3+rnd()*.89
        if(atGate(x,z,1.3))continue
        part(x,-1.34,z,1.65,1.5+h,1.23,0x3d5774,rnd()*.25,ball)
        part(x,h*.51,z,1.31,.39,.94,index<5?ice:index<8?0x286659:index<11?0x673125:0x413050,rnd()*.19,ball)
        if(index<5&&rnd()<.55)pine(x,z+s*1.5,s<0?3+rnd()*4:1+rnd()*1.7)
      }
    }
  }
  for(const x of [-17,17,36,70,78,110]){
    for(let z=-15;z<=15;z+=1.4){
      if(Math.abs(z)<6.6&&x!==-17)continue
      if(atGate(x,z,1.1))continue
      const y=-.9+rnd()*.65
      part(x,y-1,z,1.2,2.5,1.63,0x3e5773,.17,ball)
      part(x,y+1.19,z,1.12,.43,1.53,0xacc9e7,.18,ball)
      if(rnd()<.35&&z<0)pine(x,z,rnd()*3+2)
    }
  }
  for(let i=0;i<130;i++){
    const x=13+rnd()*27,z=rnd()*56-28
    part(x,-3.4,z,.28+rnd()*1.24,.12+rnd()*.14,.57+rnd(),i%3?0x518baf:0xaccfe2,0,ball)
  }
  // Snow post. Broken palisades follow the north edge of the road.
  for(let i=0;i<67;i++){
    const x=-17+i*.51,y=1.7+rnd()*1.5
    if(atGate(x,-14,.38))continue
    part(x,y/2,-14,.41,y,.41,0x59362e,rnd()*.07)
    part(x,y+.17,-14,.32,.65,.32,ice,0,pineShape)
  }
  for(const y of [.55,1.67])for(let x=-16.75;x<17;x+=.5)if(!atGate(x,-14,.38))part(x,y,-13.73,.5,.15,.16,0xa76b42)
  part(0,-.73,-15.8,5.2,6.7,3.4,0x30374a)
  tower(0,2.6,-15.8,4.5,1.97)
  for(const x of [-9,1,11])if(!atGate(x,-13,1))banner(x,-12.88)
  for(const x of [-12,-4,6,14])if(!atGate(x,-13,.6))torch(x,-12.85)
  for(const [x,z] of [[-9,-12],[-8,-12],[10,-12.3],[15,-7],[-16,4],[8,13],[-6,13],[37,7],[47,-14],[54,-14],[56,-14],[66,15],[82,-11],[104,-11]]){
    if(atGate(x,z,.86))continue
    box(x,z,1.12)
    if(x%2)box(x+.15,z,.82,1.16)
  }
  // Individual split boards, iron straps, suspension cables and braziers.
  for(let i=0;i<34;i++){
    const x=17+(i+.5)*19/34
    part(x,-.152,0,.542,.3,11.85,[0x8b5639,0x78452d,0x965f42,0x714236][i%4])
    for(let j=0;j<5;j++)part(x+(rnd()-.5)*.43,.001,(rnd()-.5)*9,.018,.006,.6+rnd()*2.4,0x512d27)
    for(const s of [-1,1]){
      part(x,.006,s*4.9,.086,.047,.095,0x313445)
      part(x,.024,s*(5.53+rnd()*.15),.33,.08+rnd()*.06,.24+rnd()*.45,ice,0,ball)
    }
  }
  for(const s of [-1,1]){
    part(26.5,-.47,s*5.25,20,.59,.44,trunk)
    part(26.5,.55,s*5.63,19,.22,.22,red)
    for(let i=0;i<=6;i++){
      const x=17+19*i/6,z=s*5.62,h=i%3?1.15:2.05
      part(x,h*.5,z,.32,h,.32,red)
      for(const y of [.2,h-.12])part(x,y,z,.4,.15,.4,gold)
      part(x,h+.035,z,.43,.11,.43,ice)
      if(i===6)break
      for(let j=0;j<8;j++){
        const q=((i%3)+(j+.5)/8)/3
        part(x+(j+.5)*19/48,1.99-.94*Math.sin(q*Math.PI),z,.44,.091,.088,0x301e23,-.31*Math.cos(q*Math.PI))
      }
    }
    torch(16.22,s*5.94);torch(36.76,s*5.94)
    if(s<0){banner(16.8,-7.32);banner(36.8,-7.32)}
    for(const x of [70,74,78]){
      part(x,1.68,s*6.44,.62,3.39,.6,red)
      for(const y of [.27,2.95])part(x,y,s*6.44,.78,.23,.78,gold)
      part(x,3.45,s*6.44,1.7,.32,1.6,roof)
      part(x,3.72,s*6.44,.8,.22,.8,ice)
    }
    part(74,-.02,s*6.14,8,.51,.42,0x693039)
  }
  for(let i=0;i<5;i++)if(!atGate(39+7*i,-17.35,3.1))tent(39+7*i,-17.35,i)
  for(const x of [42,49,56,63])if(!atGate(x,-15,1.8)){banner(x,-14.9);torch(x+1.19,-14.93)}
  for(let i=0;i<32;i++){
    const x=37+i
    part(x,.53,16,.2,1.12,.23,trunk,.4)
    part(x,.53,16,.2,1.12,.23,trunk,-.4)
  }
  // Watchtower and twin gate of the final courtyard.
  part(94,1.86,-15,35,4,3,0x36394a)
  for(let j=0;j<6;j++)for(let i=-9;i<=8;i++)
    part(94+i*2+j%2,j*.65+.31,-13.46,1.97,.62,.24,rnd()>.5?0x565768:0x484e61)
  tower(94,4,-14.4,9,2.15);tower(94,7.3,-14.4,5,1.5)
  part(94,2,-13,6,4.3,1,wood)
  for(const s of [-1,1]){
    tower(94+s*13,4,-15,4.2,2)
    part(94+s*1.28,1.94,-12.46,2.46,3.87,.2,red)
    for(let i=0;i<5;i++)for(let j=0;j<6;j++)part(94+s*(.3+i*.46),.35+j*.59,-12.31,.077,.077,.077,gold,0,ball)
    part(94+s*2.86,2.1,-12.52,.44,4.4,.63,0x302536)
    for(const dx of [4,10]){banner(94+s*dx,-12.45);torch(94+s*(dx+1.44),-12.3)}
  }
  part(94,4.12,-12.4,7,.35,.76,gold)
  // Bamboo grove and timber landing
  for(let i=0;i<92;i++){
    const x=112+rnd()*30,z=-11-rnd()*4,h=4+rnd()*6
    if(atGate(x,z,1))continue
    part(x,h/2,z,.15,h,.15,0x235945)
    for(let y=.85;y<h;y+=1.28){
      part(x,y,z,.18,.085,.18,0x77985d)
      if(rnd()<.42)part(x,y+.2,z,.92,.14,.26,rnd()<.5?0x438462:0x225142,rnd()-.5,ball)
    }
  }
  for(let i=0;i<52;i++)part(142.25+i*.5,-.14,0,.482,.32,12, i%3?0x715048:0x876456)
  for(const s of [-1,1])for(let i=0;i<9;i++){
    const x=142+i*3.2
    part(x,-1.35,s*5.88,.55,4.55,.53,wood)
    part(x,.92,s*5.88,.63,.13,.63,gold)
    if(i<8)part(x+1.6,.62,s*5.87,3.23,.18,.16,red)
    if(s<0&&i%2===1)torch(x,-5.9)
  }
  for(const x of [148,160]){
    part(x,-1.7,-10,8,1.3,2.6,wood,.09)
    part(x,1,-10,.15,8,.15,wood,.12)
    for(let i=0;i<7;i++)part(x-.2,4-i*.61,-10,3+i*.37,.58,.38,0x963830,.05)
  }
  // Spires of slag, veins of molten metal and a lantern shrine
  for(let i=0;i<44;i++){
    const x=168+rnd()*27,h=3+rnd()*7
    part(x,h*.4,-14,1.9,h,2.2,0x442328,rnd()*.32-.16,pineShape)
    glow(x,1.1,-12.7,.13,rnd()*4,.16,0xff5421)
  }
  for(let i=0;i<7;i++)torch(170+i*3.7,-11.9)
  tower(210,0,-12,10,3);tower(210,4.5,-12,6,2)
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const x=210+s*(2+i*1.84),y=2.8+.11*i*i
      part(x,y*.5,-9.7,.12,y,.12,wood)
      part(x,y,-9.7,.55,.74,.55,0xff451a,0,ball,light)
      part(x,y+.72,-9.7,.64,.1,.64,gold)
      glow(x,y-.89,-9.7,.09,.49,.08,0xffad42)
    }
    for(let i=0;i<18;i++){
      const x=240+s*(.38+i*.78),h=1.7+rnd()*3,z=-11.8-rnd()*2
      if(atGate(x,z,1))continue
      part(x,h/2,z,.35,h,.25,0x757597)
      glow(x,h/2,z+.14,.055,h,.046,0xc9a0ff)
      part(x,h,z,1.16,.16,.32,gold);part(x,h+.46,z,.18,.82,.21,wood)
    }
  }
  tower(272,0,-17,19,5);tower(272,6.5,-17,12,3);tower(272,11,-17,7,2)
  courtGates(T,part,light,torch)
  sideLands({T,scene,paint,maps,part,ball,light,pine,tower,rnd})
  for(const b of chunks.values()){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(b.v,3))
    g.setAttribute('color',new T.Float32BufferAttribute(b.c,3))
    g.computeVertexNormals()
    scene.add(new T.Mesh(g,b.kind==='solid'?new T.MeshLambertMaterial({vertexColors:true}):new T.MeshBasicMaterial({vertexColors:true})))
  }
  const sparks=new T.BufferGeometry()
  const a=new T.Float32BufferAttribute(Array.from({length:510},rnd),3)
  sparks.setAttribute('position',a)
  const embers=new T.Points(sparks,new T.PointsMaterial({color:0xffb05c,size:.062,blending:T.AdditiveBlending,depthWrite:false}))
  embers.frustumCulled=false;scene.add(embers)
  const flakes=new T.BufferGeometry(),snowfall=new T.Float32BufferAttribute(Array.from({length:620*3},rnd),3)
  const seedPos=snowfall.array.slice()
  flakes.setAttribute('position',snowfall)
  const motes=[0,1,2].map(kind=>paint(48,48,c=>{
    if(kind===1){
      c.fillStyle='#fff';c.beginPath();c.moveTo(1,44)
      c.quadraticCurveTo(13,9,47,4);c.quadraticCurveTo(35,32,1,44);c.fill()
      c.strokeStyle='#5fa084';c.lineWidth=2;c.beginPath()
      c.moveTo(3,43);c.lineTo(32,16);c.stroke()
    }else{
      if(kind===2){c.translate(24,24);c.rotate(.31);c.scale(.38,1);c.translate(-24,-24)}
      const g=c.createRadialGradient(24,24,0,24,24,23)
      g.addColorStop(0,'#fff');g.addColorStop(.44,'#ffffffe8');g.addColorStop(1,'#fff0')
      c.fillStyle=g;c.fillRect(0,0,48,48)
    }
  }))
  const snow=new T.Points(flakes,new T.PointsMaterial({map:motes[0],size:.046,opacity:.68,transparent:true,color:0xe4faff,depthWrite:false}))
  snow.frustumCulled=false;scene.add(snow)
  const decor=landmarks(T,scene,paint)
  return (t,pos,foes)=>{
    decor(t,pos,foes)
    const palette=pos.x<110?0xe4faff:pos.x<142?0x88ffc4:pos.x<168?0x99deff:pos.x<225?0xff8c38:pos.x<258?0xdf9aff:0x7dfce0
    snow.material.color.set(palette);rim.color.set(pos.x<110?0x84ceff:palette)
    water.material.uniforms.clock.value=t
    const rising=pos.x>=168,leaves=pos.x>=110&&pos.x<142
    snow.material.map=motes[leaves?1:rising?2:0]
    snow.material.size=leaves?.19:rising?.14:.092
    snow.position.set(pos.x,0,pos.z)
    for(let i=0;i<snowfall.count;i++){
      const fac=.5+seedPos[3*i]*.52
      const phase=(seedPos[3*i+1]+t*(rising?.22:.16)*fac)%1
      snowfall.setXYZ(i,((seedPos[3*i]*38+t*fac)%38)-19+(leaves?1.1:.36)*Math.sin(i+t),
        rising?phase*phase*8:(1-phase)*11,seedPos[3*i+2]*28-14)
    }
    snowfall.needsUpdate=true
    fires.forEach((f,i)=>f.scale.setScalar(3+.38*Math.sin(9*t+i)+.23*Math.sin(t*17+i*2)))
    flags.forEach((f,i)=>{
      if(Math.abs(f.position.x-pos.x)>23)return
      const v=f.geometry.attributes.position
      for(let j=0;j<v.count;j++){
        const r=1.47-v.getY(j)
        v.setZ(j,r*(.08+.065*Math.sin(4*t+i+r*3+v.getX(j)*2)))
      }
      v.needsUpdate=true
    })
    for(let i=0;i<a.count;i++){
      const f=fires[i%fires.length].position,r=(t*(.21+i%7*.02)+i*.618)%1
      a.setXYZ(i,f.x+r*(1+Math.sin(i+t)),f.y+r*3,f.z+r*Math.cos(i+t))
    }
    a.needsUpdate=true
  }
}
