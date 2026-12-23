// node pack-nature.mjs path/to/nature.glb  (see art/README.md)
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Color} from 'three'
const data=fs.readFileSync(process.argv[2])
const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
const assets={}
for(const key of [
  'tree_pineSmallA_snow','tree_pineRoundA_snow','tree_detailed_fall','tree_detailed_sakura',
  'tree_tall_dead','tree_thin_dead','tent_smallClosed','log_stack','plant_bushDetailed',
  'grass_leafsLarge','statue_columnDamaged','rock_tallF','flower_purpleA','flower_redA','canoe'
]){
  const geo=scene.getObjectByName(key).geometry
  const {position:p,color:c}=geo.attributes
  const {min,max}=geo.boundingBox
  const span=Math.max(max.x-min.x,max.y-min.y,max.z-min.z)
  // Preserve the palette and sharp edges while dropping normals and duplicate vertices.
  const unique=new Map(),coords=[],tri=[]
  for(const i of geo.index.array){
    const rgb=new Color().fromBufferAttribute(c,i).convertLinearToSRGB()
    const row=[(p.getX(i)-min.x)/span,(p.getY(i)-min.y)/span,(p.getZ(i)-min.z)/span,
      rgb.r,rgb.g,rgb.b].map(v=>Math.round(255*Math.min(1,Math.max(0,v))))
    const id=row.join(',')
    if(!unique.has(id)){unique.set(id,unique.size);coords.push(...row)}
    const j=unique.get(id)
    if(j>65535)throw Error(key)
    tri.push(j&255,j>>8)
  }
  assets[key]=[+(min.x/span).toFixed(5),+(min.z/span).toFixed(5),
    Buffer.from(coords).toString('base64'),Buffer.from(tri).toString('base64')]
}
fs.writeFileSync(new URL('./art/nature.json',import.meta.url),JSON.stringify(assets,null,1)+'\n')
