import * as T from 'three'
// Two tracks sampled from the grip and tip of the posed model in world space.
// Interpolated samples preserve curved edges even on slower phone displays.
export function bladeTrail(scene){
  const geo=new T.BufferGeometry(),points=[],index=[],coords=[],count=48
  const xyz=new T.BufferAttribute(new Float32Array((count+1)*6),3)
  xyz.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',xyz)
  for(let i=0;i<=count;i++){
    const j=i*2
    coords.push(i/count,0,i/count,1)
    if(i)index.push(j-2,j-1,j+1,j-2,j+1,j)
  }
  geo.setIndex(index)
  geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
  const uniforms={ink:{value:new T.Color()},fade:{value:1},clock:{value:0}}
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform vec3 ink;uniform float fade,clock;
      void main(){
        float x=st.x,y=st.y-.014*sin(x*8.+clock*8.);
        float taper=smoothstep(.0,.76,x);
        float body=pow(clamp(y,0.,1.),4.)*(.28+.72*taper);
        body*=1.-smoothstep(.89,.997,y);
        body*=smoothstep(.0,.28,y-(1.-x)*.69);
        float edge=1.-smoothstep(.004,.055,abs(y-.88));
        float streak=1.-smoothstep(.0,.014,abs(y-.64-.047*sin(10.*x)));
        streak+=1.-smoothstep(.0,.008,abs(y-.98));
        float grain=.76+.21*sin(118.*y+10.*x+clock*9.);
        vec3 c=ink*body*grain*1.32+vec3(1.,.94,.75)*edge+ink*streak*.68;
        float tip=1.-smoothstep(.89,1.,x+.067*(1.-y));
        gl_FragColor=vec4(c,fade*smoothstep(0.,.42,x)*tip);
        #include <colorspace_fragment>
      }`})
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=4;scene.add(mesh)
  let now=0,old=null
  const tmp=new T.Vector3()
  function clear(){points.length=0;mesh.visible=false;old=null}
  function sample(sword,move,dt,color,active,hold,closeUp=false){
    if(hold)return
    now+=dt;uniforms.clock.value=now
    const u=move?move.t/move.duration:0
    const on=move&&active&&u>.11&&u<.79
    if(on){
      if(old!==move)clear()
      old=move
      sword.updateWorldMatrix(true,false)
      const a=new T.Vector3(-.084,.026,.15).applyMatrix4(sword.matrixWorld)
      const b=new T.Vector3(-.64,.52,1.25).applyMatrix4(sword.matrixWorld)
      b.sub(a).multiplyScalar(closeUp?1.015:move.ex?1.66:move.name==='fire'?1.98:1.21).add(a)
      points.push({a,b,time:now})
      uniforms.ink.value.set(color)
    }
    const life=closeUp?.105:old?.ex?.195:.148
    while(points.length&&points[0].time<now-life)points.shift()
    mesh.visible=points.length>=2
    if(!mesh.visible)return
    const last=points.length-1
    uniforms.fade.value=(closeUp?.34:1)*Math.max(0,1-(now-points[last].time)/life)
    for(let i=0;i<=count;i++){
      const u=i/count*last,k=Math.min(last-1,Math.floor(u)),t=u-k
      for(let r=0;r<2;r++){
        const name=r?'b':'a'
        const a=points[Math.max(0,k-1)][name],b=points[k][name],c=points[k+1][name],d=points[Math.min(last,k+2)][name]
        tmp.copy(b).multiplyScalar(1-2.5*t*t+1.5*t*t*t).addScaledVector(c,.5*t+2*t*t-1.5*t*t*t)
          .addScaledVector(a,-.5*t*(1-t)*(1-t)).addScaledVector(d,-.5*t*t*(1-t))
        xyz.setXYZ(i*2+r,tmp.x,tmp.y,tmp.z)
      }
    }
    xyz.needsUpdate=true
  }
  return {sample,clear}
}
