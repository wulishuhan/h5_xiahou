// Stepped diffuse light and an inverted ink hull. Use the original UVs and
// vertex pigments for both versions of the rig, including the moving scarf.
export function prepareArmour(T,renderer,root,{enemy=false}={}){
  const clock={value:0},speed={value:0},weapon={value:0},coat={value:0},flash={value:0}
  const meshes=[]
  root.traverse(m=>{if(m.isMesh)meshes.push(m)})
  for(const m of meshes){
    const part=m.name||m.parent.name
    const group=m.parent===root?part:m.parent.name
    const tag=[part,group].join(' ')
    const map=m.material.map
    const forged=m.material.name==='Engraving'
    const woven=m.material.name==='Weave'
    const steel=m.material.name==='Iron'
    const face=m.material.name==='Portrait',skin=m.material.name==='Complexion'
    if(face&&map)map.anisotropy=4
    const detail=m.material.name==='Linework',mane=m.material.name==='Indigo'
    const blade=/regalia/i.test(tag)
    const cloth=/collar|ribbons|mantle/i.test(tag)
    const armor=forged||/guard|skirt|body|shin/i.test(tag)
    const hair=/plume/i.test(tag)
    const pelt=/mantle/i.test(tag)
    const fringe=woven&&/head/i.test(tag)
    const uniforms={uMap:{value:map},clock,speed,weapon,coat,flash}
    if(face){
      // Derive local portrait coordinates before skinning, for both rigs.
      m.geometry.computeBoundingBox()
      const {min,max}=m.geometry.boundingBox
      uniforms.faceBox={value:new T.Vector4((max.x+min.x)*.5,max.y,342/(max.x-min.x),417/(max.y-min.y))}
    }
    const vertexShader=`
      #ifdef FACE
        varying vec2 portrait;
        varying float faceTurn;
      #endif
      varying vec3 pigment,norm,viewDir; varying vec2 tex;
      uniform float speed,clock;
      #ifdef FACE
        uniform vec4 faceBox;
      #endif
      #include <common>
      #include <skinning_pars_vertex>
      void main(){
        tex=uv; pigment=color.rgb;
        vec3 v=position;
        #ifdef FACE
          portrait=vec2((position.x-faceBox.x)*faceBox.z,228.+(faceBox.y-position.y)*faceBox.w);
        #endif
        #ifdef FRINGE
          float wisp=smoothstep(.205,.49,abs(v.x));
          float f=clock*2.4+v.x*7.2-v.z*3.;
          v.y+=wisp*(.018*sin(f)+.009*cos(1.6*f)+.04*speed);
          v.z-=wisp*(.017*cos(f)+.095*speed);
        #endif
        #ifdef WIND
          #ifdef USE_SKINNING
            float w=clamp(${hair?'(-v.z-.19)*1.5':'(1.47-v.y)*.87'},0.,1.65);
          #else
            float w=clamp(${hair?'-v.z * 1.55':'-v.y * .92'},0.,1.65);
          #endif
          float phi=clock*3.3-3.3*w+v.x*2.;
          float amp=w*w*${hair?'.57':pelt?'.42':'.91'};
          v+=amp*vec3(.059*sin(phi),.026*sin(phi+.7)+.14*speed,.048*cos(phi)-.17*speed);
        #endif
        vec3 transformed=v, objectNormal=normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        #ifdef FACE
          vec3 axisX=vec3(1.,0.,0.);
          #ifdef USE_SKINNING
            axisX=mat3(skinMatrix)*axisX;
          #endif
          faceTurn=normalize(normalMatrix*axisX).z;
        #endif
        vec4 mv=modelViewMatrix*vec4(transformed,1.);
        vec3 n=normalize(normalMatrix*objectNormal);
        norm=n; viewDir=-mv.xyz;
        #ifdef INK
          mv.xy+=normalize(n.xy+vec2(.00001))*min(1.,length(n.xy)*2.)*${enemy?'.017':fringe?'.0017':(woven||forged)?'.004':face?'.0055':mane?'.0085':'.008'};
          mv.z-=.009;
        #endif
        gl_Position=projectionMatrix*mv;
      }`
    const fragmentShader=`
      #ifdef FACE
        varying vec2 portrait;
        varying float faceTurn;
      #endif
      varying vec3 pigment,norm,viewDir; varying vec2 tex;
      uniform sampler2D uMap;
      uniform float flash,coat,weapon,clock;
      void main(){
        #ifdef INK
          gl_FragColor=vec4(.003,.004,.012,1.);
        #else
          vec3 n=normalize(norm),v=normalize(viewDir);
          if(!gl_FrontFacing)n=-n;
          vec3 base=pigment;
          #ifdef PAINT
            base=texture2D(uMap,tex).rgb;
          #endif
          // Vertex pigments are linear sRGB. Quantise the light, never the painted hue.
          vec3 c=base;
          float y=dot(c,vec3(.28,.58,.14));
          #ifdef CLOTH
            if((c.b>c.r || c.r>c.g*2.) && coat>.5)c=y*(coat>1.5?vec3(4.1,.32,.12):vec3(.13,1.48,2.9));
          #endif
          #ifdef ARMOR
            if(coat>.5&&c.b>c.r*.86)c=mix(c,y*(coat>1.5?vec3(2.5,.74,.27):vec3(.21,1.2,2.72)),.84);
          #endif
          #ifdef BLADE
            if(c.b>c.r || abs(c.b-c.r)<.08){
              if(weapon>.5)c=mix(c,(.15+y)*(weapon>1.5?vec3(3.,.195,.03):vec3(.03,1.51,2.45)),.92);
              else c*=vec3(1.04,1.08,1.14);
            }
          #endif
          float light=dot(n,normalize(vec3(-.54,.73,.62)));
          float lit=smoothstep(.09,.118,light);
          float gleam=smoothstep(.74,.764,light);
          vec3 ramp=mix(vec3(.37,.39,.60),vec3(1.04,1.,.96),lit)+gleam*vec3(.23,.2,.16);
          float rim=1.-smoothstep(.105,.178,abs(dot(n,v)));
          #ifdef FACE
            float plane=smoothstep(-.12,-.074,light);
            ramp=mix(vec3(.86,.62,.60),vec3(1.09,1.045,1.),plane);
            #ifdef PAINT
              // The design sheet's first head is centred at (351,522) at eye level.
              float x=portrait.x, ax=abs(x), py=portrait.y;
              float limit=132.-.42*max(0.,py-546.)-.75*max(0.,py-590.);
              float mask=(1.-smoothstep(limit-8.,limit+4.,ax))*(1.-smoothstep(612.,630.,py));
              mask*=1.-smoothstep(559.,577.,py)*(1.-smoothstep(-108.,-80.,x));
              vec3 skinColor=vec3(.62,.383,.326)-.083*smoothstep(52.,163.,ax);
              c=mix(skinColor,c,mask);
              float iris=length((vec2(ax,py)-vec2(77.,522.))/24.);
              float sockets=(1.-smoothstep(26.,40.,abs(py-519.)))*smoothstep(15.,44.,ax);
              float turn=smoothstep(.12,.41,abs(faceTurn))*(1.-smoothstep(.63,.97,abs(faceTurn)));
              float bridge=-7.-.18*max(0.,529.-py)-7.*exp(-pow(abs(py-559.)*.12,2.))+7.*smoothstep(559.,571.,py);
              float side=sign(faceTurn)*x;
              float castWeight=(1.-smoothstep(bridge-2.,bridge+2.,side))*turn*(1.-smoothstep(599.,642.,py));
              float shade=smoothstep(-.32,.16,dot(n,normalize(vec3(.80,.53,.67))));
              shade=mix(shade,1.,.46+.40*turn);
              shade=mix(shade,.04,castWeight*(1.-.51*sockets));
              ramp=mix(vec3(.49,.36,.37),vec3(1.085,1.05,1.045),shade);
              ramp*=.78+.22*smoothstep(385.,465.,py-.14*ax);
              c+=vec3(.062,.021,.001)*(1.-smoothstep(.52,1.,iris))*smoothstep(.05,.33,c.r);
            #endif
            rim*=.19;
          #endif
          #ifdef SKIN
            ramp=mix(vec3(.58,.34,.32),vec3(1.07,.94,.87),smoothstep(-.24,.63,light));
            ramp+=.075*gleam;
            rim*=.16;
          #endif
          #ifdef STEEL
            float highlight=step(.946,dot(n,normalize(vec3(-.34,.80,.56)+v)));
            float band=dot(reflect(-v,n),normalize(vec3(.23,.84,.42)));
            ramp*=.74+.22*smoothstep(-.3,.28,band)+.46*smoothstep(.56,.605,band);
            c+=gleam*.08*vec3(1.,.84,.55)+highlight*.56*vec3(1.,.94,.7);
            c+=vec3(.24,.31,.4)*(1.-smoothstep(.02,.055,abs(band-.46)))*.55;
          #endif
          #ifdef MANE
            ramp=mix(vec3(.39,.40,.58),vec3(1.31,1.22,1.15),smoothstep(.32,.35,light));
            c+=vec3(.034,.052,.089)*smoothstep(.78,.85,light)+vec3(.11,.15,.21)*pow(1.-abs(dot(n,v)),4.)*smoothstep(.12,.56,n.y);
          #endif
          #ifdef BLADE
            ramp=mix(ramp,vec3(1.20),.59);
          #endif
          #ifdef ENGRAVED
            ramp=mix(vec3(.43,.45,.54),vec3(1.11,1.04,.96),smoothstep(-.09,.24,light))+.13*gleam;
            float polish=pow(max(0.,dot(n,normalize(v+vec3(-.53,.81,.57)))),35.);
            c+=polish*vec3(.24,.18,.11)*(.24+min(y*5.,1.));
            c+=vec3(.09,.06,.026)*smoothstep(.21,.68,y)*smoothstep(.25,.65,n.y);
            rim*=.36;
          #endif
          #ifdef WOVEN
            ${hair?'if(tex.x<.5)c*=vec3(.53,.48,.43);':''}
            ramp=mix(vec3(.54,.47,.57),vec3(1.21,1.12,1.1),lit)+gleam*.12;
            rim*=.35;
          #endif
          #ifdef FRINGE
            // Break up the specular band in the direction of each swept lock.
            float u=tex.x+.0019*sin(tex.y*29.+tex.x*42.);
            float footprint=fwidth(u);
            float fibre=sin(u*1270.)*(1.-smoothstep(.00065,.0024,footprint))
                       +.51*sin(u*2890.)*(1.-smoothstep(.00032,.00108,footprint))
                       +.37*sin(u*511.)*(1.-smoothstep(.0018,.006,footprint));
            float streak=dot(n,normalize(vec3(-.48,.78,.50)+v));
            float band=abs(tex.y-.192+.034*sin(tex.x*82.)+.009*fibre);
            float sheen=(1.-smoothstep(.006,.046,band))*smoothstep(.25,.88,streak);
            float broad=pow(max(0.,streak),21.);
            c=mix(c,vec3(y),.39)*vec3(.35,.327,.325);
            c+=vec3(.058,.043,.038)*(.46*broad+1.12*sheen)*max(.12,1.+.46*fibre);
            c*=.94+.06*sin(462.*u);
            ramp=mix(vec3(.56,.46,.45),vec3(1.08,1.04,1.02),smoothstep(.12,.25,light));
            rim*=.41;
          #endif
          #ifdef LINEWORK
            ramp=vec3(1.);
            rim=0.;
          #endif
          c=c*ramp+rim*mix(vec3(.046,.109,.22),vec3(.28,.12,.047),smoothstep(-.28,.28,n.x));
          #if defined(WOVEN) || defined(ENGRAVED) || defined(STEEL)
            float fresnel=pow(1.-abs(dot(n,v)),3.4);
            #ifdef FRINGE
              fresnel*=.26;
            #endif
            c+=fresnel*(vec3(.68,.15,.052)*smoothstep(.43,.9,n.x)+vec3(.23,.24,.32)*smoothstep(.4,.95,n.y-.33*n.x));
          #endif
          c=mix(c,vec3(1.,.86,.5),flash);
          gl_FragColor=vec4(max(c,vec3(0.)),1.);
        #endif
        #include <colorspace_fragment>
      }`
    const defines={}
    for(const [name,yes] of Object.entries({FRINGE:fringe,ENGRAVED:forged,WOVEN:woven,WIND:(cloth&&!/collar/i.test(tag))||hair,LINEWORK:detail,MANE:mane,BLADE:blade,STEEL:steel,PAINT:map,FACE:face,SKIN:skin,CLOTH:cloth,ARMOR:armor}))
      if(yes)defines[name]=1
    const options={vertexShader,fragmentShader,uniforms,defines,vertexColors:true}
    if(fringe)options.extensions={derivatives:true}
    m.material=new T.ShaderMaterial({...options,side:woven||forged?T.DoubleSide:T.FrontSide})
    if(detail)continue
    const Hull=m.isSkinnedMesh?T.SkinnedMesh:T.Mesh
    const ink=new Hull(m.geometry,new T.ShaderMaterial({...options,side:T.BackSide,defines:{...defines,INK:1}}))
    if(m.isSkinnedMesh){
      ink.bind(m.skeleton,m.bindMatrix)
      m.frustumCulled=ink.frustumCulled=false
    }
    ink.raycast=()=>{}
    m.add(ink)
  }
  return {
    outfit(w,a){weapon.value=w;coat.value=a},
    animate(t,v,hit=0){clock.value=t;speed.value=v;flash.value=hit}
  }
}

