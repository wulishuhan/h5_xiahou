import {jadeSpine} from './wyrm'
import * as T from 'three'
// Local +Z is forward. Each articulated group is batched by the lord atlas builder.
export function eastern(id,{body,head,halo,ball,band,arc,horn,plaque,light,dark,metal,mat}){
  const pi=Math.PI, sin=Math.sin,cos=Math.cos
  function joint(parent,x,y,z){
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
  }
  function shell(g,x,y,z,r,h,d,rect){
    plaque(g,rect,(u,v)=>{
      const a=u*1.68,k=.8+.2*sin(pi*v)
      return [x+r*sin(a)*k,y+h*(.5-v),z+d*cos(a)*k]
    })
  }
  function jewel(g,x,y,z,r){
    ball(g,metal,x,y,z,r*1.4,r*1.4,r)
    ball(g,light,x,y,z+r*.65,r,r,r*.68,true)
  }
  const legs=[],arms=[],tips=[],wings=[];let spine,pearl,tail,jaw
  const crab=id===3,bird=id===4
  if(crab){
    head.position.set(0,.32,.41)
    ball(body,dark,0,.14,-.16,1.28,.7,.92)
    for(let j=0;j<4;j++){
      const r=1.27-j*.12
      ball(body,j%2?0x126374:metal,0,.25+j*.16,-.23,r,.3,r*.7)
    }
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const leg=joint(body,s*.83,0,(j-1)*.56-.15)
        legs.push(leg)
        const k=s*(1.02-Math.abs(j-1)*.2)
        horn(leg,0x116273,[[0,0,0],[k,.26,.13*(j-1)],[k*1.42,-.84,(j-1)*.52]],[.22,.16,.025])
        ball(leg,metal,k,.24,.13*(j-1),.195,.2,.2)
        horn(leg,light,[[0,.2,.08],[k,.4,.13*(j-1)],[k*1.37,-.65,(j-1)*.52]],[.032,.045,0],true)
      }
      const arm=joint(body,.92*s,.08,.35);arms.push(arm)
      horn(arm,metal,[[0,0,0],[.62*s,0,.27],[.67*s,.2,.83]],[.25,.23,.3])
      ball(arm,0x167284,.67*s,.26,.88,.55,.55,.63)
      shell(arm,.67*s,.28,.9,.56,.8,.65,[94,610,310,321])
      arc(arm,metal,.67*s,.29,1.22,.434,.033)
      for(let j=0;j<6;j++){
        const a=j*pi/3
        ball(arm,light,.67*s+cos(a)*.43,.29+sin(a)*.43,1.26,.038,.038,.038,true)
      }
      const tip=joint(arm,.67*s,.28,1.15);tips.push(tip)
      for(const k of [-1,1]){
        const jaw=joint(tip,0,0,0)
        horn(jaw,metal,[[0,0,0],[s*k*.37,.14,.46],[s*k*.26,.23,1.04],[0,.26,1.33]],[.25,.23,.12,0])
        horn(jaw,light,[[0,.23,.1],[s*k*.37,.35,.49],[s*k*.28,.31,1.05]],[.04,.07,0],true)
        for(let j=0;j<3;j++)horn(jaw,0xd6f1da,[[s*k*.29,.12,.5+.18*j],[s*k*.17,.12,.56+.18*j]],[.1,0])
      }
      for(let j=0;j<3;j++)horn(body,metal,[[s*(.54+j*.22),.55,-.18],[s*(.86+j*.24),1.15-j*.14,-.45],[s*(1.02+j*.26),1.63-j*.22,-.72]],[.22,.14,0])
    }
  }else if(bird){
    head.position.set(0,1.14,.13);halo.position.set(0,1.28,-.66)
    arc(halo,metal,0,0,0,1.21,.055);arc(halo,light,0,0,0,1.13,.019,true)
    for(let j=0;j<24;j++){
      const a=j*pi/12,r=j%2?1.35:1.53
      horn(halo,metal,[[cos(a)*1.13,sin(a)*1.13,0],[cos(a)*r,sin(a)*r,0]],[.079,0])
    }
    ball(body,dark,0,.22,0,.65,.79,.5)
    for(let j=0;j<14;j++){
      const a=j*pi/7
      plaque(body,[60,651,201,354],(x,v)=>{
        const r=.47+.46*v,t=a+.246*x
        return [r*sin(t),.58-1.52*v+.23*x*x,r*cos(t)]
      },8,9)
      ball(body,j%3?0x94391e:metal,.67*sin(a),.64-.28*cos(a),.62*cos(a),.14,.14,.14)
    }
    for(const s of [-1,1]){
      const w=joint(body,s*.38,.61,-.49);wings.push(w)
      for(let j=0;j<12;j++){
        const y=1.9-j*.24,x=3.08-.11*j
        const feather=joint(w,0,0,0)
        horn(feather,j%2?0x24213a:0x131120,[[0,0,0],[s*x*.65,y*.48+.2,-.23],[s*x,y,-.75]],[.15,.24,0],false,.54)
        horn(feather,j%2?metal:light,[[s*x*.54,y*.36+.2,-.11],[s*x*.84,y*.75,-.41],[s*x,y,-.73]],[.056,.086,0],j%2===0)
      }
      const arm=joint(body,s*.59,.53,0);arms.push(arm)
      horn(arm,0x6f2520,[[0,0,0],[s*.32,-.43,.25],[s*.12,-.58,.76]],[.19,.32,.39])
      jewel(arm,s*.12,-.58,.78,.183)
      arc(arm,metal,s*.12,-.58,.958,.24,.021)
      for(let j=0;j<9;j++){
        const a=j*2*pi/9
        ball(arm,0x511d13,s*.12+.236*cos(a),-.58+.236*sin(a),.975,.05,.05,.05)
      }
      for(let j=0;j<3;j++)horn(arm,metal,[[s*.12,-.58,.92],[s*(j-1)*.13,-.29,1.11],[s*(j-1)*.09,-.08,1.08]],[.078,.05,0])
    }
  }else{
    head.position.set(0,1.67,.63)
    tail=joint(body,0,0,0)
    spine=jadeSpine(body,head,mat,tail)
    // Split jade eclipse behind the neck. The open sectors frame the head
    // without filling in the space the player sees through during a dive.
    for(const s of [-1,1]){
      const crest=joint(body,s*.29,1.64,-.72)
      wings.push(crest)
      const bow=(a,r,z)=>[s*r*cos(a),r*sin(a),z]
      const rib=(r,z,start,end)=>Array.from({length:10},(_,i)=>bow(start+(end-start)*i/9,r,z))
      horn(crest,0x125963,rib(1.67,0,-.66,1.31),[0,.092,.13,.14,.055,0])
      horn(crest,0xf8c66b,rib(1.75,.034,-.7,1.33),[0,.042,.045,.034,0])
      horn(crest,light,rib(1.57,.061,-.51,1.17),[0,.022,.024,.012,0],true)
      for(let j=0;j<6;j++){
        const a=-.42+j*.25,reach=1.99+.64*sin((j+1)*pi/7)
        const blade=[bow(a,1.68,-.04),bow(a+.024,1.91,-.18),bow(a+.14,reach,-.51),bow(a+.27,reach+.15,-.89)]
        horn(crest,j%2?0x266f71:0x103c4c,blade,[.057,.156,.074,0],false,.64)
        horn(crest,0xfed790,blade.map(([x,y,z],k)=>[x,y+.09*(1-k/3),z+.083*(1-k/3)]),[.034,.045,.026,0])
        horn(crest,light,[bow(a+.08,1.84,.004),bow(a+.14,2.04,-.21),bow(a+.29,reach+.36,-.78)],[.012,.023,0],true)
      }
      jewel(crest,s*1.65,.25,.11,.133)
      for(let j=0;j<3;j++){
        const span=1-j*.21
        const path=[[0,0,0],[s*.19,span*.25,.2],[s*.41,span*.51,.64],[s*.49,span*.4,1.29-j*.19],[s*.63,span*.47,1.85-.29*j]]
        horn(tail,j===1?0x177878:0xe7b46d,path,[.075,.135,.111,.055,0],false,.68)
        horn(tail,light,path.map(([x,y,z])=>[x,y+.08,z]),[.014,.03,.018,.011,0],true)
      }
    }
    jaw=joint(head,0,-.238,.18)
    ball(jaw,0x103b37,0,-.31,.46,.31,.151,.45)
    ball(jaw,0x4a1722,0,-.231,.51,.245,.074,.345)
    pearl=joint(head,0,-1.12,.89)
    ball(pearl,0x063341,0,0,0,.153,.153,.153)
    ball(pearl,light,-.025,.026,.087,.094,.094,.092,true)
    arc(pearl,metal,0,0,.016,.207,.018)
    arc(pearl,0xffebb0,0,0,.015,.259,.007)
    horn(head,metal,[[0,.58,.62],[0,1.08,.28],[0,1.52,-.14]],[.15,.09,0])
    jewel(head,0,.78,.526,.083)
    for(const s of [-1,1]){
      // Hooked ivory canines, cheek plates and layered brows remain readable
      // from the side, where the portrait relief is foreshortened.
      horn(head,0x174e47,[[s*.53,.01,.15],[s*.48,-.17,.52],[s*.32,-.28,.99],[s*.21,-.27,1.21]],[.26,.226,.148,.068])
      horn(head,0xffedd0,[[s*.254,-.331,1.133],[s*.244,-.443,1.18],[s*.195,-.62,1.14]],[.072,.049,0])
      for(let j=0;j<4;j++){
        const x=s*(.227+.014*j),z=.76-j*.108
        horn(jaw,0xe7ce93,[[x,-.232,z],[x*1.09,-.159,z+.032],[x,-.098,z+.047]],[.038,.024,0])
      }
      horn(jaw,metal,[[s*.06,-.436,.83],[s*.26,-.367,.62],[s*.312,-.25,.26],[s*.43,-.11,.09]],[.015,.045,.046,0])
      for(let k=0;k<3;k++){
        const y=.23+k*.07
        horn(head,k===0?0xffebcb:0xc1d5bd,[[s*.413,y+.135,.54],[s*.567,y+.235,.448],[s*.679,y+.318,.36],[s*(.94-k*.07),y+.58,.09]],[.01,.038,.047,0])
        horn(head,0xcfa253,[[s*.52,-.13*k,.51],[s*.68,.03-.12*k,.22],[s*1.04,.24-.14*k,-.14]],[.025,.048,0])
      }
      const crown=[[s*.46,.39,0],[s*.96,.95,-.3],[s*.88,1.36,-.61],[s*1.41,1.93,-1.19]]
      horn(head,metal,crown,[.19,.146,.094,0])
      horn(head,light,crown.map(([x,y,z],i)=>[x,y,z+[.18,.139,.095,0][i]]),[.032,.03,.018,0],true)
      horn(head,metal,[[s*.94,.91,-.3],[s*1.34,1.14,-.51],[s*1.52,1.47,-.68]],[.122,.083,0])
      horn(head,metal,[[s*.9,1.23,-.48],[s*.71,1.69,-.66]],[.1,0])
      horn(head,metal,[[0,.67,.54],[s*.33,.77,.45],[s*.65,.59,.34]],[.045,.065,0])
      for(let j=0;j<19;j++){
        const k=j/18,bend=.19*sin(j*4.26)
        const path=[[s*.46,.72-1.28*k,.06],[s*(.75+bend*.52),.72-k*1.22,.02],[s*(.93+bend),.88-1.6*k,-.29],[s*(1.04+bend),1.27-1.85*k,-.63]]
        horn(head,[0x719882,0xe8dfbe,0xeee9cf,0x889a88][j%4],path,[.081,.114,.082,0])
      }
      for(let j=0;j<3;j++)horn(head,0xe8d6a6,[[.24*s,-.31,.73],[s*(.41-j*.1),-.62,.86],[s*(.32-j*.13),-.97-.12*j,.58]],[.06,.048,0])
      const whisker=joint(head,s*.21,-.22,1.15);tips.push(whisker)
      horn(whisker,0xffebb4,[[0,0,0],[s*.64,.19,.17],[s*1.16,-.47,.2],[s*1.83,-.34,-.28],[s*1.94,.07,-.49],[s*1.73,.24,-.74]],[.033,.024,.017,.012,.008,0])
      horn(whisker,light,[[0,.01,0],[s*.73,.13,.12],[s*1.12,-.36,.11],[s*1.69,-.42,-.19]],[.017,.012,.008,0],true)
      const arm=joint(body,s*.27,.73,0);arms.push(arm)
      for(let k=0;k<3;k++){
        const ring=joint(arm,s*(.91+.044*k),-.32-.04*k,-.02+k*.105)
        ring.rotation.y=s*.36
        arc(ring,metal,0,0,0,.207,.03)
      }
      horn(arm,0x13765f,[[0,0,0],[s*.75,-.2,-.41],[s*1.06,-.45,.38]],[.19,.159,.23])
      for(let j=-1;j<=1;j++)horn(arm,metal,[[s*1.06,-.45,.38],[s*(1.06+.22*j),-.39,.63],[s*(1+.24*j),-.62,.84]],[.11,.08,0])
    }
  }
  ball(head,dark,0,0,-.11,.72,.76,.63)
  for(const s of [-1,1]){
    if(crab){
      horn(head,0x174555,[[.49*s,.32,0],[.96*s,.86,-.1],[1.05*s,1.27,-.27]],[.32,.15,0])
      horn(head,metal,[[.6*s,.49,.19],[.91*s,.86,.07],[1.05*s,1.27,-.27]],[.09,.067,0])
      horn(head,0xe7d8b2,[[.49*s,-.13,.48],[.42*s,-.45,.71],[.17*s,-.64,.84]],[.098,.08,0])
    }else if(bird){
      for(let j=0;j<4;j++)horn(head,0x282233,[[s*.5,.13-j*.13,0],[s*.77,.19-j*.18,0],[s*.97,.36-j*.25,-.17]],[.2,.14,0])
      jewel(head,s*.7,.35,.27,.082)
    }
    for(let j=0;j<3;j++){
      const x=.19*j+.11,r=1.33-.16*j
      horn(head,metal,[[s*x,.52,.12],[s*x*1.27,.97-.14*j,.18],[s*x*1.72,r,.09]],[.16,.084,0])
    }
  }
  const face=crab?[53,132,406,498]:bird?[79,103,354,523]:[72,153,368,518]
  plaque(head,face,(x,v)=>{
    const w=(crab?1.1:.79)*(.81+.19*sin(pi*v)-(crab?.11:.38)*v**4)
    const muzzle=(crab?.17:bird?.54:.65)*Math.exp(-x*x*8-((v-.76)/.22)**2)
    return [x*w,(crab?.78:1.01)-(crab?1.44:1.8)*v-.29*x*x*(1-v)**5+.19*x*x*v**5,.11+.58*Math.sqrt(1-x*x)+muzzle-.29*(1-v)**6]
  },40,36)
  return (t,walking,u,hit,state)=>{
    const p=state.progress||0,wind=state.casting?sin(u*pi*.5):0,a=state.action?p:0
    const ease=state.action?sin(pi*a):0,rest=state.exposed?sin(pi*p):0
    const power=state.casting?wind:state.action?(1-a)**2:0
    const intro=state.phase==='intro'?sin(pi*p):0,rage=state.enraged?1:0
    const step=walking?sin(10*t):0,flinch=Math.max(0,hit/.19)
    const slam=state.move==='breach',dive=state.move==='sunfall',sweep=state.move==='tail'
    const fall=state.move==='skyfall',storm=state.move==='storm',breath=state.move==='breath'
    const smooth=T.MathUtils.smoothstep
    // The arc peaks before contact. Ground travel itself is handled by lordStep.
    const ascent=fall?(state.casting?smooth(u,.12,1):state.action?1-smooth(a,.18,.65):0):0
    const landing=fall&&state.action?sin(pi*smooth(a,.65,1)):0
    const summon=storm?(state.casting?wind:state.action?1-smooth(a,.52,1):0):0
    const charge=state.casting?wind:state.action?1-smooth(a,0,.36):0
    const exhale=breath&&state.action?sin(pi*smooth(a,0,1)):0
    const lift=crab&&slam?2.34*sin(pi*Math.min(1,a/.72)):bird&&dive?2.16*power:0
    body.position.y=(crab?.91:bird?1.53:1.04)+lift+.07*sin(t*3.7)-.2*rest-(crab?.22:0)*wind
    body.rotation.set(-.16*flinch+.23*rest+(bird?.41*ease:0),sweep&&state.action?2*pi*a:.11*step,(crab?.058*step:.085*sin(t*2.3)))
    head.rotation.set((state.phase==='intro'?.02:-.43)+.18*rest-.23*power+.16*ease,.1*sin(t*3),.07*sin(t*2))
    halo.rotation.z=t*.39+power*.9
    legs.forEach((leg,j)=>{
      const beat=t*10+j*2.09+(j<3?0:pi),side=j<3?-1:1
      leg.rotation.z=side*((walking?.28*Math.max(0,sin(beat)):0)+.27*wind-.22*ease+.045*cos(t*3+j))
      leg.rotation.y=side*(walking?.35*cos(beat):.12*power)
    })
    arms.forEach((arm,j)=>{
      const s=j?1:-1
      if(crab){
        const snap=slam?ease:Math.sin(pi*Math.min(1,a*1.33))
        arm.rotation.set(-.72*power+.32*snap-.55*intro+.085*sin(3*t+j),s*(.76*power-.68*snap+.08*intro),s*(.11*step+.32*power))
        tips[j].rotation.x=-.46*power+.55*snap
        tips[j].children.forEach((jaw,k)=>jaw.rotation.y=s*(k?1:-1)*(.12+.47*power+.18*intro))
      }else if(bird){
        arm.rotation.set(-.51-1.89*power+.5*ease,s*(.48*power-.54*ease),s*(.12+.59*power))
        wings[j].children.forEach((feather,k)=>{
          feather.rotation.z=s*(.092*sin(t*5-k*.29)+.16*wind*(1-k/6))
          feather.rotation.y=s*(.14*cos(t*4-k*.33)+.41*ease*k/11)
        })
        wings[j].rotation.set(.14*sin(t*4),s*(.33*sin(t*(walking?8:4))-.91*ease),s*(.14*sin(t*4)+.53*power-.44*ease+.24*intro))
      }else{
        arm.rotation.set(-.48*power-.82*summon+.78*landing+.29*sin(3*t+j),
          s*(.19*ease-.35*ascent+.41*landing),s*(.61*summon-.29*ascent+.12*sin(t*2+j)))
        tips[j].rotation.set(.17*sin(t*3.3+j)+.44*ascent-.31*landing,
          s*(.15*sin(t*2.7+j)+.32*charge),s*(.23*sin(t*3+j)+.38*summon-.3*exhale))
      }
    })

    if(spine){
      body.position.y+=1.22*ascent-.26*landing+.35*summon
      body.rotation.x+=-.26*ascent+.24*landing
      if(sweep&&state.action)body.rotation.y=2*pi*smooth(a,0,1)
      spine(t,state,charge,ease,ascent,landing,summon,exhale)
      const open=.17*intro+.21*charge+.31*summon+.15*rage
      wings.forEach((crest,i)=>{
        const s=i?1:-1
        crest.position.set(s*(.28+open*.72),head.position.y-.08,-.81-.41*ascent)
        crest.rotation.set(-.42+.08*sin(1.7*t)+.33*landing,
          s*(.47+.13*sin(1.9*t)-.73*open+.6*ascent),
          s*(.08*sin(t*2.1)+open*.63-.36*landing))
        crest.scale.setScalar(.89+.23*open-.33*landing)
      })
      halo.rotation.z=0
      head.rotation.z+=.13*sin(2.3*t+.6)-.21*intro-.19*ascent
      head.rotation.y+=.19*sin(t*1.7)*(1-power)+.14*summon*sin(8*t)
      head.rotation.x+=-.32*(breath?charge:0)+.44*exhale-.25*summon+.35*landing
      jaw.rotation.x=.019+.023*sin(t*3.2)+.22*exhale+.093*summon+.043*intro
      pearl.position.y=-1.12+.076*sin(2.9*t)-.17*summon
      pearl.scale.setScalar(1+.08*sin(4*t)+.38*charge+.17*summon)
      pearl.rotation.y=.46*sin(t*3)
    }
  }
}
