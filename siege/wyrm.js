import * as T from 'three'
// One indexed skin, with continuous longitudinal UVs and a transported dorsal frame.
export function jadeSpine(body,head,mat){
  const rows=128,cols=32,pi=Math.PI,twopi=2*pi
  const g=new T.PlaneGeometry(1,1,cols,rows),pos=g.attributes.position
  const skin=mat.clone()
  skin.uniforms=mat.uniforms
  skin.fragmentShader=skin.fragmentShader.replace('vec3 base=U.x<0.?C:texture2D(art,U).rgb*C;',`
    vec2 q=vec2(U.x*20.,U.y*39.);
    float y=floor(q.y);
    float cell=abs(fract(q.x+.5*mod(y,2.))-.5);
    float d=fract(q.y)+1.54*cell*cell;
    float crest=1.-smoothstep(.02,.081,abs(d-1.));
    float edge=smoothstep(.92,1.,d);
    float spine=cos(U.x*6.283185);
    float belly=1.-smoothstep(-.73,-.61,spine);
    vec3 jade=mix(vec3(.004,.045,.038),vec3(.025,.35,.165),.55+.37*spine+.08*sin(q.y*.6));
    jade*=.64+.47*d-.42*edge;
    jade+=crest*vec3(.074,.31,.15);
    jade+=vec3(.58,.34,.082)*(1.-smoothstep(.034,.092,abs(spine+.59)));
    vec3 etch=texture2D(art,vec2(.742+.075*abs(sin(6.283185*U.x)),.245+.075*sin(42.*U.y))).rgb;
    jade=jade*(.66+.7*etch.g)+.045*etch+smoothstep(.86,1.,d)*vec3(.12,.16,.05);
    float seam=abs(fract(q.y)-.5);
    vec3 ivory=mix(vec3(.94,.66,.27),vec3(.32,.13,.045),smoothstep(.32,.49,seam));
    vec3 base=mix(jade,ivory*(.64+.48*etch.g),belly);
  `)
  g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(pos.count*3).fill(1),3))
  const mesh=new T.Mesh(g,skin);mesh.frustumCulled=false;body.add(mesh)
  const V=()=>new T.Vector3(),points=Array.from({length:rows+1},V)
  const T0=V(),N=V(),B=V(),prev=V(),up=new T.Vector3(0,1,0),right=new T.Vector3(1,0,0)
  const M=new T.Matrix4(),fin=new T.ConeGeometry(1,1,6).translate(0,.5,0).rotateX(.43)
  const fins=new T.InstancedMesh(fin,new T.MeshStandardMaterial({color:0xffcc78,roughness:.43,metalness:.4}),30)
  fins.frustumCulled=false;body.add(fins)
  const temp=new T.Object3D()
  return (t,state,wind,strike)=>{
    const sweep=state.move==='tail'&&state.action,wrap=state.move==='coil'
    const swing=state.action?state.progress:0
    const speed=t*.76
    const neck=.12*Math.sin(t*2.6)
    head.position.set(.23*Math.sin(speed*1.8),1.73+neck+(wrap?.33:0)*wind,.68+.29*strike)
    for(let j=0;j<=rows;j++){
      const u=j/rows,k=1-Math.exp(-u*6),a=-1.1+u*7.65+.22*Math.sin(5*u-speed)
      const radius=k*(1.56+.43*u+(wrap?.73*wind:0)+1.86*(sweep?Math.sin(pi*swing):0)*u)
      const y=1.87*(1-u)**4-.24-.26*u+.135*Math.sin(8*u-2*speed)+.36*u**6
      points[j].set(Math.sin(a)*radius,y,Math.cos(a)*radius)
      points[j].lerp(head.position,Math.exp(-u*10))
    }
    for(let j=0;j<=rows;j++){
      const u=j/rows,center=points[j]
      T0.subVectors(points[Math.min(rows,j+1)],points[Math.max(0,j-1)]).normalize()
      if(!j)N.set(0,.28,-1)
      else N.copy(prev)
      N.addScaledVector(T0,-N.dot(T0)).normalize()
      if(j>20)N.lerp(up,.12).addScaledVector(T0,-N.dot(T0)).normalize()
      B.crossVectors(T0,N).normalize();prev.copy(N)
      const radius=.48*(1-.19*u-.803*u**5)*(1+.035*Math.cos(14*u-speed))
      for(let h=0;h<=cols;h++){
        const a=h*twopi/cols,r=radius*(1+.014*Math.cos(a*10))
        const c=Math.cos(a)*r,s=Math.sin(a)*r
        pos.setXYZ(j*(cols+1)+h,center.x+c*N.x+s*B.x,center.y+c*N.y+s*B.y,center.z+c*N.z+s*B.z)
      }
      if(j>=8&&j<128&&!(j%4)){
        temp.position.copy(center).addScaledVector(N,radius*.88)
        M.makeBasis(right.crossVectors(N,T0),N,T0)
        temp.quaternion.setFromRotationMatrix(M)
        temp.scale.set(.18*radius,.78*radius,.34*radius);temp.updateMatrix()
        fins.setMatrixAt(j/4-2,temp.matrix)
      }
    }
    fins.instanceMatrix.needsUpdate=true;pos.needsUpdate=true;g.computeVertexNormals()
    const normals=g.attributes.normal
    for(let i=0;i<=rows;i++){
      const k=i*(cols+1)
      N.fromBufferAttribute(normals,k).add(B.fromBufferAttribute(normals,k+cols)).normalize()
      normals.setXYZ(k,N.x,N.y,N.z);normals.setXYZ(k+cols,N.x,N.y,N.z)
    }
  }
}
