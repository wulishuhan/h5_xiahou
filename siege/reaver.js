import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {prepareArmour,easeInOut} from './general'
import {axeArc,axeOffset,axeRadius} from './evasion'

// Frame numbers in the KayKit 30 Hz clips, sampled at the axe head.
const strikes=[
  ['Melee_1H_Attack_Slice_Horizontal',5.8,7.8,13,32],
  ['Melee_1H_Attack_Chop',15.5,18.4,21,31]
]
export function reaver(asset){
  const root=new T.Group(),body=clone(asset.scene)
  root.add(body)
  const ink=prepareArmour(T,null,body,{enemy:true})
  const mixer=new T.AnimationMixer(body)
  const actions=new Map(asset.animations.map(c=>{
    const action=mixer.clipAction(c)
    action.paused=true
    return [c.name,action]
  }))
  const fan=[new T.RingGeometry(.95,1,44,1,-Math.PI/2-axeArc,2*axeArc),
    new T.CircleGeometry(1,44,-Math.PI/2-axeArc,2*axeArc)]
  const disk=[new T.RingGeometry(.93,1,44),new T.CircleGeometry(1,44)]
  const rim=new T.Mesh(fan[0],new T.MeshBasicMaterial({transparent:true,opacity:.65,
    color:0xff542a,side:T.DoubleSide,depthWrite:false}))
  root.userData.telegraph=f=>{
    const chop=f.chop
    if(!rim.parent)f.zone.add(rim)
    rim.geometry=chop?disk[0]:fan[0]
    rim.position.z=.012
    for(const [i,m] of [f.warn,f.zone].entries()){
      m.geometry=(chop?disk:fan)[i]
      m.position.z=chop?axeOffset:0
      m.scale.setScalar((chop?axeRadius:f.reach)*(i?1:Math.max(.04,f.wind/f.duration)))
    }
  }
  let active=null,clock=0,gait=0
  root.userData.animate=(time,moving,attack,hit=0,air=0,_,f)=>{
    const dt=Math.min(.05,Math.abs(time-clock));clock=time
    let key='Idle_A',seconds=time%(32/30),yaw=0
    const recoil=Math.max(0,hit/.19)
    if(f&&(f.wind>0||f.follow>0)){
      const [name,wind,contact,end,rest]=strikes[+f.chop]
      const t=1-f.follow/.48
      const u=Math.min(1,attack/.8)
      key=name
      seconds=(f.wind>0?
        wind*easeInOut(u)+(contact-wind)*easeInOut((attack-.8)/.2):
        contact+(end-contact)*easeInOut(t/.24)+(rest-end)*easeInOut((t-.24)/.76))/30
      yaw=(f.chop?.43:.08)*(f.wind>0?u:1-easeInOut(t))
    }else if(hit>0||air>0){
      key='Hit_B';seconds=(1-recoil)*.41
    }else if(moving){
      key='Running_A';gait=(gait+dt*.84)%.8;seconds=gait
    }
    const next=actions.get(key)
    if(active!==next){
      if(active)active.fadeOut(.065)
      next.reset().play();next.paused=true
      if(active)next.fadeIn(.065)
      active=next
    }
    next.time=seconds;mixer.update(dt)
    body.rotation.set(-.19*recoil,yaw,.13*recoil*(root.userData.struck||1))
    body.position.y=air>0?Math.sin(Math.PI*air/.62)*1.39:0
    ink.animate(time,0,recoil*recoil*.51)
  }
  return root
}
