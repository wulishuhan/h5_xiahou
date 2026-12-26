import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { sections, battles, branches, limit, pathTo } from './route.js'

const point=([x,z])=>new Vector3(x,0,z)
const rects=[...sections.map(([a,b,d])=>[a,b,-d,d]),...branches.flatMap(b=>b.rects)]
const targets=[...battles.flatMap(b=>[[b.x,b.z],...b.posts]),...branches.map(b=>b.secret)].map(point)
for(const b of branches){
  const p=point(b.secret)
  limit(p)
  assert.deepEqual(p,point(b.secret))
  for(const [l,r] of b.gates){
    p.set((l+r)/2,0,(b.base-1)*b.sign)
    const old=p.z
    p.z+=3*b.sign
    limit(p,p.x,old)
    assert.ok(Math.abs(p.z)>b.base+1)
  }
}
function follow(start,goal){
  const p=start.clone()
  for(let step=0;step<1800;step++){
    if(p.distanceTo(goal)<.24)return
    const {x,z}=p,dir=pathTo(p,goal).clone().sub(p)
    p.add(dir.normalize().multiplyScalar(Math.min(.34,p.distanceTo(goal))))
    limit(p,x,z)
    assert.ok(rects.some(([l,r,n,s])=>p.x>=l&&p.x<=r&&p.z>=n&&p.z<=s))
  }
  assert.fail(JSON.stringify({start,goal,stuck:p,next:pathTo(p,goal)}))
}
for(const from of targets)for(const to of targets)follow(from,to)
for(const [l,r,n,s] of rects)for(const x of [l,r])for(const z of [n,s]){
  const p=point([x,z]);limit(p)
  follow(p,targets[0]);follow(p,targets.at(-1))
}
const dash=point([0,-34])
limit(dash,0,-10)
assert.equal(dash.z,-13.3)
console.log('Routes checked:',targets.length**2+rects.length*8)
