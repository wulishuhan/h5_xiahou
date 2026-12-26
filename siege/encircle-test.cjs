// node encircle-test.cjs — checks only simulation code, no renderer needed.
const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const {Vector3}=require('three')
const bundle=buildSync({stdin:{contents:"export * from './encircle';export * from './route'",resolveDir:__dirname},bundle:true,write:false,format:'cjs'})
const api={}
new Function('module',bundle.outputFiles[0].text)(api)
const {battles,branches,limit,pathTo,surround,closeIn}=api.exports
let tested=0
function check(x,z,count,phase,escort=false){
  const p=new Vector3(x,0,z),foes=[],sides=new Set()
  for(let i=0;i<count;i++){
    const f={type:i%2?'runner':'grunt',pos:new Vector3(),obj:{rotation:{}},hp:1}
    const radius=escort?6.55+(i%3)*.63:5.3+(i*7%5)*.52
    surround(f,p,foes,i,count,phase,radius)
    const projected=f.pos.clone()
    limit(projected)
    assert.ok(projected.distanceTo(f.pos)<.001,'spawn outside walkable area')
    assert.ok(f.pos.distanceTo(p)>3,'spawn inside attack range')
    assert.ok(!foes.some(g=>g.pos.distanceTo(f.pos)<1),'stacked enemies')
    const dx=f.pos.x-x,dz=f.pos.z-z
    sides.add(Math.abs(dx)>Math.abs(dz)?(dx>0?'E':'W'):(dz>0?'S':'N'))
    foes.push(f)
  }
  if(x===0&&z===0)assert.equal(sides.size,4)
  for(const f of foes){
    for(let j=0;j<1200&&f.pos.distanceTo(p)>1.4;j++){
      const v=f.pos,way=pathTo(v,p),prevX=v.x,prevZ=v.z
      const dir=closeIn(f,way.clone().sub(v),way===p,v.distanceTo(p))
      v.addScaledVector(dir,2.67/60)
      limit(v,prevX,prevZ)
    }
    assert.ok(f.pos.distanceTo(p)<=1.4,'stuck near '+x+','+z)
    tested++
  }
}
for(const [i,b] of battles.entries()){
  check(b.x,b.z,b.first,(i+1)*.43)
  for(const [x,z,n] of b.posts)check(x,z,n,(i+1)*.43)
  if(b.guards)for(const a of [.17,.17+Math.PI/b.guards])check(b.x,b.z,b.guards,a,true)
}
for(const b of branches){
  check(...b.secret,6,.43)
  for(const [l,r,n,s] of b.rects){
    for(const x of [l,r,(l+r)/2])for(const z of [n,s,(n+s)/2]){
      for(const phase of [0,1.5,3,4.5])check(x,z,6,phase)
    }
  }
}
for(const count of [4,5,6])check(0,0,count,.17,true)
console.log(tested+' enemies reached attack range')
