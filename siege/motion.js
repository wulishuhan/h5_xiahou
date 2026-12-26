import {AnimationMixer, Object3D, LoopOnce, MathUtils} from 'three'
import {contacts,easeInOut} from './general'

// Source frames at 30 Hz. Retiming keeps the weapon crossing the target on
// the same simulation tick as damage, independent of the render frame rate.
const one='Melee_1H_Attack_'
const moves={
  vault:[one+'Jump_Chop',0,13,23.4,29,40],
  riposte:[one+'Slice_Diagonal',5,9,12,19,30],
  parry:['Melee_Block',0,4,9,14,30],
  cut:[one+'Slice_Horizontal',0,6,10,15,23],
  back:[one+'Slice_Diagonal',0,7,12,17,30],
  cleave:[one+'Chop',15,16,18.15,21,32],
  rise:[one+'Chop',23,19,17.8,14.4,7],
  storm:[one+'Jump_Chop',1,16,23.4,26,40],
  fire:['Melee_2H_Attack_Spin',2,18,21.8,36.7,66],
  drive:[one+'Stab',4,9,15,18,35],
  wolf:[one+'Stab',3,9,15,19,41],
}
function sample(keys,u){
  for(let i=2;i<keys.length;i+=2){
    if(u<=keys[i]){
      // Monotone cubic interpolation avoids velocity jumps at the pose keys.
      const span=keys[i]-keys[i-2],t=(u-keys[i-2])/span
      const a=keys[i-1],b=keys[i+1],s=(b-a)/span
      const prev=i>2?(a-keys[i-3])/(keys[i-2]-keys[i-4]):s
      const next=i+2<keys.length?(keys[i+3]-b)/(keys[i+2]-keys[i]):s
      const left=prev*s>0?2*prev*s/(prev+s):0
      const right=next*s>0?2*next*s/(next+s):0
      return a+(b-a)*t*t*(3-2*t)+span*t*(1-t)*((1-t)*left-t*right)
    }
  }
  return keys[keys.length-1]
}
export function bindMotion({scene,animations},actor){
  const mixer=new AnimationMixer(scene)
  const clips=new Map()
  let active=null,poseKey=null,gait=0,breath=0,fade=0,duration=0
  let yaw=null,bank=0
  // Several moves share a source take, sometimes played in reverse. Capture
  // the *displayed* pose, since blending clip weights cannot blend two times
  // of the same action (notably Chop frame 32 into frame 23).
  const bones=[]
  scene.traverse(b=>{
    if(b.isBone)bones.push({b,fromP:b.position.clone(),fromQ:b.quaternion.clone(),
      rawP:b.position.clone(),rawQ:b.quaternion.clone()})
  })
  const spine=scene.getObjectByName('spine'),head=scene.getObjectByName('head')
  for(const clip of animations){
    const action=mixer.clipAction(clip)
    action.setLoop(LoopOnce,1)
    action.clampWhenFinished=true
    action.paused=true
    clips.set(clip.name,action)
  }
  // The blade is a weighted mesh. Restore its local design axes under the
  // actual Grip bone so the ribbon follows the transformed cutting edge.
  const grip=scene.getObjectByName('Grip'),socket=new Object3D()
  scene.updateMatrixWorld(true)
  const feet=['footl','footr'].map(name=>scene.getObjectByName(name))
  grip.add(socket)
  grip.getWorldQuaternion(socket.quaternion).invert()
  socket.scale.setScalar(1.17)
  function setPose(key,seconds,dt,blend,pose=key){
    const to=clips.get(key)
    const changing=pose!==poseKey
    for(const c of bones){
      if(changing){
        c.fromP.copy(c.b.position);c.fromQ.copy(c.b.quaternion)
      }
      // Mixer skips identical property writes. Undo the last overlay first
      // to keep stationary bones from accumulating lean and transition offsets.
      c.b.position.copy(c.rawP);c.b.quaternion.copy(c.rawQ)
    }
    if(changing){
      duration=active?blend:0
      poseKey=pose;fade=0
      if(active!==to){
        if(active)active.stop()
        active=to;to.paused=true;to.play()
      }
    }
    to.time=seconds
    mixer.update(0)
    fade+=dt
    const alpha=duration?easeInOut(fade/duration):1
    for(const c of bones){
      c.rawP.copy(c.b.position);c.rawQ.copy(c.b.quaternion)
      if(alpha<1){
        c.b.position.lerpVectors(c.fromP,c.rawP,alpha)
        c.b.quaternion.slerpQuaternions(c.fromQ,c.rawQ,alpha)
      }
    }
    if(bank&&key.startsWith('Running_')){
      spine.rotateZ(-bank*.145*alpha)
      head.rotateY(bank*.13*alpha)
      head.rotateZ(bank*.064*alpha)
    }
  }
  function update(speed,move,dt,hit){
    const facing=actor?.rotation.y??0
    const turn=facing-(yaw??facing)
    yaw=facing
    const lean=speed&&!move&&!hit&&dt>0?MathUtils.clamp(Math.atan2(Math.sin(turn),Math.cos(turn))/(dt*10),-1,1):0
    bank=MathUtils.damp(bank,lean,15,dt)
    breath=(breath+dt*.76)%(32/30)
    if(hit){
      const {heavy,u}=hit
      const frame=heavy?sample([0,0,.2,5,.5,10,1,26],u):sample([0,0,.2,3,.48,7,1,20],u)
      setPose(heavy?'Hit_B':'Hit_A',frame/30,dt,heavy?.048:.059)
      return
    }
    if(!move){
      if(speed){
        const before=gait
        gait=(gait+dt*speed/(4.46*.798))%1
        setPose(speed>8.8?'Running_B':'Running_A',gait*.8,dt,.106)
        // The left/right soles meet the ground at frames 2 and 14.
        for(let i=0;i<2;i++){
          const phase=(2+i*12)/24
          if(before<phase&&gait>=phase)return feet[i]
        }
      }else setPose('Idle_A',breath,dt,.118)
      return
    }
    const name=move.name,u=move.contactFrame?contacts[name]??.31:Math.min(1,move.phase??move.t/move.duration)
    if(name==='spin'){
      // Match the opening direction to the backhand and settle in guard.
      const turns=sample([0,.085,.16,.218,.31,.52,contacts.spin,.944,.57,1.075,.78,1.123,1,1.14],u)
      setPose('Melee_2H_Attack_Spinning',(turns%1)*20/30,dt,.078)
    }else if(name==='roll'){
      setPose('Dodge_Forward',.4*Math.sin(Math.PI*u),dt,.055)
    }else if(name==='hold'){
      setPose(one+'Chop',(3+12*easeInOut(Math.min(1,u*1.6)))/30,dt,.07)
    }else if(moves[name]){
      const [clip,start,wind,contact,follow,end]=moves[name],at=contacts[name]??.31
      // Load the shoulder, accelerate through contact, then allow the wrist to settle.
      const sweep=name==='cut'||name==='back'||name==='riposte'
      const frame=sweep?sample([0,start,at*.39,wind,at*.66,wind+.36*(contact-wind),
        at,contact,at+(1-at)*.13,contact+.48*(follow-contact),at+(1-at)*.34,follow,
        .74,follow+(end-follow)*.56,.92,follow+(end-follow)*.95,1,end],u):
        sample([0,start,at*.56,wind,at,contact,at+(1-at)*.37,follow,1,end],u)
      // Finish the transition before contact even for shortened preview clips.
      const blend=name==='back'?.083:name==='cut'?.074:name==='cleave'?.026:.079
      setPose(clip,frame/30,dt,Math.min(blend,at*(move.duration??1)),name)
    }else setPose('Idle_A',breath,dt,.1)
  }
  function reset(){
    mixer.stopAllAction()
    for(const c of bones){
      c.rawP.copy(c.b.position);c.rawQ.copy(c.b.quaternion)
    }
    active=poseKey=yaw=null;gait=bank=0
  }
  return {socket,update,reset}
}