// The high detail, unskinned turntable mesh only needs its relaxed pose.
export function bindPortrait(root){
  const part=k=>root.getObjectByName(k)
  const body=part('body'),head=part('head'),plume=part('plume'),tails=part('ribbons')
  const base=body.position.y,guardY=part('guardR').position.y
  const sword=part('regalia'),right=part('armR'),wrist=part('wristR')
  const local=wrist.quaternion.clone(),aim=local.clone()
  part('legL').rotation.y=.28
  part('legR').rotation.y=-.47
  part('legR').position.z+=.047
  part('legL').position.z-=.047
  part('armL').rotation.set(.26,-.18,.085,'YXZ')
  part('wristL').rotation.set(-.45,.11,-.23)
  part('guardR').rotation.set(-.23,0,-.08)
  part('guardL').rotation.x=.07
  return (time,cover=false,front=false)=>{
    const breath=Math.sin(2.4*time)
    body.rotation.set(.09-.018*breath,cover?.55:.34,-.06+.012*breath,'YXZ')
    body.position.y=base+.014*breath
    head.rotation.set((cover?.094:.082)+.014*breath,(cover?-1.016:-.604)+.032*Math.sin(time*1.4),cover?.412:.116,'YXZ')
    part('guardR').position.y=guardY-(cover?.018:0)
    if(front){
      body.rotation.set(0,0,0)
      head.rotation.set(0,0,0)
    }
    right.rotation.set(-.64+.039*breath,.04,-.20,'YXZ')
    wrist.rotation.set(-.28,.1,.41,'XYZ')
    // Keep the cutting edge in guard as elbow and chest rise with breathing.
    local.copy(body.quaternion).multiply(right.quaternion).multiply(wrist.quaternion).invert()
    aim.setFromEuler(body.rotation.clone().set(.04,1.78,-.54+.041*breath,'ZXY'))
    sword.quaternion.copy(local).multiply(aim)
    part('grasp').quaternion.copy(sword.quaternion)
    plume.rotation.x=.043*Math.sin(3*time)
    tails.rotation.y=.066*Math.sin(time*2.9)
  }
}
export const contacts={parry:.33,vault:.63,riposte:.36,cut:.295,back:.37,spin:.445,cleave:.33,rise:.39,fire:.40,storm:.43,wolf:.24}
export const easeInOut=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function rootMotion(gimbal,name,t){
  const roll=name==='roll',tuck=roll?Math.sin(Math.PI*t):0
  gimbal.rotation.set(roll?Math.PI*2*easeInOut((t-.05)/.89):0,0,tuck*.42,'YXZ')
  // Keep the feet close to the floor during the load, then release the hips.
  if(name==='hold'||name==='cleave'){
    const k=name==='hold'?easeInOut(t*1.55):1-easeInOut(t/.33)
    const strike=name==='cleave'?easeInOut(t/.33)*(1-easeInOut((t-.43)/.57)):0
    gimbal.rotation.set(-.12*k+.21*strike,-.24*k+.19*strike,.09*k-.06*strike,'YXZ')
    gimbal.position.y=1.03-.12*k-.17*strike
    return
  }
  if(name==='drive'||name==='wolf'){
    const reach=easeInOut(t/.23)*(1-easeInOut((t-.61)/.39))
    const stop=Math.sin(Math.PI*easeInOut((t-.64)/.36))
    gimbal.rotation.set(.23*reach-.085*stop,-.19*reach,.11*reach,'YXZ')
    gimbal.position.y=1.03-.16*reach-.079*stop
    return
  }
  if(name==='cut'||name==='back'||name==='spin'){
    const at=contacts[name],side=name==='back'?-1:1,spin=name==='spin'
    const load=Math.sin(Math.PI*Math.min(1,t/at))
    const follow=easeInOut((t-at+.06)/.22)*(1-easeInOut((t-at-.17)/(.83-at)))
    const brace=Math.sin(Math.PI*easeInOut(t))
    gimbal.rotation.set(-.1*load+.115*brace,side*(-.22*load+(spin?.36:.25)*follow),
      side*(.13*load-.14*follow),'YXZ')
    gimbal.position.y=1.03-(spin?.135:.074)*load-.047*brace+.043*follow
    return
  }
  if(name==='vault'){
    const flight=Math.sin(Math.PI*Math.min(1,t/.63))
    gimbal.rotation.x=-.32*flight+.24*Math.sin(Math.PI*Math.max(0,(t-.63)/.37))
    gimbal.rotation.y=-.5*flight
    gimbal.position.y=1.03+.77*flight-.12*Math.sin(Math.PI*Math.max(0,(t-.63)/.37))
    return
  }
  if(name==='riposte'){
    const bend=Math.sin(Math.PI*easeInOut(t))
    gimbal.rotation.set(.14*bend,-.55*Math.sin(2*Math.PI*t),-.16*bend,'YXZ')
    gimbal.position.y=1.03-.13*bend
    return
  }
  gimbal.position.y=1.03-.36*tuck+(name==='rise'?.56*Math.sin(Math.PI*t):0)
}
