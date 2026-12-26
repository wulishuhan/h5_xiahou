import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import portraits from './art/lords.png'
import eastArt from './art/east.png'
import {eastern} from './east-model'
export {portraits,eastArt}
const eastAtlas=new T.TextureLoader().load(eastArt)
eastAtlas.colorSpace=T.SRGBColorSpace
const atlas=new T.TextureLoader().load(portraits)
atlas.colorSpace=T.SRGBColorSpace
const tau=Math.PI*2,V=(...p)=>new T.Vector3(...p)
// A single atlas supplies the face reliefs, chest plates and robe panels.
export function sculptLord(id){
  const frost=id===0,fox=id===1,king=id===2
  const dark=[0x182540,0x331224,0x211628,0x082e39,0x1d1729,0x103a31][id],metal=frost?0xc2d6ed:0xd69a55
  const light=[0x56e8ff,0xff491a,0xca5aff,0x4cf9ff,0xffad21,0x34fbab][id],cloth=[0x233f84,0xbc1426,0x491877][id]
  const root=new T.Group(),body=new T.Group(),head=new T.Group(),halo=new T.Group()
  root.add(body);body.add(head,halo)
  body.position.y=1.06;head.position.y=1.3;halo.position.set(0,1.27,-.61)
  const pulse={value:0},rage={value:0}
  root.userData.clearView=V(0,0,1)
  const mat=new T.ShaderMaterial({
    uniforms:{clearView:{value:root.userData.clearView},art:{value:id<3?atlas:eastAtlas},pulse,rage,light:{value:new T.Color(light)}},
    side:T.DoubleSide,vertexColors:true,
    vertexShader:`
    varying vec3 N,C,V;varying vec2 U;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      U=uv;C=color;N=normalMatrix*normal;V=-p.xyz;gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`
    uniform float pulse,rage; uniform vec3 light;uniform sampler2D art;
    uniform vec3 clearView;
    varying vec3 N,C,V;varying vec2 U;
    void main(){
      // Fade only the fragments nearer the camera than the hero.
      if(clearView.z<0. && V.z< -clearView.z){
        vec2 gap=(V.xy*(-clearView.z/V.z)+clearView.xy)*vec2(1.17,.81);
        float cover=(1.-smoothstep(.52,1.18,length(gap)))*smoothstep(.02,.58,-clearView.z-V.z);
        if(cover>.0 && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))<cover*.86)discard;
      }
      vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
      float k=dot(n,normalize(vec3(-.43,.8,.54)));
      float rim=pow(1.-abs(dot(n,normalize(V))),3.);
      vec3 base=U.x<0.?C:texture2D(art,U).rgb*C;
      if(U.x<0.&&U.x> -1.5){
        float grain=sin(23.*n.x+9.*n.y)+cos(31.*n.y+18.*n.z);
        base*=.82+.15*grain;
        float gold=step(C.b*1.7,C.r)*step(.34,C.r);
        base=mix(base,base*(.48+.88*smoothstep(-.45,.62,k))+.18*vec3(1.,.67,.36)*smoothstep(.38,.64,n.z),gold);
      }
      float shine=smoothstep(.95,.99,dot(n,normalize(normalize(V)+vec3(-.53,.73,.46))));
      vec3 c=base*(.53+.65*smoothstep(.03,.12,k)+.19*step(.79,k))+
        (.27+.5*rage)*light*rim+.23*shine*vec3(1.,.87,.67);
      if(U.x< -1.5)c=C*(1.7+rage*.7);
      gl_FragColor=vec4(mix(c,vec3(1.,.83,.68),pulse),1.);
      #include <colorspace_fragment>
    }`})
  const pieces=new Map()
  function add(parent,g,col,uv){
    const count=g.attributes.position.count,colors=[],coords=[]
    const c=new T.Color(col)
    for(let i=0;i<count;i++){
      colors.push(c.r,c.g,c.b)
      if(Array.isArray(uv)){
        const u=g.attributes.uv.getX(i),v=g.attributes.uv.getY(i)
        coords.push(((id%3)*512+uv[0]+uv[2]*u)/1536,1-(uv[1]+uv[3]*v)/1024)
      }else coords.push(uv===true?-2:-1,0)
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    if(!pieces.has(parent))pieces.set(parent,[])
    pieces.get(parent).push(g.index?g.toNonIndexed():g)
  }
  function ball(group,col,x,y,z,w,h,d,lit=false){
    add(group,new T.SphereGeometry(1,14,10).scale(w,h,d).translate(x,y,z),col,lit)
  }
  function band(group,col,x,y,z,r,h,b=.82){
    add(group,new T.CylinderGeometry(r*b,r,h,16).translate(x,y,z),col)
  }
  function arc(group,col,x,y,z,r,width,lit=false){
    add(group,new T.TorusGeometry(r,width,6,52).translate(x,y,z),col,lit)
  }
  // Parallel transport keeps taper and edge direction continuous around a horn.
  function horn(parent,col,points,radii,lit=false,squash=1){
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p))),m=points.length*3,n=9
    const axes=path.computeFrenetFrames(m,false)
    const g=new T.PlaneGeometry(1,1,n,m)
    for(let i=0;i<=m;i++){
      const u=i/m,p=path.getPointAt(u),f=u*(radii.length-1),k=Math.min(Math.floor(f),radii.length-2)
      const radius=Math.max(.001,T.MathUtils.lerp(radii[k],radii[k+1],f-k))
      for(let j=0;j<=n;j++){
        const a=j*tau/n
        const q=p.clone().addScaledVector(axes.normals[i],radius*Math.cos(a)).addScaledVector(axes.binormals[i],radius*Math.sin(a)*squash)
        g.attributes.position.setXYZ(i*(n+1)+j,...q.toArray())
      }
    }
    g.computeVertexNormals();add(parent,g,col,lit)
  }
  function plaque(group,rect,fn,n=24,m=22){
    const g=new T.PlaneGeometry(1,1,n,m)
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const k=j*(n+1)+i
      g.attributes.position.setXYZ(k,...fn(2*i/n-1,j/m));g.attributes.uv.setXY(k,i/n,j/m)
    }
    g.computeVertexNormals();add(group,g,0xffffff,rect)
  }
  let animateEast
  const wings=[],arms=[],legs=[],weapons=[]
  function royalBlade(blade){
    // Faceted steel with an inset fuller. The raised ridges catch light from either side.
    const rows=[[.43,.085,.04],[.76,.292,.12],[1.04,.23,.1],[1.84,.176,.081],[2.36,.005,.004]]
    for(const side of [-1,1])for(const face of [-1,1]){
      for(let i=0;i<3;i++){
        const verts=[]
        for(const [y,r,h] of rows){
          for(const k of [i,i+1]){
            verts.push(side*r*[0,.36,.74,1][k],y,face*h*[.76,1,.61,0][k])
          }
        }
        const g=new T.PlaneGeometry(1,1,1,rows.length-1)
        g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
        g.computeVertexNormals()
        add(blade,g,[0x301546,0x654c83,0xede1ff][i])
      }
      horn(blade,light,rows.map(([y,r,h])=>[side*.36*r,y,face*h]),[.019,.025,.022,.016,.002],true)
    }
    for(const h of [-1,1]){
      horn(blade,metal,[[0,.44,0],[h*.29,.49,0],[h*.43,.67,0],[h*.44,.91,0]],[.141,.104,.068,0])
      add(blade,new T.OctahedronGeometry(1).scale(.116,.174,.055).translate(0,.58,h*.114),0xffce70,true)
    }
    for(const y of [-.32,-.21,.24,.35])band(blade,metal,0,y,0,.084,.043,1)
  }
  if(id>=3){
    animateEast=eastern(id,{body,head,halo,ball,band,arc,horn,plaque,light,dark,metal,mat})
  }else{
  const waist=fox?.29:king?.55:.48,shoulder=fox?.49:king?.86:.69
  ball(body,dark,0,.56,0,shoulder,.79,.44)
  plaque(body,[104,588,310,401],(u,v)=>{
    const a=u*1.56,r=shoulder+.11-(shoulder-waist)*v
    return [Math.sin(a)*r,1.05-v*1.16+.07*Math.abs(u),Math.cos(a)*(.56-.12*v)]
  })
  band(body,metal,0,.01,0,waist+.1,.13,1)
  ball(body,light,0,0,.47,.103,.12,.065,true)
  if(king){
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const h=.32+j*.21
        horn(body,j===2?metal:0xa36638,[[0,h-.11,.55],[s*.38,h,.52],[s*.72,h+.19,.31]],
          [.025,.046,.026])
      }
      for(let j=0;j<3;j++){
        const x=.12+j*.19
        add(body,new T.BoxGeometry(.145,.128,.062).translate(s*x,.01,.63-x*x*.72),dark)
        add(body,new T.OctahedronGeometry(.035).translate(s*x,.01,.677-x*x*.72),metal)
      }
    }
    add(body,new T.OctahedronGeometry(1).scale(.15,.23,.089).translate(0,.55,.61),light,true)
  }
  for(let i=0;i<12;i++){
    const a=i*tau/12
    plaque(body,[fox?137:87,676,142,314],(u,v)=>{
      const b=a+u*.274,r=waist+.05+v*(fox?.47:.38)
      return [Math.sin(b)*r,.04-v*(fox?1.2:.62)-v*.09*(1-Math.abs(u)),Math.cos(b)*r*.83]
    },8,6)
  }
  ball(head,dark,0,.04,-.04,.617,.69,.53)
  if(frost){
    // Raised overlapping lames follow the curve of the helmet down the nape.
    for(let j=-2;j<=2;j++){
      const x=j*.19,h=Math.sqrt(1-(x/.63)**2)
      const ridge=[[x,.68*h,.2],[x,.77*h,-.07],[x,.62*h,-.4*h],[x,.26*h,-.57*h],[x*1.12,-.17,-.62*h]]
      horn(head,j%2?0x466692:0x6988b4,ridge,[.036,.12,.141,.128,.012],false,.72)
      horn(head,metal,ridge.map(([x,y,z])=>[x,y+.063,z-.067]),[.01,.03,.042,.032,0])
    }
    ball(head,metal,0,.55,-.494,.152,.186,.078)
    ball(head,light,0,.557,-.54,.086,.122,.061,true)
  }
  const face=fox?[133,277,246,294]:king?[146,244,242,338]:[142,234,245,344]
  plaque(head,face,(x,v)=>{
    const r=(fox?.57:.62)*(1-(fox?.62:.33)*v**3)
    const nose=(fox?.23:.16)*Math.exp(-x*x*16-((v-.69)/.19)**2)
    return [x*r,.74-1.39*v,.22+.39*Math.sqrt(1-x*x)+nose-.13*(v-.4)**2]
  },36,32)
  for(const s of [-1,1]){
    const arm=new T.Group(),leg=new T.Group(),fan=new T.Group(),blade=new T.Group()
    body.add(arm,fan);root.add(leg);arm.add(blade)
    arms.push(arm);legs.push(leg);wings.push(fan);weapons.push(blade)
    arm.position.set(s*shoulder,.84,0);leg.position.set(s*.285,.86,0)
    fan.position.set(s*.24,.85,-.29);blade.position.set(0,-.85,.18)
    band(leg,dark,0,-.33,0,.215,.88,.86)
    band(leg,metal,0,-.46,0,.226,.061,1)
    ball(leg,dark,0,-.694,.09,.26,.18,.36)
    band(arm,dark,0,-.41,0,fox?.155:.24,.9,1)
    ball(arm,metal,0,-.83,.13,.198,.212,.22)
    ball(arm,dark,0,-.853,.20,.19,.17,.165)
    const r=fox?.25:.414
    ball(arm,dark,0,-.04,0,r,r,r)
    plaque(arm,[s<0?3:352,fox?626:553,157,266],(x,v)=>[r*Math.sin(x*1.6),r*(.88-1.78*v),r*(Math.cos(x*1.6)+.09)],14,10)
    band(arm,metal,0,-.26,0,r,.06)
    band(arm,metal,0,-.71,0,r*.7,.075)
    if(frost){
      for(let j=0;j<3;j++){
        const x=s*(.24-.08*j),z=.19-j*.17
        horn(arm,j===1?metal:0x558dbe,[[x,.11,z],[x+s*.19,.33,z-.04],[x+s*.35,.58+.1*j,z-.14]],[.156,.102,0])
        horn(arm,light,[[x,.1,z+.13],[x+s*.18,.33,z+.065],[x+s*.35,.58+.1*j,z-.14]],[.022,.034,0],true)
      }
      band(arm,0x284577,0,-.51,0,.255,.29,1)
      for(const y of [-.4,-.61])band(arm,metal,0,y,0,.269,.049,1)
      add(arm,new T.OctahedronGeometry(1).scale(.075,.14,.048).translate(0,-.5,.262),light,true)
    }
    if(king){
      // Shingled pauldrons with distinct rims, rivets and bracers.
      for(let j=0;j<3;j++){
        const y=.03-j*.146,radius=.482-j*.035
        band(arm,0x392b49,s*.06,y,0,radius,.18,.86)
        band(arm,metal,s*.06,y-.08,0,radius+.013,.036,1)
        for(let k=0;k<5;k++){
          const a=k*1.22
          add(arm,new T.OctahedronGeometry(.044).translate(s*.06+radius*Math.sin(a),y-.014,radius*Math.cos(a)),metal)
        }
      }
      band(arm,cloth,0,-.531,0,.266,.266,1.09)
      for(let j=0;j<3;j++)band(arm,metal,0,-.46-.083*j,0,.282,.023,1)
      horn(arm,metal,[[s*.3,.1,0],[s*.57,.4,0],[s*.7,.74,-.19]],[.175,.103,.004])
    }
    for(let q=0;q<3;q++){
      const x=.09+.115*q
      horn(arm,q===1?light:metal,[[s*x,0,0],[s*x*1.56,.24,-.09],[s*(x+.34),.36+.105*q,-.22]],[.108,.078,0],q===1)
    }
    const eyeX=fox?.245:.222,eyeY=fox?-.00:.026
    ball(head,light,s*eyeX,eyeY,.594,.051,.022,.018,true)
    if(!fox){
      horn(head,0xf9e5bf,[[s*.22,king?-.49:-.2,.59],[s*.32,-.36,.698],[s*.39,king?-.11:-.526,.692]],[.079,.048,0])
      const curve=[[s*.47,.29,-.04],[s*.82,.57,-.03],[s*1.025,1,-.01],[s*.975,1.38,.08],[s*.76,1.6,.17]]
      horn(head,frost?0x83cdff:dark,curve,[.172,.15,.096,.044,0])
      horn(head,frost?light:metal,curve.map(([x,y,z],i)=>[x,y,z+.18*(1-i/4)]),[.03,.043,.028,.017,0],frost)
      for(let j=0;j<4;j++){
        const a=j*.21
        horn(head,frost?0xd1e0ff:0x35223e,[[s*.37,.47-a,-.18],[s*.64,.31-a,-.32],[s*(.72+.12*j),.11-a,-.4],[s*(1+.1*j),.18-a,-.51]],[.173,.14,.085,0])
      }
    }else{
      plaque(head,[s<0?121:275,224,118,158],(x,v)=>[s*(.51-.195*v)+.233*x*(v+.04),1.08-.78*v,.31+.17*v+.073*(1-x*x)],12,12)
      for(let j=0;j<4;j++){
        const x=.56+j*.04
        horn(head,0x1b101c,[[s*.35,.52,-.21],[s*x,.17,-.16],[s*(x+.08),-.84,-.4],[s*(x+.54),-1.66,-.82]],[.18,.19,.115,.02])
      }
      for(let k=0;k<5;k++)ball(head,metal,s*.64,-.075-k*.126,.18,.033,.076,.04)
      horn(head,cloth,[[s*.64,-.62,.18],[s*.66,-.81,.2],[s*.75,-1.05,.15]],[.058,.07,.01])
    }
    for(let j=0;j<(fox?5:8);j++){
      const a=j*.45
      const x=fox?1.24+.73*Math.sin(a*2):.63+j*.102
      const end=fox?1.95-j*.92:-1.82+.074*j
      horn(fan,fox?(j%2?0xef5229:cloth):frost?(j%2?0x829ac5:0xd2e4ff):0x2d173e,
        [[0,.06,0],[s*x*.57,.41-j*.116,-.52],[s*x,end*.51,-.83],[s*(x+.26),end,-.93]],
        [.11,.26,.19,0],false,fox?.51:.83)
      if(fox||j%2===0)horn(fan,light,[[0,.13,0],[s*x*.63,.5-j*.124,-.43],[s*x,end*.51,-.68],[s*(x+.26),end,-.93]],[.022,.04,.031,0],true)
    }
    if(fox){
      ball(blade,light,0,.09,.18,.162,.195,.162,true)
      arc(blade,metal,0,.09,.16,.253,.029)
      for(let k=0;k<3;k++)horn(blade,0xffc043,[[0,0,.2],[s*.12,.28,.24],[s*.17,.51+k*.03,.23]],[.1,.055,0],true)
    }else if(king){
      band(blade,metal,0,.12,0,.064,1,1)
      band(blade,dark,0,.02,0,.069,.48,1)
      royalBlade(blade)
    }else if(s<0){
      const length=2.23
      band(blade,metal,0,.23,0,.064,2.33,1)
      band(blade,dark,0,.12,0,.063,.52,1)
      const z=1.15
      for(const side of [-1,1]){
        horn(blade,metal,[[0,z,0],[side*.23,z+.09,0],[side*.35,z+.34,0]],[.105,.063,0])
        horn(blade,light,[[side*.13,z+.06,.09],[side*.15,z+.43,.09],[0,length+.21,.09]],[.044,.029,0],true)
      }
      horn(blade,0xa2d9ff,[[0,z,0],[0,z+.25,0],[0,length,0],[0,length+.21,0]],[.13,.182,.104,0],false,.58)
      horn(blade,0x5276a7,[[0,z,0],[-.41,1.48,0],[-.53,1.84,0],[-.4,2.18,0]],[.16,.19,.11,0],false,.48)
      horn(blade,light,[[-.24,1.26,.06],[-.56,1.46,.07],[-.59,1.87,.05],[-.4,2.18,0]],[.043,.051,.033,0],true)
      for(const y of [-.83,-.64,.56,.88,1.04])band(blade,metal,0,y,0,.091,.052,1)
    }
  }

  for(let j=-2;j<=2;j++){
    const x=j*.209
    const top=(king?1.68:fox?1.39:1.06)-.226*Math.abs(j)
    horn(head,metal,[[x,.43,.27],[x*1.31,.81,.31],[x*1.64,top,.34]],[.133,.095,0])
  }
  plaque(head,[fox?115:174,fox?54:king?5:123,fox?284:180,fox?275:344],(x,v)=>
    [x*(fox?.77:king?.59:.43)*(.17+.83*Math.sin(Math.PI*v*.79)),(king?1.65:fox?1.37:1.31)-(king?1.13:.84)*v,.28+.29*(1-x*x)*v],20,18)
  if(king||fox){
    arc(halo,metal,0,0,0,1.41,.032)
    arc(halo,light,0,0,0,1.49,.012,true)
    for(let i=0;i<16;i++){
      const x=Math.cos(i*tau/16),y=Math.sin(i*tau/16)
      horn(halo,i%2?metal:light,[[x*1.29,y*1.29,0],[x*1.47,y*1.47,0],[x*1.72,y*1.72,0]],[0,.062,0],i%2===0)
    }
  }
  }
  for(const [parent,geos] of pieces){
    const mesh=new T.Mesh(mergeGeometries(geos),mat)
    parent.add(mesh)
    for(const g of geos)g.dispose()
  }
  pieces.clear()
  root.scale.setScalar([1.12,.85,1.66,1.36,1.04,1.4][id])
  let last=0
  const handBasis=new T.Quaternion(),edgeBasis=new T.Euler(0,0,0,'YXZ'),grip=V()
  const bladeRoll=new T.Quaternion(),bladeAxis=V(0,1,0)
  root.userData.animate=(t,walking,u=0,hit=0,air=0,state={})=>{
    const phase=t*(fox?4:7.7),stride=walking?Math.sin(phase):0
    const lift=state.casting?Math.min(1,u*2.5):0
    const slam=state.action?Math.sin(Math.PI*state.progress):0
    const recoil=state.exposed?Math.sin(Math.PI*state.progress):0
    const knock=Math.max(0,hit/.19)
    const charge=state.move==='rush'
    pulse.value=knock*knock*.57
    rage.value+=(+!!state.enraged-rage.value)*Math.min(1,Math.abs(t-last)*5)
    last=t
    if(animateEast)return animateEast(t,walking,u,hit,state)
    body.position.y=1.06+.044*Math.sin(phase)+Math.abs(stride)*.11-.146*lift-.19*recoil+(fox?.26:0)
    body.rotation.set(.065+.09*stride-.12*knock+(charge?.3:-.16)*lift+.38*slam+.27*recoil,
      .17*stride+.57*lift-.65*slam,.055*stride+.095*knock,'YXZ')
    head.rotation.set((state.phase==='intro'?.045:-.38)-.12*lift+.09*recoil,-.14*stride-.42*lift+.36*slam,.06*Math.sin(phase*.73))
    for(let i=0;i<2;i++){
      const s=i?1:-1
      const hand=arms[i]
      hand.rotation.set(-.34+stride*.46*s-(fox?1.57:1.37)*lift+.41*slam,
         s*(.17+.58*lift-.81*slam),s*(.32+.35*lift+(fox?.46:.03)+.066*Math.sin(phase)))
      legs[i].rotation.set(s*stride*.72,0,s*.16)
      legs[i].visible=!fox
      weapons[i].rotation.set(fox?0:(charge?1.96:.75)+.26*slam+(charge?.95:-.38)*lift,-s*.34,fox?0:s*.53)
      wings[i].rotation.set(.118*Math.sin(phase*.61+i)-.26*lift,0,s*(.085*Math.cos(phase*.7)-.27*lift-.23*rage.value))
    }
    halo.rotation.z=t*.32;halo.scale.setScalar(1+.17*lift+.13*rage.value)
    if(frost&&(state.move==='rime'||state.move==='glacier')&&(state.casting||state.action)){
      const sweep=state.move==='rime'
      const elapsed=state.action?state.progress*state.duration:0
      const load=state.casting?T.MathUtils.smoothstep(u,0,.8):1
      const stroke=T.MathUtils.smoothstep(elapsed,0,sweep?.16:.105)
      const relax=state.action?1-T.MathUtils.smoothstep(state.progress,sweep?.45:.42,1):1
      const brace=load*relax,down=stroke*brace,up=brace-down
      // The two attacks share a planted lead foot but use different planes of motion.
      body.position.y=1.06+(sweep?-.125*brace:.22*up-.26*down)
      body.rotation.set(.065+(sweep?.14*brace:-.19*up+.54*down),
        sweep?-.97*up+1.08*down:.28*up-.26*down,.10*up-.14*down,'YXZ')
      head.rotation.set(-.38-.58*body.rotation.x,-body.rotation.y*.69,.05*brace)
      legs[0].rotation.set(-.47*brace,0,-.16-.17*brace)
      legs[1].rotation.set(.39*brace,0,.16+.14*brace)
      arms[0].rotation.set(-.34-(sweep?.88*brace:2.15*up+.45*down),-.17+.32*down,-.35-.17*up)
      arms[1].rotation.set(-.34-.64*up+.37*down,.17-.64*down,.35+.73*brace)
      for(let i=0;i<2;i++)wings[i].rotation.set(-.45*up+.3*down,0,(i?1:-1)*(-.55*up-.22*down))
      const blade=weapons[0]
      handBasis.multiplyQuaternions(body.quaternion,arms[0].quaternion)
      grip.copy(blade.position).applyQuaternion(arms[0].quaternion).add(arms[0].position)
        .applyQuaternion(body.quaternion).add(body.position)
      const pitch=sweep?1.41*up+1.69*down:.46*up+2.18*down
      edgeBasis.set(Math.min(pitch,Math.acos(T.MathUtils.clamp((.06-grip.y)/2.44,-1,1))),
        sweep?-1.51*up+1.29*down:-.37*up+.24*down,0,'YXZ')
      blade.quaternion.setFromEuler(edgeBasis).premultiply(handBasis.invert())
      // Blend back to the resting polearm instead of snapping upright on recovery.
      blade.quaternion.slerp(handBasis.setFromEuler(edgeBasis.set(.75,.34,-.53,'XYZ')),1-brace)
    }
    if(king){
      const heavy=state.move==='mountain',side=state.move==='reverse'?1:-1
      const strike=heavy||state.move==='slash'||state.move==='reverse'
      const smooth=x=>T.MathUtils.smoothstep(x,0,1)
      const prep=heavy?smooth(u/.49):smooth(u/.68)
      const swing=state.casting?smooth((u-(heavy?.85:.68))/(heavy?.15:.32)):
        state.action?1-smooth((state.progress-.15)/.85):0
      const load=prep*(1-swing)
      const twist=side*(load*.62-swing*.85)
      if(strike&&(state.casting||state.action)){
        body.rotation.set(heavy?-.17*load+.54*swing:.12*swing,heavy?0:twist,.07*twist,'YXZ')
        body.position.y=1.06+.13*load-(heavy?.26:.14)*swing
        head.rotation.x=-.38+.18*load-.26*swing
        head.rotation.y=heavy?0:-twist*.67
        halo.rotation.z+=load*.44+swing*1.19
        halo.scale.setScalar(1+.26*load+.09*swing+.13*rage.value)
        wings.forEach((wing,i)=>wing.rotation.set(-.38*load+.12*swing,0,(i?1:-1)*(-.4*load+.19*swing-.23*rage.value)))
      }
      for(let i=0;i<2;i++){
        const sign=i?1:-1
        const hand=arms[i],blade=weapons[i]
        let pitch=1.67+.083*Math.sin(t*2+i),yaw=sign*.73,bank=sign*.31
        if(strike&&(state.casting||state.action)){
          const drive=heavy||sign===side
          hand.rotation.set(-.34-(drive?(heavy?1.83:1.17)*load+1.19*swing:.18*load),
            sign*(.17+.18*load-.59*swing),sign*(.35+.28*load),'YXZ')
          if(heavy){
            pitch-=1.09*load
            pitch+=.49*swing
            yaw=sign*(.73-.32*load-.8*swing)
            bank+=sign*.77*load
          }else if(drive){
            yaw+=sign*(.97*load-1.49*swing)
            pitch-=.46*load+.14*swing
          }else yaw+=sign*(.33*load+.51*swing)
        }else if(state.casting){
          pitch-=.7*lift
          yaw+=sign*.31*lift
        }
        // Express the edge in boss space so raising a pauldron cannot swing
        // the point through the crown. Limit downstroke by actual grip height.
        handBasis.multiplyQuaternions(body.quaternion,hand.quaternion)
        grip.copy(blade.position).applyQuaternion(hand.quaternion).add(hand.position)
          .applyQuaternion(body.quaternion).add(body.position)
        pitch=Math.min(pitch,Math.acos(T.MathUtils.clamp((.07-grip.y)/2.36,-1,1)))
        edgeBasis.set(pitch,yaw,0,'YXZ')
        blade.quaternion.setFromEuler(edgeBasis).multiply(bladeRoll.setFromAxisAngle(bladeAxis,bank))
          .premultiply(handBasis.invert())
      }
    }
  }
  root.userData.animate(0,false)
  return root
}
