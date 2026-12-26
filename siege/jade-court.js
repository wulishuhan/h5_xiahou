// The gates face the camera along +Z. All pieces join arena's existing batches.
const brass=0xb88042,teal=0x24615c,ink=0x0a1a21,blue=0x163441
const tau=2*Math.PI
export function courtGates(T,part,light,torch){
  const round=new T.CylinderGeometry(1,1,1,16).toNonIndexed()
  const orb=new T.SphereGeometry(1,12,8).toNonIndexed()
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=272+side*(4+i*3.45)
      part(x,4,-14,.67,9,.67,ink,0,round)
      for(const [y,r,h,col] of [[.19,1,.38,blue],[.47,.9,.14,brass],[.87,.8,.67,teal],[1.23,.93,.11,brass],[1.37,.81,.18,blue],[1.51,.75,.07,brass],[5.3,.71,.11,brass],[5.58,.84,.44,teal],[5.85,.95,.08,brass]]){
        part(x,y,-14,r,h,r,col,0,round)
      }
      for(let j=0;j<9;j++){
        const a=tau*j/18
        part(x+.674*Math.cos(a),3.44,-14+.674*Math.sin(a),.031,3.71,.03,brass)
      }
      for(let j=0;j<4;j++)part(x,5.94+j*.21,-14,1.5+j*.53,.16,1.53+j*.44,j%2?brass:blue)
      if(i%2===0)torch(x,-12.5)
      if(i===3)continue
      const mid=x+side*1.725
      part(mid,2.91,-14.72,3.5,6.4,.3,blue)
      for(let j=-3;j<=3;j++){
        part(mid+j*.312,3.01,-14.48,.226,3.73,.062,0xd38439,0,undefined,light)
      }
      for(let j=0;j<7;j++)part(mid,1.27+j*.58,-14.4,2.62,.069,.095,ink)
      for(const sign of [-1,1]){
        part(mid+sign*.53,3.12,-14.3,.062,3.05,.09,ink,sign*.54)
        part(mid+sign*.53,3.12,-14.3,.062,3.05,.09,ink,-sign*.54)
      }
    }
  }
  part(272,3.54,-14.72,8.1,7.62,.68,ink)
  for(let j=-10;j<=10;j++)part(272+j*.33,3.54,-14.3,.044,7.5,.056,teal)
  for(let i=0;i<96;i++){
    const a=i*tau/96
    for(const r of [2.85,3.38]){
      part(272+r*Math.cos(a),3.59+r*Math.sin(a),-14.08,.081,.24,.13,brass,a)
    }
    const r=3.11
    part(272+r*Math.cos(a),3.59+r*Math.sin(a),-14.01,i%4?.15:.38,.044,.16,i%4?brass:0xf9d398,a,undefined,light)
  }
  for(let i=0;i<12;i++){
    const a=i*tau/12
    part(272+2.23*Math.cos(a),3.59+2.23*Math.sin(a),-14.04,.88,.17,.23,teal,a+.47,orb)
    part(272+2.63*Math.cos(a),3.59+2.63*Math.sin(a),-13.88,.082,.082,.082,0x9df3d5,a,orb,light)
  }
  part(272,3.59,-13.95,1.53,1.53,.29,brass,0,orb)
  part(272,3.59,-13.84,1.42,1.42,.32,teal,0,orb)
  part(272,3.59,-13.58,.58,.58,.19,0xb6f3cf,0,orb,light)
  for(let i=0;i<5;i++)part(272,.052+i*.095,-12.78-i*.245,7.1-i*.22,.11,.54,blue)
}

// Side shrines are part of each obstacle's fade group, including its tassels.
export function jadeShrine(part,prop,near){
  if(near){
    for(let i=0;i<3;i++){
      prop('rock_tallF',.36+i*.48,-.39+i*.25,.89+i*.23,i*.77,0x73948c)
      prop('grass_leafsLarge',i*.43-.42,.39,1.05,i,0x87d3b4)
    }
    return
  }
  const X=.53
  for(let j=0;j<4;j++)part(X,.13+j*.22,-.39,2.41-.23*j,.2,1.96-.21*j,j===2?brass:blue)
  for(const s of [-1,1]){
    part(X+s*.62,1.73,-.4,.103,1.97,.103,0x8d3928,2)
    for(const y of [1.04,2.41,2.66])part(X+s*.62,y,-.4,.144,.071,.14,brass,2)
    for(const [u,y] of [[1.04,2.09],[1.37,2.48]]){
      part(X+s*u,y+.32,-.24,.025,.71,.026,brass)
      part(X+s*u,y,-.24,.151,.33,.14,0xdf4519,2)
      for(const h of [-.17,.17])part(X+s*u,y+h,-.24,.128,.042,.12,brass,2)
      part(X+s*u,y-.31,-.24,.032,.28,.03,0xd89646,2)
    }
    for(let j=0;j<5;j++){
      const u=j*.34
      part(X+s*u,2.74+.15*u*u,-.4,.48,.15,1.77,blue,0,s*u*.33)
      part(X+s*u,2.67+.15*u*u,-.4,.48,.04,1.82,brass,0,s*u*.33)
    }
  }
  for(let j=0;j<6;j++)part(X,2.84+j*.119,-.4,2.42-j*.367,.14,1.66-j*.236,j%2?blue:teal)
  part(X,3.64,-.4,.084,.46,.08,brass,3)
  part(X,1.75,-.59,.92,1.8,.09,ink)
  part(X,1.75,-.5,.66,.66,.09,brass,0,.785)
  part(X,1.75,-.43,.51,.51,.09,teal,0,.785)
  part(X,1.75,-.34,.17,.17,.09,0x8ffae9,1)
  for(let j=0;j<4;j++)prop('grass_leafsLarge',j*.55-.27,.43,.91,j*.58,0x70a692)
}

export function jadeFloor(c,wash,line){
  c.save()
  wash(0,0,9,'#041b29aa')
  for(const [r,w,col] of [[6.58,.08,'#b99860aa'],[6.38,.03,'#eed9aa9a'],[5.87,.4,'#071b2da4'],[5.62,.051,'#dfac60ab'],[5.51,.024,'#fadd88cc'],[4.3,.045,'#c096528a'],[3.6,.035,'#e8c49164'],[1.81,.08,'#cab98960']]){
    c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
  for(let i=0;i<96;i++){
    c.rotate(tau/96)
    line([-.17,5.9,0,6.09,.17,5.9,0,5.72,-.17,5.9],i%4?'#c5a46b80':'#ffdc8edc',.03)
    if(i%4===0){
      c.beginPath();c.moveTo(0,5.38)
      c.bezierCurveTo(-1.24,4.59,.11,3.92,0,2.91)
      c.bezierCurveTo(.76,4.04,.54,4.7,0,5.38)
      c.fillStyle='#578b8922';c.fill()
      c.strokeStyle='#c7ad7b74';c.lineWidth=.037;c.stroke()
      line([0,5.08,.17,4.78,.04,4.51,-.14,4.76,0,5.08],'#c0b5818e',.03)
      line([-.18,6.61,0,7.07,.18,6.61],'#8ad9bc97',.038)
    }
    if(i%12===0){
      for(let j=0;j<4;j++)line([-.59,1.98+j*.137,.59,1.98+j*.137],'#dcb97965',.065)
      wash(0,6.56,.91,'#4cf4c940')
    }
  }
  c.restore()
}
