// Run from siege/models with a path to the downloaded KayKit files.
const fs=require('node:fs'),path=require('node:path')
const dir=process.argv[2]
function read(file){
  const b=fs.readFileSync(file),n=b.readUInt32LE(12)
  return [JSON.parse(b.toString('utf8',20,20+n)),b.subarray(28+n)]
}
const [g,base]=read(path.join(dir,'Skeleton_Warrior.glb'))
const chunks=[base]
let size=base.length
function importer(src,data){
  const views=new Map(),accessors=new Map()
  return i=>{
    if(accessors.has(i))return accessors.get(i)
    const a={...src.accessors[i]},id=a.bufferView
    if(!views.has(id)){
      const v=src.bufferViews[id],offset=v.byteOffset||0
      const pad=(4-v.byteLength%4)%4
      chunks.push(data.subarray(offset,offset+v.byteLength),Buffer.alloc(pad))
      views.set(id,g.bufferViews.push({...v,byteOffset:size})-1)
      size+=v.byteLength+pad
    }
    a.bufferView=views.get(id)
    accessors.set(i,g.accessors.push(a)-1)
    return accessors.get(i)
  }
}
const axe=JSON.parse(fs.readFileSync(path.join(dir,'Skeleton_Axe.gltf')))
const load=importer(axe,fs.readFileSync(path.join(dir,'Skeleton_Axe.bin')))
for(const p of axe.meshes[0].primitives){
  for(const key in p.attributes)p.attributes[key]=load(p.attributes[key])
  p.indices=load(p.indices)
  p.material=0
}
const mesh=g.meshes.push(axe.meshes[0])-1
g.nodes.find(n=>n.name==='handslot.r').children=[g.nodes.push({mesh,name:'ExecutionerAxe',scale:[1.24,1.43,1.24]})-1]
g.animations=[]
for(const [file,names] of Object.entries({General:['Idle_A','Hit_B'],Run:['Running_A'],Melee:['Melee_1H_Attack_Chop','Melee_1H_Attack_Slice_Horizontal']})){
  const [src,data]=read(path.join(__dirname,'motion',file+'.glb'))
  const copy=importer(src,data)
  for(const name of names){
    const a=src.animations.find(anim=>anim.name===name)
    for(const s of a.samplers){s.input=copy(s.input);s.output=copy(s.output)}
    for(const {target} of a.channels){
      const joint=src.nodes[target.node].name
      target.node=g.nodes.findIndex(n=>n.name===joint)
      if(target.node<0)throw Error(joint)
    }
    g.animations.push(a)
  }
}
g.buffers[0].byteLength=size
const str=JSON.stringify(g),json=Buffer.from(str.padEnd(Math.ceil(str.length/4)*4))
const words=(...items)=>Buffer.from(new Uint32Array(items).buffer)
fs.writeFileSync(path.join(__dirname,'reaver.glb'),Buffer.concat([
  words(0x46546c67,2,28+json.length+size,json.length,0x4e4f534a),json,words(size,0x004e4942),...chunks]))
