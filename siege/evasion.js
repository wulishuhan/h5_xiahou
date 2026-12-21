import { contains, actionDuration } from './lords'

// Time to the next contact at the player's feet, in simulation seconds.
// Travelling attacks use the inverse of the same path used by lordStep.
export function incoming(f,p){
  if(f.hp<=0)return Infinity
  if(!f.boss)return f.wind>0&&f.stun<=0&&p.distanceTo(f.pos)<f.reach?f.wind:Infinity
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
export function warning(foes,p){
  let hit=null,eta=.56
  for(const f of foes){
    const t=incoming(f,p)
    if(t<eta){hit=f;eta=t}
  }
  return hit?{hit,eta}:null
}

