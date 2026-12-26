import {limit} from './route'

// Keep the desired bearing when possible. At walls, try both neighbouring
// bearings before falling back to a second rank on the open side.
export function surround(f,player,foes,i,count,phase,radius){
  const angle=phase+i*2*Math.PI/count
  const sample=player.clone()
  let best=-Infinity
  for(let j=0;j<=24;j++){
    const turn=Math.ceil(j/2)*Math.PI/12*(j%2?1:-1)
    const a=angle+turn
    const r=radius+(j>12?1.25:0)
    sample.set(player.x+Math.sin(a)*r,0,player.z-Math.cos(a)*r)
    limit(sample,player.x,player.z)
    const x=sample.x,z=sample.z,dx=x-player.x,dz=z-player.z
    const dist=Math.hypot(dx,dz)
    if(dist<.01)continue
    let score=-Math.abs(turn)-.45*Math.abs(dist-radius)-12*Math.max(0,3.85-dist)
    if(score<=best)continue
    for(const other of foes){
      if(other===f||other.hp<=0)continue
      const gap=Math.hypot(other.pos.x-x,other.pos.z-z)
      score-=7*Math.max(0,(other.boss?3:1.82)-gap)
    }
    if(score<=best)continue
    // Don't materialise on the far bank of a fork.
    for(const t of [.25,.5,.75]){
      sample.set(player.x+t*dx,0,player.z+t*dz)
      limit(sample,player.x,player.z)
      if(Math.abs(player.x+t*dx-sample.x)+Math.abs(player.z+t*dz-sample.z)>.01){
        score-=50;break
      }
    }
    if(score>best){
      best=score
      f.pos.set(x,0,z)
      if(score>-.01)break
    }
  }
  f.obj.rotation.y=Math.atan2(player.x-f.pos.x,player.z-f.pos.z)
  f.flank=(i%4<2?1:-1)*(f.type==='runner'?.62:f.type==='grunt'?.27:0)
}

// Light infantry hook in from opposing sides. Stop steering around the
// target at close range, before the attack telegraph fixes its direction.
export function closeIn(f,delta,direct,dist){
  // A hook that crosses a doorway would otherwise alternate between curling
  // out of the doorway and returning to the same waypoint forever.
  if(!direct)f.flank=0
  const flank=f.flank
  if(flank&&dist>2.3&&dist<9){
    const turn=flank*Math.min(1,(dist-2.3)*.55,(9-dist)*.65)
    const x=delta.x
    delta.x-=delta.z*turn
    delta.z+=x*turn
  }
  return delta.normalize()
}
