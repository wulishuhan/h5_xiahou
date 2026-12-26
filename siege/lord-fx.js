import * as T from 'three'

// A floor imprint and a single batch of airborne ribbons per impact.
// All positions are local to the impact. +Z points down the attack lane.
const duration={mountain:.92,storm:.57,skyfall:1.03,rage:.92,breach:.86,glacier:.69}
const plane=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
const floorVertex=`
  varying vec2 q;
  void main(){
    q=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const floorFragment=`
  varying vec2 q;
  uniform float age;
  uniform vec3 pigment;
  float hairline(float d,float width){
    float aa=max(.002,fwidth(d)*.65);
    return 1.-smoothstep(max(0.,width-aa),width+aa,abs(d));
  }
  void main(){
    float t=age;
    float body=0.,core=0.;
    #ifdef MOUNTAIN
      float z=q.y*.5+.5;
      float x=q.x-.039*sin(z*58.)-.023*sin(z*124.)-.013*sin(z*234.);
      float f=smoothstep(0.,.073,z)*(1.-smoothstep(.88,1.,z));
      float u=t-z*.17;
      float flare=exp(-8.*abs(u));
      float fork=abs(x)-.025-.4*fract(z*6.+.08*sin(44.*z));
      core=f*step(0.,u)*(hairline(x,.004+.052*flare)+.5*hairline(fork,.008)*exp(-6.*abs(x)));
      body=f*(exp(-9.*abs(x))*flare+hairline(abs(x)-.46*(1.-exp(-6.*max(0.,u))),.014)*flare);
    #else
      float r=length(q);
      float a=atan(q.y,q.x);
      float front=1.-pow(1.-t,4.);
      float ripple=.018*sin(9.*a+9.*t)+.009*sin(23.*a-15.*t);
      #ifdef RAGE
        front=.83+.08*sin(10.*t);
      #endif
      float d=r-front;
      float rune=abs(fract(a*5.092958+t*.48)-.5);
      core=hairline(d,.014)*(1.-t)+.83*hairline(d+.074,.008)*step(rune,.32);
      body=.72*exp(-12.*abs(d+ripple))+.46*hairline(d+.18+ripple,.017);
      body+=.86*step(rune,.075)*smoothstep(-.26,-.14,d)*(1.-smoothstep(-.14,-.08,d));
      body+=.62*exp(-6.*t-2.*r);
      body*=smoothstep(.01,.27,r);
      core*=smoothstep(.01,.14,r);
      #ifdef GLACIER
        float spoke=abs(sin(3.*a))*(r+.06);
        core+=hairline(spoke,.012)*smoothstep(.07,.35,r)*(1.-smoothstep(.77,.98,r));
        body+=exp(-9.*spoke)*(1.-smoothstep(.42,.9,r))*(1.-t);
      #endif
    #endif
    vec3 c=mix(pigment,vec3(1.,.97,.79),clamp(core,0.,1.));
    gl_FragColor=vec4(c,min(1.,body+core)*(1.-smoothstep(.24,1.,t)));
    #include <colorspace_fragment>
  }`

// A ribbon expands in view space. Even an almost vertical bolt remains
// legible with a high camera. Moving shards are bent by gravity in the GPU.
const airVertex=`
  uniform float age;
  attribute vec4 motion;
  attribute vec4 style;
  varying vec3 data;
  void main(){
    float progress=(age-style.x)/style.y;
    float t=clamp(progress,0.,1.);
    vec3 p=position+motion.xyz*t;
    p.y-=motion.w*t*t;
    #ifdef STORM
      p.x+=sin(p.y*19.+floor(age*7.)*5.)*.078*min(1.,p.y);
    #endif
    #ifdef GLACIER
      p.y*=smoothstep(0.,.19,t)*(1.-smoothstep(.53,.97,t));
    #endif
    vec4 view=modelViewMatrix*vec4(p,1.);
    vec2 tangent=(modelViewMatrix*vec4(normal,0.)).xy;
    tangent=normalize(tangent+vec2(.0001));
    view.xy+=vec2(-tangent.y,tangent.x)*uv.x*style.z*(1.-.6*t);
    data=vec3(uv.x,uv.y,style.w*step(0.,progress)*(1.-t*t));
    gl_Position=projectionMatrix*view;
  }`
const airFragment=`
  uniform vec3 pigment;
  varying vec3 data;
  void main(){
    float d=abs(data.x);
    float g=(1.-smoothstep(.0,.96,d));
    float core=1.-smoothstep(.06,.32,d);
    vec3 c=mix(pigment,vec3(1.,.98,.85),core*.87);
    gl_FragColor=vec4(c,(.72*g+.28*core)*data.y*data.z);
    #include <colorspace_fragment>
  }`

const shapes=new Map()
function ribbons(kind){
  if(shapes.has(kind))return shapes.get(kind)
  const p=[],n=[],uv=[],motion=[],style=[],indices=[]
  let seed=15841
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  function strip(path,width,delay,life,speed=[0,0,0,0],alpha=1){
    for(let i=0;i<path.length;i++){
      const [x,y,z,w=1,a=1]=path[i],k=p.length/3
      const prev=path[Math.max(0,i-1)],next=path[Math.min(path.length-1,i+1)]
      for(const side of [-1,1]){
        p.push(x,y,z);uv.push(side,a)
        n.push(next[0]-prev[0],next[1]-prev[1],next[2]-prev[2])
        motion.push(...speed);style.push(delay,life,w*width,alpha)
      }
      if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  if(kind==='glacier'){
    // Five tapering splinters behind a taller central spike.
    for(let i=0;i<6;i++){
      const a=i*Math.PI*.4,r=i?.47:0,x=r*Math.sin(a),z=r*Math.cos(a),h=i?.81+rand()*.7:2.18
      strip([[x,.03,z,.32],[x*1.28,h*.29,z*1.28,1],[x*1.86,h,z*1.86,0]],
        i?.215:.32,i*.014,.86,undefined,.91)
      strip([[x,.06,z,.7],[x*1.86,h,z*1.86,0]],.053,i*.014,.86)
    }
  }else if(kind==='storm'){
    // Two strikes along a jagged channel, with short lived side branches.
    const path=[[0,0,0,1.5]]
    for(let i=1;i<=20;i++){
      const y=i*.42,x=.22*Math.sin(2*y)+.66*(rand()-.5),z=.35*(rand()-.5)
      path.push([x,y,z,.72+rand()*.63])
      if(i%4===0){
        const branch=[[x,y,z]]
        const s=rand()<.5?-1:1
        for(let j=1;j<=5;j++)branch.push([x+s*(.17*j+rand()*.22),y-j*.25,z+.2*rand(),1-j/6])
        strip(branch,.071,.034,.37)
      }
    }
    strip(path,.29,0,.23,undefined,.49)
    strip(path,.104,0,.32)
    strip(path,.064,.33,.21)
  }else if(kind==='mountain'){
    for(let s=-1;s<=1;s+=2){
      const edge=[]
      for(let j=0;j<=36;j++){
        const z=j*.2,h=Math.sin(Math.PI*j/36)
        edge.push([s*.17*h,h*(1.14+rand()*.19),z,h,.58+.41*rand()])
      }
      strip(edge,.088,.055,.34,[s*.44,-.59,0,0])
    }
  }else{
    const rise=kind==='rage'
    for(let i=0;i<9;i++){
      const path=[]
      for(let j=0;j<=24;j++){
        const t=j/24,a=i*2.39996+t*(rise?1.91:1.15),r=rise?.72:.88
        const taper=Math.sin(Math.PI*t)
        path.push([r*Math.sin(a),.06+(rise?1.26*t:.17*taper),r*Math.cos(a),taper,taper])
      }
      strip(path,.061,i*.027,.53,[0,rise?.59:.16,0,0],.86)
    }
  }
  const lane=kind==='mountain',rising=kind==='rage'
  for(let j=0;j<(kind==='storm'||kind==='glacier'?19:60);j++){
    const a=rand()*Math.PI*2,x=Math.sin(a),z=Math.cos(a),base=lane?rand()*7.15:0
    const reach=lane?1.46:.61,velocity=(.25+rand()*.91)*reach
    const h=rising?1.69:lane?2.5:.85
    const lift=(.37+rand())*h,dx=x*velocity,dz=z*velocity
    const x0=lane?0:x*.31,z0=lane?base:z*.31
    const tail=.09+.15*rand()
    strip([[x0,.09,z0,0,0],[x0+dx*tail,.09+lift*tail,z0+dz*tail],
      [x0+dx*tail*1.17,.09+lift*tail*1.17,z0+dz*tail*1.17,0]],
      (.013+rand()*.037)*(lane?1.56:1),lane?base*.024:rand()*.19,.33+rand()*.44,
      [dx,lift,dz,rising?0:lift*1.34])
  }
  const g=new T.BufferGeometry()
  for(const [key,array,size] of [['position',p,3],['normal',n,3],['uv',uv,2],['motion',motion,4],['style',style,4]])
    g.setAttribute(key,new T.Float32BufferAttribute(array,size))
  g.setIndex(indices)
  shapes.set(kind,g)
  return g
}

export function lordEffects(world){
  const pool=[]
  function make(kind){
    const root=new T.Group(),age={value:0},pigment={value:new T.Color()}
    const common={uniforms:{age,pigment},defines:{[kind.toUpperCase()]:1},transparent:true,
      depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}
    function layer(g,vertexShader,fragmentShader){
      const mat=new T.ShaderMaterial({...common,vertexShader,fragmentShader})
      mat.forceSinglePass=true
      const m=new T.Mesh(g,mat)
      m.renderOrder=3;m.frustumCulled=false;root.add(m)
      return m
    }
    const floor=layer(plane,floorVertex,floorFragment),air=layer(ribbons(kind),airVertex,airFragment)
    floor.position.y=.105
    if(kind==='mountain'){floor.scale.set(1.5,1,3.6);floor.position.z=3.6}
    const slot={kind,root,age,pigment,floor,air}
    pool.push(slot)
    return slot
  }
  function strike(kind,pos,dir,r,color){
    if(!duration[kind])return
    const list=pool.filter(s=>s.kind===kind)
    const s=list.find(o=>!o.root.parent)||(list.length<8?make(kind):
      list.reduce((a,b)=>a.age.value>b.age.value?a:b))
    s.root.position.copy(pos)
    s.root.rotation.y=dir?Math.atan2(dir.x,dir.z):0
    s.age.value=0
    s.pigment.value.setHex(kind==='mountain'?0xff991b:color)
    if(kind!=='mountain'){
      s.floor.scale.set(r*1.04,1,r*1.04)
      s.air.scale.set(r,kind==='storm'?1:Math.min(2.4,r*.63),r)
    }
    if(!s.root.parent)world.add(s.root)
  }
  function tick(dt){
    for(const s of pool)if(s.root.parent){
      s.age.value+=dt/duration[s.kind]
      if(s.age.value>=1)s.root.removeFromParent()
    }
  }
  function clear(){for(const s of pool)s.root.removeFromParent()}
  return {tick,clear,strike}
}
