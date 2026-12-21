"""Shuolang. Landmarks use the 1344 x 756 drawing's coordinate system.
x measured from the character axis, y from the top, z towards the viewer.
"""
import bpy,bmesh,os
from mathutils import Vector as V
from math import sin,cos,tau,pi,sqrt,exp,radians
os.chdir(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
parts={}
S=306
def joint(name,x,y,z=0):
    global pos,faces,paint
    pos,faces,paint=[],[],[]
    parts[name]=(V((x,y,z)),pos,faces,paint)
def face(idx,mat,uv=None):
    faces.append(idx);paint.append((mat,uv))
def power(x,e):
    return abs(x)**e*(1 if x>0 else -1)
def seq(n):
    return [i/n for i in range(n+1)]
def solid(mat,rings,uv=None,cap=None):
    a=len(pos); n=len(rings[0])
    for i,row in enumerate(rings):
        pos.extend(row)
        if i:
            for j in range(n):
                k=(j+1)%n
                m=mat(i-1,j,n) if callable(mat) else mat
                ids=[a+j-n,a+k-n,a+k,a+j]
                tex=None
                if uv:
                    tex=[uv(r,q,n,pos[f],j) for r,q,f in [(i-1,j,ids[0]),(i-1,k,ids[1]),(i,k,ids[2]),(i,j,ids[3])]]
                face(ids,m,tex)
        else:face(list(range(a+n-1,a-1,-1)),cap or mat)
        a+=n
    face(list(range(a-n,a)),cap or mat)
def row(y,x,z,w,d,e=1,n=24):
    return [V((x+w*power(sin(tau*i/n),e),y,z+d*power(cos(tau*i/n),e))) for i in range(n)]
def shape(c,rows,e=1,n=20):
    solid(c,[row(*r,e=e,n=n) for r in rows])
def bulb(c,x,y,z,w,h,d,n=14):
    shape(c,[(y+h*sin(t),x,z,w*cos(t),d*cos(t)) for t in [(u-.5)*3.08 for u in seq(max(5,n//2))]],n=n)
def path(points,steps):
    vs=list(map(V,points))
    out=[]
    for k,(a,b) in enumerate(zip(vs,vs[1:])):
        m=(b-vs[max(0,k-1)])*.5
        n=(vs[min(k+2,len(vs)-1)]-a)*.5
        for i in range(steps):
            t=i/steps
            out.append(a+(b-a)*(3-2*t)*t*t+m*t*(1-t)**2-n*(1-t)*t*t)
    return out+[vs[-1]]
def tube(c,pts,r,n=7,sub=3,flat=1,axis=None):
    if isinstance(r,(int,float)):r=[r]*len(pts)
    line=path([(*p,w) for p,w in zip(pts,r)],sub)
    rings=[];u=V(axis).normalized() if axis else None
    for k,p in enumerate(line):
        t=V((line[min(k+1,len(line)-1)]-line[max(0,k-1)])[:3]).normalized()
        if u is None or abs(t.dot(u))>.97:u=t.orthogonal()
        u=(u-t*t.dot(u)).normalized();v=t.cross(u)*flat
        rings.append([V(p[:3])+max(.035,p.w)*(u*cos(i*tau/n)+v*sin(i*tau/n)) for i in range(n)])
    solid(c,rings)
def panel(c,pts,depth=2,rise=1,bevel=.15):
    pts=list(map(V,pts))
    o=sum(pts,V())/len(pts)
    solid(c,[[p-V((0,0,depth)) for p in pts],pts,[p.lerp(o,bevel)+V((0,0,rise)) for p in pts]])
def cloth(c,fn,n,m,d=2,uv=None):
    rings=[]
    for v in seq(m):
        side=[V(fn(u,v)) for u in seq(n)]
        rings.append(side+[p-V((0,0,d)) for p in side[::-1]])
    def lookup(i,j,l,p,k):
        return uv(min(j,l-1-j)/n,i/m)
    solid(c,rings,lookup if uv else None,cap='192538')
def skin(c,rows,uv,cap,e=1,n=28):
    # Surface-specific UV islands, reflected at the side seams only where needed.
    def tex(i,j,l,p,k):
        return uv(p,cos(tau*(k+.5)/l)>0,power(sin(j*tau/l),e),i)
    solid(c,[row(*r,e=e,n=n) for r in rows],tex,cap)
def project(rows,cap,margin=.92,b=1066,f=284,**kwargs):
    def atlas(p,front,u,i):
        y,x,z,w,d=rows[i]
        bias=(p.x-x)*margin
        return ((f+x+bias) if front else (b-x-bias),y)
    skin('atlas',rows,atlas,cap,**kwargs)
ink='10111a';hair='211d22';gray='4a4240';hide='4a3029';dark='22191c';iron='44434a';rim='969390'
fabric='242433';blue='25416a';light='466795';red='912d24';tan='b9734b';gold='a37a48';sides=(-1,1)


# Head landmarks in the separate 1024px portrait. The widths are in drawing
# pixels; the last two values are the front and rear depth of each section.
joint('head',0,153,0)
layers=[(64,57,15,9,-15),(90,60,22,19,-24),(143,66,30,27,-34),
 (202,73,34,32,-39),(262,80,36,34,-42),(331,89,36,35,-43),
 (390,96,35,35,-42),(431,101,35,36,-41),(452,104,34.6,36,-40),
 (478,107,34.8,33,-39),(501,110,34.7,33.6,-38),(530,114,34.5,34,-36),
 (566,118,34,34,-34),(595,122,33.2,34,-33),(623,125,32,33,-31),
 (645,128,31.4,32,-28),(680,132,31,34,-25),(710,136,30.5,34,-21),
 (745,140,28,33,-14),(784,145,24,34,-5),(827,150,19,33,6),
 (884,157,12,31,14),(934,163,3,28,23)]
rings=[]
for pix,y,w,f,b in layers:
    r=[]
    for i in range(64):
        a=i*tau/64
        x=w*sin(a); z=b+(1+cos(a))*.5*(f-b)
        if cos(a)>0:
            def g(cx,cy,dx,dy):
                return exp(-((x-cx)/dx)**2-((pix-cy)/dy)**2)
            z+=cos(a)*(.35*x*x/max(w,1)+10*g(0,579,5.3,110)+7*g(0,609,7.1,29)
                +3*g(0,712,13,33)+2.6*g(0,782,12,45)+4.5*g(14,490,11,62)
                +2*g(-14,436,13,44)-2*g(-14,479,9,21)+2*g(-20,537,10,36))
        r.append((x,y,z))
    rings.append(r)
def headtex(i,j,n,p,k):
    t=layers[i][0]; a=tau*j/n
    spread=min(265 if t<396 else 238,layers[i][2]*8.55)
    if cos(tau*(k+.5)/n)>0:
        return (512+spread*sin(a),t)
    return (512+182*sin(a),120+78*sin(t*.006))
solid('portrait',rings,headtex,hair)
for s in sides:
    # Ear helix, sideburns, chin and loose temple locks.
    bulb(tan,s*34,112,-.2,6.4,11.6,5)
    tube('70422f',[(s*x,y,z) for x,y,z in [(34,122,2),(39,113,3.6),(38,104,2),(35,106,2)]],[1.4,1.9,1.4,1.1])
    tube('432626',[(s*x,y,z) for x,y,z in [(34,115,4),(37,109,5),(34,108,5)]],[1,1.5,.15])
    for j in range(6):
        x=(32.8-j*.66)*s
        tube([hair,ink,'2a2324'][j%3],[(x,92+j*.8,8+j*2),(x*1.03,108,10+j),
           (x*1.04,124+j*1.3,8+j*2),(x*(1.19-.042*j),131+j*2.2,6+j*2.5)],
           [2.1,3.2,3,.06],6,3,.6)
    for j in range(8):
        x=(3.55*j+1)*s
        y=161-j*2.95
        tube(hair,[(x,y-7,27-j*1.16),(x,y-1.6,26-j*1.36),(x*1.024,y+2+j%3,25-j*1.4)],[1.6,2.3,.04],5,2)
    for j in range(11):
        f=(j-5)/5
        tube([ink,'302a29',hair][j%3],[(s*4,60,-12),(s*(19+3*f),68,-19+f*8),
            (s*(26+10*f),83,-28+f*17),(s*(24+11*f),97,-30+f*16),
            (s*(22+11*f+3*(j%2)),109+(j%4)*4,-32+f*18)],[4,6,6,4,.07],7,3)
    tube(hair,[(s*14,70,26),(s*25,80,29),(s*26,91,28),(s*(25 if s>0 else 19),104,31)],[2.6,2,1,.07])
    tube(ink,[(s*23,68,21),(s*34,76,16),(s*40,85,10),(s*47,81,8)],[3,2,1,.08])
    tube(ink,[(s*31,84,11),(s*40,92,6),(s*44,105,5)],[3.2,1.3,.06])
tube(ink,[(29,114,20),(32,112,13),(35,106,6),(35,100,-3)],1.55)
tube(ink,[(-24,87,26),(-31,85,19),(-35,86,7)],1.42)
# Horsehair knot and wind drawn locks.
bulb(hair,0,53,-19,18,15,17)
tube(blue,[(0,61,-14),(0,54,-20),(2,49,-26)],[12,13,12],18)
joint('plume',0,54,-20)
for j in range(19):
    a=tau*j/19;c=cos(a);s=sin(a);k=j%4
    line=[(8*c,51+9*s,-21),(14+12*c,45+12*s,-38),(32+17*c,62+16*s,-57),
          (44+17*c,91+19*s,-73),(65+14*c,110+13*s,-91),
          (85+13*c,114+15*s,-112),(98+15*c+5*k,124+27*s-6*k,-124-6*k)]
    tube([hair,ink,'312d2e','191820'][k],line,[5,7,9,8,5,3,.01],7,4,.74)
    if j%2==0:
        tube('514746',[(x+6*c,y+6*s,z) for x,y,z in line[:5]],[.1,.7,.91,.73,.08],5,4)


joint('body',0,340,0)
shape(tan,[(117,0,0,18,18),(147,0,-3,29,28),(172,0,-2,38,32)])
torso=[(167,0,0,42,29),(176,0,0,76,41),(191,0,0,86,47),(216,0,1,87,53),
       (244,0,0,82,55),(270,0,-1,76,51),(296,0,-2,71,45),(305,0,-1,76,46),(319,0,-2,68,42),
       (339,0,0,66,40),(361,0,0,65,40)]
project(torso,ink,.946,e=.81,n=36)
# Broad diagonal leather harness, raised against the painted tunic.
def chest_z(x,y):
    for a,b in zip(torso,torso[1:]):
        if a[0]<=y<=b[0]:
            f=(y-a[0])/(b[0]-a[0]);w=a[3]*(1-f)+b[3]*f;d=a[4]*(1-f)+b[4]*f
            return d*max(.12,1-abs(x/w)**2.48)**.407
    return 30
for first in [True,False]:
    def strap(u,v):
        x=(-64+67*v if first else -67+132*v)
        y=(184+78*v if first else 294-84*v)+(u-.5)*(24 if first else 18)
        return (x,y,chest_z(x,y)+(2 if first else 4))
    cloth('atlas',strap,4,18,5,lambda u,v:(284+strap(u,v)[0],strap(u,v)[1]))
    for u in (0,1):
        tube(dark,[strap(u,v) for v in seq(18)],.93,6,1)
def ring(y,w,d,h,c,x=0,z=0):
    shape(c,[(y+h*t,x,z,w*r,d*r) for t,r in [(-.5,.954),(-.402,1),(.402,1),(.5,.954)]],.88)
project([(314,0,0,69,45),(319,0,0,73,49),(342,0,0,71,49),(363,0,0,77,53),
    (369,0,0,69,47)],hide,.925,e=.86)
ring(340,73,50,11,'692522')
for j in range(2):
    tube('9a3c2b',[(73*sin(tau*u),339+3*sin(u*tau*28+j*pi),51*cos(tau*u)) for u in seq(138)],2.6,6,1)
bulb('772f25',0,343,53,11,10,9)
for s in sides:
    pts=[(s*3,342,54),(s*12,353,57),(s*18,376,62),(s*22,410-8*s,68)]
    tube('522121',pts,4.7)
    tube('a14932',[(x,y,z+3.8) for x,y,z in pts],1.48)
    for j in range(5):
        x,y,z=pts[-1]
        tube('813128',[(x,y,z),(x+(j-2)*2,y+10,z+1),(x+(j-2)*2.4,y+19+j%3*2,z)],[1.52,1.68,.03],6,2)
tube('7c3223',[(6,345,56),(35,371,55),(76,385,41),(91,385,4),(82,362,-19)],4.1)

joint('skirt',0,361)
def under(u,v):
    a=tau*u
    return ((68+32*v)*sin(a),351+v*(142+26*cos(a*2)+7*sin(27*a)+6*cos(a*15)),
        (44+18*v+4*sin(a*12))*cos(a)-6)
cloth(fabric,under,90,7,3)
# Separate leather-bound lamellar skirts with exterior and reverse sides.
for rear in (False,True):
    for s in (-1,0,1):
        def flap(u,v):
            f=u*2-1
            if s:
                x=(s*(55+39*v)+f*(17+6*v))
                y=357+v*(136-f*s*10)
                z=38+4*v-s*f*(15+8*v)+5*(1-f*f)
            else:
                x=f*(31+11*v)
                y=363+v*(109-12*abs(f))
                z=55+16*v-9*f*f
            return (x,y,-z-6 if rear else z)
        def uv(u,v):
            x,y,z=flap(.07+.86*u,.02+.935*v)
            return (1066-x if rear else 284+x,y)
        cloth('atlas',flap,10,9,-6 if rear else 6,uv)
        for edge in [[(0,v) for v in seq(8)],[(1,v) for v in seq(8)],[(u,1) for u in seq(8)]]:
            tube(dark,[flap(u,v) for u,v in edge],1.72,6,1)
        for v in [.235,.445,.659,.86]:
            for u in [.215,.485,.77]:
                x,y,z=flap(u,v)
                tube('592723',[(x,y-3,z),(x,y+3,z)],1.03,6,1)
joint('collar',0,173,0)
# A rolled cowl: irregular, thick cloth with a dropped ventral edge.
def cowl(a,v):
    w=42+31*sin(v*pi*.78)-14*v*v
    f=max(0,cos(a))
    return (w*sin(a),143+53*v+20*v*f**4+6*sin(2*a+5*v)-8*sin(a)**2,
        (w*.78+7*f+7*v)*cos(a)+6*f*v)
def scarf_uv(i,j,n,p,k):
    a=tau*j/n;front=cos(tau*(k+.5)/n)>0
    return ((284 if front else 1066)+(51 if front else -51)*sin(a),158+i*2.24+(13 if front else 2)*max(0,cos(a))**3)
solid('atlas',[[cowl(tau*i/52,v) for i in range(52)] for v in seq(14)],scarf_uv,blue)
for j in range(3):
    tube(['162742','192a40','314965'][j],[cowl(u*tau,.26+.308*j+.057*sin(4*pi*u+j)) for u in seq(52)],1.35,6,1)
# Each scarf tail has its own motion pivot and ragged hem.
for j,name in enumerate(['mantle','ribbons']):
    joint(name,(-1 if j else 1)*34,173,-32)
    def tail(u,v):
        f=u*2-1
        return ((1-2*j)*(38+v*(84-15*j)+66*v*v+f*(15-3*v)+25*sin(v*pi*1.4)),
            171+v*(163+38*j)+23*sin(v*5.7)+f*16*v+(29*sin(7*u)+11*sin(19*u))*v**7,
            -37-89*v-15*sin(v*7+u*1.8)-26*j*v+6*sin(8*u+v*4))
    cloth('atlas',tail,16,26,2,lambda u,v:(1027+u*13-27*v,201+v*117))
    for u in [0,.94]:
        tube('18273c',[tail(u,v) for v in seq(26)],1.09,5,1)


for s,L in zip(sides,'RL'):
    joint('leg'+L,s*41,373)
    z=-10*s
    pants=[(373,43*s,0,36,37),(440,51*s,0,44,46),(493,54*s,z,49,50),
        (512,59*s,z,46,44),(526,63*s,z,47,46),(544,66*s,z,39,40),
        (554,65*s,z,45,42),(567,65*s,z,39,38),(582,66*s,z,32,33)]
    project(pants,fabric,.81)
    joint('shin'+L,s*66,557,z)
    shin=[(566,66*s,z,31,31),(580,67*s,z,35,34),(595,69*s,z,36,34),
          (608,70*s,z,33,32),(630,74*s,z,26,30),(655,77*s,z-2,23,25),
          (673,80*s,z,25,24),(692,83*s,z,23,23)]
    project(shin,hide,.82,e=.83)
    ring(585,36,36,4,'302021',s*67,z)
    ring(607,34,34,4,dark,s*70,z)
    def greave(u,v):
        a=(u-.5)*2.12
        return (s*(72+8*v)+(27-4*v)*sin(a),605+70*v-6*abs(u*2-1),z+(37-6*v)*cos(a))
    cloth('atlas',greave,12,6,5,lambda u,v:(284+s*(70+8*v)+(u-.5)*31,611+58*v))
    for u in [0,1]:
        tube(dark,[greave(u,v) for v in seq(5)],1.45,6,1)
    boots=[(674,s*80,z,22,23),(684,s*81,z+5,25,30),(696,s*84,z+12,27,39),
        (704,s*87,z+20,32,48),(716,s*90,z+21,34,50),(724,s*90,z+21,34,50)]
    project(boots,dark,.8,e=.78)
    ring(725,34,51,9,ink,s*90,z+21)
    ring(718,34.4,51.5,3,'604438',s*90,z+21)
    for j in range(2):
        tube(hide,[(s*(84+j*3)+29*sin(t),702-(14-j*4)*cos(t),z+36+j*10) for t in [(u-.5)*pi for u in seq(12)]],3,6,1)

    # Bare upper arms built around the shoulder, biceps and elbow landmarks.
    joint('arm'+L,87*s,201)
    arm=[(184,s*88,1,11,16),(192,s*91,0,19,22),(206,s*94,-1,25,28),
         (226,s*99,1,26,29),(239,s*101,1,24,26),(252,s*106,3,26,28),
         (269,s*111,5,25,26),(285,s*118,4,20,21),(300,s*121,4,21,19)]
    def armuv(p,front,u,i):
        y,x,z,w,d=arm[i]
        return (284-abs(x)-.85*s*u*w if front else 1066+abs(x)+.80*s*u*w,y+4)
    skin('atlas',arm,armuv,tan)
    if s>0:
        ring(272,26,29,9,hide,112,5)
        ring(276,26,30,2,ink,113,5)
    joint('wrist'+L,s*120,290,4)
    lower=[(283,s*118,4,18,20),(298,s*122,10,23,26),
        (314,s*128,17,24,26),(330,s*131,23,23,25),(355,s*136,31,19,20),
        (383,s*140,40,15,17),(401,s*141,44,16,17)]
    project(lower,hide,.78)
    for j in range(6):
        y=328+j*12
        w=24-j*1.48
        ring(y,w,w+1,4,'2b2020' if j%2 else ink,s*(130+j*2),22+j*4.1)
    if s==1:
        def bracer(u,v):
            a=(u-.5)*2.81+.22
            return (130+11*v+(26-7*v)*sin(a),307+v*85+12*abs(u-.5)*2-6*sin(u*pi),
                24+v*20+(29-6*v)*cos(a))
        cloth('atlas',bracer,14,8,6,lambda u,v:(413+23*u+v*6,323+66*v))
        for u in [0,1]:
            tube(rim,[bracer(u,t) for t in seq(8)],1.6,6,1)
        bulb(rim,*bracer(.59,.26),4,5,3)
    # Flexed fingers in a loose fist, each knuckle has a separate curl.
    X=s*142
    bulb(tan,X,413,51,18,23,21)
    for k in range(4):
        dz=k*9-12
        x=X+s*(1-k*.68)
        y=408-k*1.5
        tube(['965b3a','b8744c','b8744c','c78858'][k],[(x+s*9,y,51+dz),(x+s*15,y+14,57+dz),
              (x+s*9,y+25,60+dz),(x-s*8,y+26,58+dz),(x-s*12,y+19,56+dz)],[6,6.6,5.9,5.3,4.7],9,3)
    tube('bd794e',[(X-s*7,406,56),(X-s*18,412,68),(X-s*13,423,74),(X-s*4,427,74)],[9,8,7,5],10,4)
    joint('guard'+L,89*s,194,0)
    if s<0:
        # Frayed cloth folded under the simple strap on the right side.
        for j in range(12):
            a=(j/11-.5)*pi
            tube(['55423a',hide,gray][j%3],[(-61,185,29*sin(a)),(-75,178,32*sin(a)),
                 (-88,174+5*sin(j*5),35*sin(a)),(-97-6*cos(j*3),176+j%4*4,36*sin(a))],
                 [4,6,5,.2],6,2)
        tube(hide,[(-55,208,43),(-65,187,29),(-66,175,4),(-67,185,-24),(-60,204,-42)],12,8,4,.42,(1,0,0))
        bulb(gold,-59,196,40,3.1,3.1,2)
    else:
        # Steel lames under the large asymmetric wolf mask.
        for j in range(2):
            def lame(u,v):
                a=tau*u
                return (110+12*j+9*v+(25+6*v)*sin(a),198+30*j+43*v-9*sin(a),(34+6*v)*cos(a))
            def lameUV(i,k,n,p,f):
                a=tau*k/n
                return (711+32*cos(a),217+28*j+26*i/4)
            solid('atlas',[[lame(u,v) for u in seq(24)[:-1]] for v in seq(4)],lameUV,iron)
            for v,c in [(1,dark),(.89,rim)]:
                tube(c,[lame(u,v) for u in seq(24)],2.1,6,1)


# Sculpt the left shoulder along its lateral axis. The side view supplies the snout relief.
wolf=[(58,170,204,26),(66,155,213,40),(76,151,224,47),(89,158,227,51),
      (105,164,217,49),(118,170,213,41),(129,181,209,34),(137,191,216,28),
      (148,198,218,25),(156,202,211,19)]
def beastUV(i,j,n,p,k):
    x,y,z=p
    return (284+x if k<n/2 else 1066-x, y*.8+wolf[i][1]*.1+wolf[i][2]*.1)
solid('atlas',[[(x,(a+b)/2-(b-a)/2*cos(tau*u),d*sin(tau*u)) for u in seq(32)[:-1]]
               for x,a,b,d in wolf],beastUV,iron)
for s in sides:
    tube('3c3b40',[(92,174,s*33),(83,158,s*34),(79,142,s*37)],[12,9,.05],8)
    tube(ink,[(93,171,s*43),(85,160,s*42),(79,145,s*38)],[6,3,.03],7)
    tube(rim,[(85,168,s*46),(110,176,s*45),(128,188,s*34)],[1.2,3,.15])
    tube(ink,[(107,185,s*49),(115,189,s*43),(126,192,s*37)],[1.7,4,1.1])
    tube('e7c184',[(111,186,s*49),(116,189,s*46),(122,191,s*42)],[.2,1.4,.12])
    for k in range(2):
        tube('bbb5a7',[(134+k*12,211,s*20),(134+k*11,219,s*19),(131+k*11,228,s*17)],[4,2,.14])
    for j in range(2):
        tube('5d5959',[(69,191+j*14,s*40),(86,202+j*12,s*52),(103,193+j*13,s*49),(115,197+j*8,s*42)],[.1,4,3,.09])
    tube(dark,[(62,165,s*29),(58,198,s*42),(87,228,s*38),(118,214,s*30)],2.6)
bulb('221f24',153,205,0,7,7,20)
# The original game's prop is kept on a distinct node for the unarmed design view.
joint('regalia',-142,417,55)

def cord3(c,pts,r,n=7,sub=1):
    tube(c,pts,[a*S for a in r] if type(r)==list else r*S,n,sub)
def sphere(c,x,y,z,r,n=9,steps=5):
    bulb(c,x,y,z,r*S,r*S,r*S,n)
def outline(c,pts,r,sub=3):
    cord3(c,pts,r,6,sub)
cord='552a26'; bronze='685039';frost='cfdfed';edge='9ca7b1';enamel='2d3641';steel='556170';spark='ffe691'
H=V((-142,417,55)); D=V((-.45,-.113,.886)).normalized()
B=D.cross(V((0,1,0))).normalized()
U=-B.cross(D).normalized()
def blade(t,y=0,b=0):
    return H+S*(D*t+U*y+B*b)
cord3(ink,[blade(-.31),blade(.24)],.037,14)
for i in range(11):
    t=i*.048-.29
    cord3(gold if i in (0,10) else cord,[blade(t),blade(t+.023)],.04,12)
for t in [-.326,.239]:
    cord3(gold,[blade(t-.04),blade(t),blade(t+.03)],[.044,.056,.042],12)
cord3(bronze,[blade(.251),blade(.302),blade(.331)],[.101,.144,.083],12)
for q in sides:
    outline(gold,[blade(t,q*h) for t,h in [(.249,.01),(.283,.122),(.361,.187),(.414,.244)]],[.049,.044,.025,.0005])
    for h in [.054,.117]:
        sphere(blue,*blade(.279,q*h,.045),.026)
# Broad fuller and a sinuous cloud pattern on the blue flats.
def sections(t):
    return (.32+1.138*t,.014+.044*t+.298*t**5,.084*(1-t**9)*(.94+.27*sin(t*pi*1.6))+.0005)
for c,lo,hi,d0,d1 in [(frost,-1,-.65,0,.182),(edge,-.65,-.47,.182,.254),(enamel,-.47,.54,.254,.282),(steel,.54,.84,.282,.213),(gold,.84,1,.213,0)]:
    rows=[]
    for a in seq(24):
        t,y,r=sections(a)
        rows.append([blade(t,y+r*h,r*b) for h,b in [(lo,-d0-.001),(lo,d0+.001),(hi,d1+.001),(hi,-d1-.001)]])
    solid(c,rows)
for q in sides:
    outline(gold,[blade(t,y+.03*sin(a*14)+.007,r*.28*q) for a in seq(16) if a<.85 for t,y,r in [sections(a)]],[.007*(1-i/14)+.0005 for i in range(14)],2)
    outline(gold,[blade(t,y,r*.28*q) for t,y,r in [sections(a*.29) for a in seq(6)]],[.036,.034,.02,.008,.012,.006,.0002])
    cord3(gold,[blade(.284,0,q*.105),blade(.284,0,q*.139)],.074,12)
    cord3(blue,[blade(.284,0,q*.14),blade(.284,0,q*.149)],.061,12)
    sphere(red,*blade(.284,0,q*.15),.044,n=8,steps=4)
    sphere(spark,*blade(.284,0,q*.188),.012,n=7,steps=4)




# Materials use the two original illustrations directly. The glTF exporter
# packs the source images, and all UVs are expressed in local mesh coordinates.
def material(title,tex=None,metal=0):
    mat=bpy.data.materials.new(title)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    shader=nodes.get('Principled BSDF')
    if tex:
        src=nodes.new('ShaderNodeTexImage')
        src.image=bpy.data.images.load(os.path.abspath(tex))
        src.image.pack()
    else:
        src=nodes.new('ShaderNodeVertexColor')
        src.layer_name='Pigment'
    src.location=(-420,200)
    mat.node_tree.links.new(src.outputs[0],shader.inputs[0])
    shader.inputs['Roughness'].default_value=.67 if metal<.5 else .37
    shader.inputs['Metallic'].default_value=metal
    return mat
mats=[material('Pigment'),material('Iron',None,.55),material('Paint - garment','shuolang-gemini.jpeg'),material('Paint - face','shuolang-face.jpeg')]
def index(c):
    if c=='atlas':return 2
    if c=='portrait':return 3
    return int(c in (rim,iron,steel,edge,gold,bronze,frost))
def xyz(v):
    return (v[0]/S,-v[2]/S,-v[1]/S)
for name,(origin,points,indices,shades) in parts.items():
    me=bpy.data.meshes.new(name)
    me.from_pydata([xyz(V(p)-origin) for p in points],[],indices)
    keys=sorted(set(index(c) for c,uv in shades))
    for i in keys:me.materials.append(mats[i])
    coords=me.uv_layers.new(name='Turnaround')
    data=me.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='CORNER')
    for f,(pig,uv) in zip(me.polygons,shades):
        ix=index(pig)
        f.material_index=keys.index(ix)
        if ix in [2,3]:
            w,h=(1344,756) if ix==2 else (1024,1024)
            for l,(x,y) in zip(f.loop_indices,uv):
                coords.data[l].uv=(x/w,1-y/h)
                data.data[l].color=(1,1,1,1)
        else:
            col=[k/255 for k in bytes.fromhex(pig)]+[1]
            for l in f.loop_indices:data.data[l].color_srgb=col
    bm=bmesh.new();bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for f in bm.faces:f.smooth=True
    for edge0 in bm.edges:edge0.smooth=edge0.calc_face_angle(0)<radians(53)
    bm.to_mesh(me);bm.free();me.update()
    ob=bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(ob)
    ob.location=xyz(origin-V((0,729,0)))
parents={'head':'body','plume':'head','collar':'body','mantle':'body','ribbons':'body','regalia':'wristR'}
for side in 'LR':
    parents.update({'guard'+side:'body','arm'+side:'body','wrist'+side:'arm'+side,'shin'+side:'leg'+side})
for name,parent in parents.items():
    ob=bpy.data.objects[name]
    ob.parent=bpy.data.objects[parent]
    ob.location=xyz(parts[name][0]-parts[parent][0])
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.shading.color_type='TEXTURE'
        space.region_3d.view_location=(0,0,1.12)
        space.region_3d.view_distance=3.78
        space.region_3d.view_rotation=(.75,.66,0,0)
        space.overlay.show_floor=False
        space.overlay.show_cursor=False
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('shuolang.blend'))
def export(name):
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(name+'.glb'),export_format='GLB',export_yup=True,export_apply=True)
export('shuolang')
for name in parts:
    mod=bpy.data.objects[name].modifiers.new('Battle','DECIMATE')
    mod.ratio=.45 if name=='head' else .32
    mod.use_collapse_triangulate=True
export('shuolang-field')
