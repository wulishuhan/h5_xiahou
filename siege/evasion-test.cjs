const assert=require('node:assert/strict')
const fs=require('fs')
const code=require('esbuild').buildSync({stdin:{contents:fs.readFileSync('evasion.js','utf8').replace(/import .* from '.\/lords'/,fs.readFileSync('lords.js','utf8').replace("import {portraits,eastArt} from './lord-model'",'')),resolveDir:__dirname},platform:'node',format:'cjs',bundle:true,write:false,loader:{'.png':'empty','.jpg':'empty','.jpeg':'empty','.glb':'empty'}}).outputFiles[0].text
const lib={}
new Function('module','require',code)(lib,require)
const {incoming,warning}=lib.exports
const {Vector3}=require('three')
for(const count of [6,8]){
  const zones=Array.from({length:count},(_,i)=>({
    x:3.78*Math.sin(i*2*Math.PI/count),z:3.78*Math.cos(i*2*Math.PI/count),r:1.48
  }))
  const dir=lib.exports.stormExit({areas:zones},new Vector3(),new Vector3(0,0,1),v=>{v.x=Math.min(v.x,0)})
  assert.ok(dir.x<=1e-6)
  assert.ok(zones.every(a=>Math.hypot(a.x-dir.x*4.15,a.z-dir.z*4.15)>a.r))
}
console.log('six and eight point storm exits near a wall OK')
const p={x:5,z:0}
const lane={x:0,z:0,dx:1,dz:0,length:10,line:true,r:1,delay:0}
const s={move:'rush',casting:true,left:.08,areas:[lane]}
const boss={duel:s,hp:45,boss:true}
assert.ok(Math.abs(incoming(boss,p)-(.08+.34*(1-Math.sqrt(.5))))<1e-6)
assert.equal(warning([boss],{x:5,z:2}),null)
Object.assign(s,{move:'feathers',casting:false,action:true,duration:.88,left:.56})
assert.ok(Math.abs(incoming(boss,p)-.12)<1e-6)
s.left=.39;assert.equal(warning([boss],p),null)
Object.assign(s,{move:'coil',duration:1.08,left:.82,areas:[{x:5,z:0,r:4,inner:2,delay:.42}]})
assert.equal(warning([boss],p),null)
assert.ok(Math.abs(incoming(boss,{x:8,z:0})-.16)<1e-6)
s.scored=true
assert.equal(incoming(boss,{x:8,z:0}),Infinity)
console.log('rush, feathers, coil, missed lane and spent strikes OK')
Object.assign(s,{move:'reverse',scored:false,casting:true,action:false,left:.17,
  areas:[{x:0,z:0,r:4.35,inner:0,sector:.12,dx:1,dz:0,delay:0}]})
assert.equal(incoming(boss,{x:4,z:0}),.17)
for(const pt of [{x:-1,z:0},{x:.1,z:3},{x:4.4,z:0}])assert.equal(incoming(boss,pt),Infinity)
Object.assign(s,{move:'skyfall',casting:false,action:true,duration:.98,left:.5,
  areas:[{x:0,z:0,r:4.3,inner:0,delay:.637}]})
assert.ok(Math.abs(incoming(boss,{x:3,z:0})-.157)<1e-6)
assert.equal(warning([boss],p),null)
console.log('reverse sector and delayed dive OK')
const guard={type:'sentinel',obj:{rotation:{y:Math.PI/2}},pos:{x:1,z:2},hp:100,reach:4.1,wind:.16,stun:0}
assert.equal(incoming(guard,{x:4,z:2.6}),.16)
for(const pt of [{x:4,z:2.71},{x:.9,z:2},{x:5.2,z:2}])assert.equal(incoming(guard,pt),Infinity)
guard.obj.rotation.y=0
assert.equal(incoming(guard,{x:1,z:5}),.16)
guard.stun=.4
assert.equal(incoming(guard,{x:1,z:5}),Infinity)
console.log('sentinel facing, range, sidestep and interruption OK')
const axe={...guard,type:'reaver',stun:0,reach:2.34,chop:false}
assert.equal(incoming(axe,{x:2.7,z:2.65}),.16)
assert.equal(incoming(axe,{x:1,z:1}),Infinity)
assert.equal(incoming(axe,{x:1,z:4.5}),Infinity)
axe.chop=true
assert.equal(incoming(axe,{x:1,z:4.5}),.16)
assert.equal(incoming(axe,{x:2.7,z:2.65}),Infinity)
axe.wind=0
assert.equal(incoming(axe,{x:1,z:4.5}),Infinity)
console.log('axe sweep, overhead strike and recovery OK')
