// Snow-laden limbs are folded fans with an uneven, scalloped edge. Append them
// directly to the scenery buffers so the whole tree shares one occlusion fade.
export function snowPine(T,vertices,colors,x,z,h,seed,tiers=5){
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const tint=new T.Color()
  function tri(a,b,c,hex){
    tint.set(hex)
    for(const p of [a,b,c]){
      vertices.push(x+h*p[0],h*p[1],z+h*p[2])
      colors.push(tint.r,tint.g,tint.b)
    }
  }
  const bend=rand()*.12-.06
  const coords=(a,r,y,w=0)=>[bend*y+Math.cos(a)*r-Math.sin(a)*w,y,Math.sin(a)*r+Math.cos(a)*w]
  for(let i=0;i<7;i++){
    const a=i*2*Math.PI/7,b=(i+1)*2*Math.PI/7
    tri(coords(a,.042,-.06),coords(a,.006,1),coords(b,.042,-.06),i%3?0x34222a:0x6b4540)
    tri(coords(b,.042,-.06),coords(a,.006,1),coords(b,.006,1),0x382734)
  }
  const detailed=tiers>3
  for(let j=0;j<tiers;j++){
    const u=j/(tiers-1),n=(detailed?8:6)-Math.round(u*2)
    const offset=j*2.4+rand()
    for(let k=0;k<n;k++){
      const a=offset+k*2*Math.PI/n+rand()*.25
      const length=(.335-.22*u)*(.83+.31*rand())
      const y=.37+.52*u+.043*rand()
      const drop=.14-.06*u
      const base=coords(a,0,y+.055),underside=coords(a,.26*length,y-.105)
      const crest=coords(a,.38*length,y+.01)
      const cap=[0x93bad9,0x729bc2,0xacc7dc,0xbad7eb][Math.floor(rand()*4)]
      const segments=detailed?8:4
      let prev,prevTop
      for(let l=0;l<=segments;l++){
        const t=l*2/segments-1
        const r=length*(1.01-.53*t*t-(l%2?.19:0)+rand()*.11)
        const edge=coords(a,r,y-drop*r/length-.04*t*t,length*t*.56)
        const snow=coords(a,r*.85,y-drop*r/length+.035-.028*t*t,length*t*.51)
        if(l){
          tri(base,edge,prev,l%2?0x184555:0x113440)
          tri(underside,prev,edge,0x102e38)
          tri(crest,snow,prevTop,l%3?cap:0x9dbed6)
          tri(snow,prev,prevTop,0x32566a)
          tri(edge,prev,snow,0x357183)
        }
        prev=edge;prevTop=snow
      }
    }
  }
}

// Baked pools of lantern light, shadows and windblown plum petals.
export function snowWash(c){
  c.save()
  let seed=391
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  function pool(x,y,rx,ry,col){
    c.save();c.translate(x,y);c.scale(rx,ry)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  for(const s of [-1,1]){
    const x=s*6.22,y=-4.18-s*.37
    pool(s*9,.6,6.6,10,'#0816328c')
    pool(x+s,y-.5,4,2.9,'#051734c4')
    pool(x-s*1.24,y+1,3.2,2.45,'#ff883890')
    pool(x-s*1.24,y+1,1.2,.65,'#ffe09798')
    pool(s*7,4.35,4.8,2.2,'#07132caa')
    for(let i=0;i<130;i++){
      const u=s*(3.8+rand()*6),v=4.55+(rand()-.5)*3.1+.45*Math.sin(u)
      c.fillStyle=i%3?'#d73b42ab':'#ff938bc9'
      c.beginPath();c.ellipse(u,v,.036+rand()*.058,.032,rand()*3,0,Math.PI*2);c.fill()
    }
  }
  c.restore()
}
