import { contains, actionDuration } from './lords'

export const spearHalfWidth=.69
export const axeArc=1.42,axeOffset=1.57,axeRadius=1.33
export function inStrike(f,p){
  if(f.type!=='sentinel'&&f.type!=='reaver')return p.distanceTo(f.pos)<f.reach
  const x=p.x-f.pos.x,z=p.z-f.pos.z
  const dx=Math.sin(f.obj.rotation.y),dz=Math.cos(f.obj.rotation.y)
  const along=x*dx+z*dz
  if(f.type==='reaver'){
    if(f.chop)return (along-axeOffset)**2+(x*dz-z*dx)**2<=axeRadius**2
    const r=Math.hypot(x,z)
    return r<=f.reach&&along>=Math.cos(axeArc)*r
  }
  return along>=0&&along<=f.reach&&Math.abs(x*dz-z*dx)<=spearHalfWidth
}

// Time to the next contact at the player's feet, in simulation seconds.
// Travelling attacks use the inverse of the same path used by lordStep.
export function incoming(f,p){
  if(f.hp<=0)return Infinity
  if(!f.boss)return f.wind>0&&f.stun<=0&&inStrike(f,p)?f.wind:Infinity
  const s=f.duel
  if(s.scored||(!s.action&&!s.casting))return Infinity
  const start=s.casting?s.left:s.left-s.duration
  let soonest=Infinity
  for(const a of s.areas){
    if(a.spent||!contains(a,p))continue
    let arrival=a.delay
    if(s.move==='rush'||s.move==='feathers'){
      if(a.length<=0)continue
      const t=((p.x-a.x)*a.dx+(p.z-a.z)*a.dz)/a.length
      arrival=actionDuration(s.move)*(s.move==='rush'?1-Math.sqrt(Math.max(0,1-t)):t)
    }
    if(start+arrival>=0)soonest=Math.min(soonest,start+arrival)
  }
  return soonest
}

export const evadeWindow=.21
export const returnWindow=.48
// Score possible landing points only when the player hasn't chosen a direction.
export function stormExit(s,p,heading,limit){
  const trial=p.clone(),dir=heading.clone(),best=heading.clone()
  let score=-Infinity
  for(let i=0;i<48;i++){
    const a=Math.atan2(heading.x,heading.z)+i*Math.PI/24
    dir.set(Math.sin(a),0,Math.cos(a))
    trial.copy(p).addScaledVector(dir,4.15)
    const x=trial.x,z=trial.z
    limit(trial,p.x)
    let gap=2
    for(const zone of s.areas){
      if(zone.spent)continue
      gap=Math.min(gap,Math.hypot(trial.x-zone.x,trial.z-zone.z)-zone.r)
    }
    const value=gap+.22*dir.dot(heading)-(trial.x-x)**2-(trial.z-z)**2
    if(value>score){best.copy(dir);score=value}
  }
  return best
}
export function warning(foes,p){
  let hit=null,eta=.56
  for(const f of foes){
    const t=incoming(f,p)
    if(t<eta){hit=f;eta=t}
  }
  return hit?{hit,eta}:null
}

