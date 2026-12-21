import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
// Secondary strands bound to the same chest/head pivots on both LODs.
export function regalia(scene,skinned){
  const chest=scene.getObjectByName(skinned?'chest':'body'),head=scene.getObjectByName('head')
  const anchor=new T.Group()
  chest.add(anchor);anchor.position.set(0,skinned?.22:.42,0)
  head.scale.setScalar(1.045)
  if(!skinned){
    scene.getObjectByName('guardR').scale.setScalar(1.14)
    scene.getObjectByName('mantle').scale.setScalar(1.13)
  }
  function silkMaterial(){
    return new T.ShaderMaterial({
      side:T.DoubleSide,vertexColors:true,
      vertexShader:`varying vec3 base,N,V;
        void main(){vec4 p=modelViewMatrix*vec4(position,1.);base=color.rgb;N=normalMatrix*normal;V=-p.xyz;gl_Position=projectionMatrix*p;}`,
      fragmentShader:`varying vec3 base,N,V;
        void main(){
          vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
          float k=dot(n,normalize(vec3(-.58,.75,.63)));
          float rim=pow(1.-abs(dot(n,normalize(V))),3.);
          vec3 c=base*(.59+.5*smoothstep(-.04,.15,k)+.14*smoothstep(.69,.78,k));
          c+=rim*vec3(.105,.06,.052)+.074*vec3(1.,.81,.74)*smoothstep(.975,1.,k);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    })
  }
  const batches=new Map()
  function strand(parent,points,size,color){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const g=new T.TubeGeometry(path,12,1,6,false),a=g.attributes.position,n=g.attributes.normal
    const v=new T.Vector3(),q=new T.Vector3(),c=new T.Color(color),colors=[]
    for(let i=0;i<a.count;i++){
      const u=Math.floor(i/7)/12
      q.copy(path.getPointAt(u));v.fromBufferAttribute(n,i)
      v.multiplyScalar(size*(.46+.69*Math.sin(Math.PI*u))*(1-u**2.7))
      v.z*=.58;v.add(q);a.setXYZ(i,v.x,v.y,v.z)
      colors.push(...c.clone().multiplyScalar(.58+.58*Math.sin(Math.PI*u)).toArray())
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    if(!batches.has(parent))batches.set(parent,[])
    batches.get(parent).push(g)
  }
  // Long uneven tips on the white pelt and stray locks sweeping across the temple.
  for(let i=0;i<28;i++){
    const u=i/27,s=Math.sin(i*4.5),x=-.22-.16*u
    strand(anchor,[[x,.066,-.14],[x-.15,.17-.12*u,.06-.39*u],[x-.32,.15-.23*u,-.18-.4*u],[x-.36-.1*s,.23-.52*u+.064*s,-.25-.41*u]],.025+.009*(1+s),[0xf4e3cd,0x93878a,0xd8c7bd,0xfef1db][i%4])
  }
  for(const [g,parts] of batches){
    const mesh=new T.Mesh(mergeGeometries(parts),silkMaterial())
    g.add(mesh);parts.forEach(p=>p.dispose())
  }
  const ribbons=[]
  for(let j=0;j<2;j++){
    const g=new T.PlaneGeometry(1,1,14,40),p=g.attributes.position,colors=[]
    const mat=silkMaterial()
    const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;anchor.add(mesh)
    for(let i=0;i<p.count;i++){
      const v=(i%15)/14,u=Math.floor(i/15)/40
      const gold=(v<.09||v>.91)&&u>.25||Math.abs(u-.825)<.014
      const c=new T.Color(gold?0xc08245:j?0x8e0e18:0xce1723)
      colors.push(...c.multiplyScalar(.78+.26*Math.cos(12*v+6*u)).toArray())
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    ribbons.push({g,p,j})
  }
  return (t,speed)=>{
    for(const {g,p,j} of ribbons){
      for(let i=0;i<p.count;i++){
        const v=(i%15)/7-1,u=Math.floor(i/15)/40
        const a=u*(1-.095*(1-Math.abs(v))*u**4),w=v*(j?.084:.138)*(1-.49*u**3)
        const phase=t*3.65-7.2*u+j*.84,twist=.7*Math.sin(phase)+.43
        p.setXYZ(i,.118+((skinned?1.56:1.98)-.38*j)*a*(1-.53*speed)+.105*u*Math.sin(phase)+w*Math.sin(twist),
          .086+a*(.32-.52*j+.18*Math.sin(phase)+.18*speed)+w*Math.cos(twist)+.022*Math.cos(v*5+phase),
          -.12-a*((skinned?.65:.23)+.87*speed+.13*Math.sin(phase))+.46*w*Math.sin(twist))
      }
      p.needsUpdate=true;g.computeVertexNormals()
    }
  }
}
