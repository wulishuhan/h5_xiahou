import * as T from 'three'
// One indexed skin, with continuous longitudinal UVs and a transported dorsal frame.
export function jadeSpine(body,head,mat,tail){
  const rows=128,cols=32,pi=Math.PI,twopi=2*pi
  const g=new T.PlaneGeometry(1,1,cols,rows),pos=g.attributes.position
  const skin=mat.clone()
  skin.uniforms={...mat.uniforms,waveTime:{value:0},surge:{value:0}}
  skin.fragmentShader='uniform float waveTime,surge;\n'+skin.fragmentShader
  skin.fragmentShader=skin.fragmentShader.replace('vec3 base=U.x<0.?C:texture2D(art,U).rgb*C;',`
    // Stagger rows along the spine, not around it. Smoothly overlap the two
    // nearest rows so no hard cross-section shows through during turns.
    vec2 q=vec2(U.x*16.,U.y*37.-5.*pow(U.y,6.));
    q.y+=.55*sin(6.283185*U.x+U.y*9.);
    vec2 a=fract(q)-.5,b=fract(q+.5)-.5;
    float da=a.y+2.45*a.x*a.x,db=b.y+2.45*b.x*b.x;
    float aa=clamp(fwidth(q.y)*.53,.018,.2);
    float mask=smoothstep(.29-aa,.29+aa,da);
    float d=mix(da,db,mask);
    float crest=1.-smoothstep(.014,.048+aa,abs(d-.235));
    float seamDark=1.-smoothstep(.008,.056+aa,abs(d-.29));
    float spine=cos(U.x*6.283185);
    float belly=1.-smoothstep(-.73,-.61,spine);
    vec3 jade=mix(vec3(.002,.014,.034),vec3(.019,.274,.201),.55+.37*spine+.08*sin(q.y*.6));
    jade*=.76+.55*d-.49*seamDark;
    jade+=vec3(.05,.15,.12)*pow(max(0.,sin(3.14159*(d+.49))),4.);
    float wave=pow(.5+.5*cos(19.*U.y-6.*waveTime),7.);
    jade+=(.18+surge*.82)*wave*(.15+.75*crest)*vec3(.19,.86,.56);
    jade+=crest*vec3(.042,.16,.105);
    float inlay=1.-smoothstep(.008,.037,abs(spine-.34-.075*sin(47.*U.y)));
    jade+=inlay*vec3(.87,.49,.12)*(.74+.71*wave);
    jade+=vec3(.58,.34,.082)*(1.-smoothstep(.034,.092,abs(spine+.59)));
    vec3 etch=texture2D(art,vec2(.742+.075*abs(sin(6.283185*U.x)),.245+.075*sin(42.*U.y))).rgb;
    jade=jade*(.76+.44*etch.g)+.026*etch;
    float seam=abs(fract(q.y*.74+.65*spine)-.5);
    vec3 ivory=mix(vec3(.69,.44,.18),vec3(.18,.083,.035),smoothstep(.36,.5,seam));
    vec3 base=mix(jade,ivory*(.64+.48*etch.g),belly);
  `)
  g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(pos.count*3).fill(1),3))
  const mesh=new T.Mesh(g,skin);mesh.frustumCulled=false;body.add(mesh)
  const normals=g.attributes.normal
  pos.setUsage(T.DynamicDrawUsage);normals.setUsage(T.DynamicDrawUsage)
  const circle=Array.from({length:cols+1},(_,i)=>{
    const a=i*twopi/cols
    return [Math.cos(a),Math.sin(a),1+.014*Math.cos(a*10)]
  })
  const V=()=>new T.Vector3(),points=Array.from({length:rows+1},V)
  const T0=V(),N=V(),B=V(),prev=V(),up=new T.Vector3(0,1,0),right=new T.Vector3(1,0,0)
  const M=new T.Matrix4(),fin=new T.ConeGeometry(1,1,6,5).translate(0,.5,0)
  const ridge=fin.attributes.position
  for(let i=0;i<ridge.count;i++){
    const h=ridge.getY(i)
    ridge.setZ(i,ridge.getZ(i)*(1-.43*h)+1.57*h*h)
  }
  fin.computeVertexNormals()
  const fins=new T.InstancedMesh(fin,new T.MeshStandardMaterial({color:0xffcc78,roughness:.43,metalness:.4}),30)
  fins.frustumCulled=false;body.add(fins)
  const temp=new T.Object3D()
  return (t,state,wind,strike,ascent,landing,summon,exhale)=>{
    const sweep=state.move==='tail'&&state.action,wrap=state.move==='coil'
    const swing=state.action?state.progress:0
    const speed=t*.88
    const fury=mat.uniforms.rage.value
    const arrival=state.phase==='intro'?Math.sin(pi*state.progress):0
    skin.uniforms.waveTime.value=t
    skin.uniforms.surge.value=Math.max(wind,summon,exhale,landing)
    const neck=.15*Math.sin(t*2.6)+.32*summon-.47*landing+.29*arrival
    head.position.set(.34*Math.sin(speed*1.8),1.91+neck+(wrap?.33:0)*wind,.68+.29*strike+.51*landing+.37*exhale)
    for(let j=0;j<=rows;j++){
      const u=j/rows,k=1-Math.exp(-u*6),a=-1.21+u*6.64+.34*Math.sin(5*u-speed)+.38*ascent*u
      const pulse=Math.sin(11*u-3*speed)
      const radius=k*(1.47+1.18*u+.26*fury+(wrap?.56*wind:0)+1.12*(sweep?Math.sin(pi*swing):0)*u
        -.51*ascent+.22*landing+.21*pulse+.23*summon)
      const y=2.04*(1-u)**4-.15-.12*u+.16*Math.sin(8*u-2*speed)+(.99+.41*pulse)*u**5
        -.51*ascent*u+.17*summon*(1+pulse)+.46*strike*u*u+.51*Math.sin(12*u-speed*3)**2*u
      points[j].set(Math.sin(a)*radius,y,Math.cos(a)*radius-1.15*ascent*u-.81*k+.39*pulse*u)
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
      const radius=.52*(1-.19*u-.803*u**5)*(1+.035*Math.cos(14*u-speed))
      // The transported radial frame supplies smooth seam-free normals too.
      for(let h=0;h<=cols;h++){
        const w=circle[h],r=radius*w[2],i=j*(cols+1)+h
        const x=w[0]*N.x+w[1]*B.x,y=w[0]*N.y+w[1]*B.y,z=w[0]*N.z+w[1]*B.z
        pos.setXYZ(i,center.x+x*r,center.y+y*r,center.z+z*r)
        // PlaneGeometry winds tangent × binormal toward the centre. The
        // shared two-sided shader flips these on exterior-facing fragments.
        normals.setXYZ(i,-x,-y,-z)
      }
      if(j===rows-3){
        tail.position.copy(center)
        tail.quaternion.setFromRotationMatrix(M.makeBasis(right.crossVectors(N,T0),N,T0))
        tail.rotateZ(.43*Math.sin(3.7*t)+.37*wind)
        tail.scale.set(1+.45*wind,1+.58*summon,.93+.13*Math.cos(t*3))
      }
      if(j>=8&&j<128&&!(j%4)){
        temp.position.copy(center).addScaledVector(N,radius*.88)
        M.makeBasis(right.crossVectors(N,T0),N,T0)
        temp.quaternion.setFromRotationMatrix(M)
        temp.scale.set(.15*radius,(.68+.16*Math.sin(u*16-speed*3)+.44*wind+.25*summon)*radius,.46*radius);temp.updateMatrix()
        fins.setMatrixAt(j/4-2,temp.matrix)
      }
    }
    fins.instanceMatrix.needsUpdate=true;pos.needsUpdate=normals.needsUpdate=true
  }
}
