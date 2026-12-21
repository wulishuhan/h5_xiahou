"""Shuolang chibi model. Blender 5.3. x right, y down, z towards viewer."""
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
    if c in (strand,pelt):
        offset=(len(pos)%97)/97*.46
        def along(i,j,n,p,k):
            return atlas(0 if c==strand else 2,offset+.48*(k+(j!=k))/n,i/(len(rings)-1))
        solid(c,rings,along,ink if c==strand else silver)
    else:solid(c,rings)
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
    solid(c,rings,lookup if uv else None,cap=fold if c==silk else steel)

ink='0c090f'; charcoal='20191f'; hair='161217'; lock='292128'; glint='47383b'
skin='e1a993'; tan='ad6c60'; flesh='843e34'; sun='ffde9f'
steel='39343b'; shadow='201c25'; edge='887d76'; silver='d3c7ae'; white='ffeecd'
bronze='754936'; gold='bf8950'; lemon='eed09b'; ox='711738'; red='d72930'; flame='ff5931'
blue='bd1632'; fold='6a0c29'; sky='f74c38'; cyan='62ecff'; hide='402226'
sides=(-1,1)
def ring(y,w,d,h,c,x=0,z=0):
    shape(c,[(y+h*t,x,z,w*r,d*r) for t,r in [(-.5,.93),(-.31,1),(.31,1),(.5,.93)]],.87)
def inset(c,points,border,under,depth=4,bevel=2):
    p=list(map(V,points));o=sum(p,V())/len(p)
    panel(under,p,depth,bevel)
    panel(c,[v.lerp(o,border)+V((0,0,bevel+1)) for v in p],2,1)
def gem(x,y,z,w,h,c,base=gold):
    p=[(x,y-h,z),(x+w,y,z),(x,y+h,z),(x-w,y,z)]
    inset(c,p,.26,base,5,2)
    panel(white,[(x-.32*w,y-.13*h,z+5),(x,y-.55*h,z+5),(x+.27*w,y-.12*h,z+5)],1,.1)
def section(rows,y):
    for a,b in zip(rows,rows[1:]):
        if a[0]<=y<=b[0]:
            return [q+(t-q)*(y-a[0])/(b[0]-a[0]) for q,t in zip(a,b)]
    return rows[-1] if y>rows[-1][0] else rows[0]
# Surface groups remain separate UV materials in both exports.
strand,pelt,silk,brushed,etched='fffeea','fffeeb','fffeec','fffeed','fffeee'
def atlas(tile,u,v):
    return ((tile%2)*.5+.007+.486*u, .993-(tile//2)*.5-.486*v)
def emboss(tile,u,v):
    return ((tile%2)*.5+.005+.49*u, (.995-.462*v) if tile<2 else (.522-.517*v))
def relief(tile,fn,n=18,m=16,depth=6,region=(0,0,1,1)):
    x,y,w,h=region
    cloth(etched,fn,n,m,depth,lambda u,v:emboss(tile,x+w*u,y+h*v))
def bracer(s,shin):
    def plate(u,v):
        a=(u-.5)*2.92
        x=70+10*v if shin else 142+18*v
        y=561+113*v if shin else 381+87*v
        radius=(55-11*v if shin else 48-12*v)
        f=cos(a)
        return (s*x+radius*sin(a),y+13*(1-f)*(1-2*v),
              (z if shin else 12+29*v)+(radius+5)*f+4*exp(-a*a*23)+3*sin(pi*v))
    relief(2,plate,20,16,8)
    for v in (0,1):tube(gold,[plate(u,v) for u in seq(20)],1.8,6,1)
    for h in sides:
        for k in range(3):
            pts=[plate(.5+h*(.04+.39*u),.22+k*.24-.12*sin(u*pi*.76)) for u in seq(12)]
            tube(bronze,[(x,y,z+2.3) for x,y,z in pts],2.55,6,1)
            tube(lemon,[(x,y-1,z+4.1) for x,y,z in pts],.85,5,1)
            x,y,z=pts[9]
            bulb(gold,x,y,z+5,2.84,2.84,2.84,9)
# Head uses the same mesh builders and pigment palette as the rest of the model.
with open('qhead.py', encoding='utf8') as f:
    exec(compile(f.read(),'qhead.py','exec'))

# Body armour, crossed lapels and a compact brocade belt
joint('body',0,411,0)
shape(skin,[(243,0,-6,32,28),(285,0,-4,34,37),(316,0,0,58,48)])
shape(shadow,[(279,0,0,52,37),(302,0,0,97,53),(327,0,0,105,66),(358,0,0,93,65),(401,0,0,81,53),(446,0,0,79,55)],.83,32)
for side in sides:
    def cuirass(u,v):
        a=(u-.5)*2.84
        r=1-.14*v
        crest=exp(-((v-.34)**2+a*a)*32)
        return (sin(a)*103*r,303+103*v-9*sin(a)**2,
                side*(cos(a)*(80-13*v)+10*crest+4*cos(a)*sin(v*17)+7))
    relief(0 if side>0 else 3,cuirass,32,24,side*11)
    for v in (0,1):tube(bronze,[cuirass(u,v) for u in seq(24)],2,6,1)
    for h in sides:
        for j in range(3):
            line=[cuirass(.5+h*(.015+.42*u),.36+.205*j-.24*u) for u in seq(18)]
            tube(shadow,[(x,y,z+side*2) for x,y,z in line],2.7,7,1)
            tube(gold,[(x,y-.8,z+side*4) for x,y,z in line],1.3,6,1)
            for ix in [3,10,16]:
                x,y,z=line[ix]
                bulb(lemon,x,y,z+side*5,2.2,2.2,2.7,8)
gem(0,359,90,9,16,ox)
ring(419,92,69,46,hide)
for y in [399,438]:ring(y,94,71,4,bronze)
def belt(u,v):
    a=tau*u
    return (94*sin(a),396+45*v-5*sin(a*2),73*cos(a))
solid(etched,[[belt(u,v) for u in seq(64)[:-1]] for v in seq(6)],
      lambda i,j,n,p,k:emboss(2,((k+8)%16+(j!=k))/16,i/6*.32),hide)
ring(419,26,13,35,bronze,0,72)
bulb(gold,0,419,85,19,19,6)
bulb(ox,0,419,90,14,14,6)
def buckle(u,v):
    a=tau*u
    return (26*v*sin(a),418+21*v*cos(a),102-8*v*v)
relief(0,buckle,32,7,7,(.1,.08,.8,.62))
for j in range(10):
    a=tau*j/10
    bulb(gold,25*sin(a),418+20*cos(a),95,2,2,2,8)
bulb(ox,0,418,102,10,9,5)
bulb(red,0,417,104,7,6,4)
bulb(lemon,-2,415,108,2,2,1)
# Independent skirt panels radiate around the waist.
joint('skirt',0,425,0)
shape(charcoal,[(405,0,0,70,49),(449,0,0,85,64),(483,0,0,102,75)],.89,28)
for j in range(12):
    a=tau*j/12
    reach=135+29*sin(a)**2+11*cos(a*3)
    # Supple undercoat continues below the heavy lamellar skirts.
    def flap(u,v):
        t=a+(u-.5)*.573
        r=sin(pi*u)
        length=reach+17+11*(1-cos(t))+14*sin(pi*u)+8*cos(3*t)
        return ((73+68*v+5*r)*sin(t),411+length*v,(59+42*v+r*4)*cos(t)-32*v*v)
    cloth(silk,flap,10,12,2 if cos(a)>0 else -2,lambda u,v:atlas(1,.07+.45*u,v))
    for k in range(3):
        def plate(u,v):
            t=a+(u-.5)*.53
            f=(k+v*1.15)/3
            rib=sin(pi*u)
            return ((77+64*f+rib*5-k*1.4)*sin(t),413+reach*f+7*abs(u-.5),
                    (62+50*f+rib*5)*cos(t)-21*f*f)
        relief(3,plate,12,7,5 if cos(a)>0 else -5,(.003,.24*k,.492,.24))
        if k==2:
            tube(bronze,[plate(u,1) for u in seq(12)],2.4,6,1)
            tube(gold,[plate(u,.96) for u in seq(12)],1,5,1)
def tabard(u,v):
    m=2*u-1
    return (m*(21+20*v)+9*sin(5*v),417+v*(185-22*u),74+37*v+4*sin(u*6+v*2))
cloth(silk,tabard,18,20,3,lambda u,v:atlas(1,u*.8,v))
def apron(u,v):
    m=2*u-1
    return (m*(21+18*v)-6*v,415+v*(157-21*u),79+39*v+5*sin(u*5+2*v))
relief(2,apron,14,18,3,(.22,.21,.56,.79))
for s in sides:
    def braid(v):
        return (s*(28+27*v+7*sin(v*3)),403+95*v,78+19*v)
    for j in range(2):
        tube(red if j else ox,[(x+3*cos(v*37+j*pi),y,z+3*sin(v*37+j*pi)) for v in seq(36) for x,y,z in [braid(v)]],2.6,6,1)
    x,y,z=braid(1)
    bulb(gold,x,y,z,6,8,6)
    for j in range(5):
        tube(red if j%2 else ox,[(x,y+4,z),(x+j-2,y+24,z+2),(x+s*4+(j-2)*4,y+49+6*sin(j*2),z+1)],[2,3,1],5,3)
# Folded silk wrap, high on the right, extending diagonally across the chest.
joint('collar',0,292,0)
def scarf(a,v):
    p=sin(a); f=cos(a); r=sin(pi*v)+.16*sin(16*v+3*p)
    return ((72+16*r)*p+16*v,247+51*v+max(f,0)**2*25*v+8*p+6*sin(3*a+4*v),
            (77+18*r)*f+4+6*r*max(0,f))
solid(silk,[[scarf(tau*u,v) for u in seq(64)[:-1]] for v in seq(16)],
      lambda i,j,n,p,k:atlas(1,i/16,((k+8)%16+(j!=k))/16),fold)
for layer in range(3):
    def shawl(u,v):
        w=(layer+v)/3
        x=-71+u*216+10*w+10*sin(3*u)
        return (x,257+49*w+u*(22+59*w)+11*sin(pi*u)+7*sin(7*u+w*4),
           45+57*sin(2.92*u+.16)-23*u+25*sin(u*pi*.5)**4+8*sin(v*pi)+w*8)
    cloth(silk,shawl,27,7,6,lambda u,v:atlas(1,(layer+v)/3,u))
    if layer==2:
        tube(bronze,[shawl(u,.94) for u in seq(28)],1.4,6,1)
        for i in range(6):
            tube(gold,[shawl(.5+.07*i+.064*t,.89-.29*sin(pi*t)) for t in seq(10)],[.15]+[1]*9+[.15],5,1)
joint('mantle',-58,282,-60)
# The weight of the wolf pelt falls behind the sword arm.
for k in range(32):
    f=(k%12)/11
    rank=k//12
    l=121+rank*77+71*f+28*sin(k*7)
    x=-62-101*f
    d=-81-53*(1-f)
    tube(pelt,[(-54-46*f,274,d*.31),(x,298,d*.73),(x-32,307+l*.27,d-22),
       (x-35+13*cos(k),307+l*.55,d-36),(x-41+22*cos(k),306+l*.8,d-55),
       (x-49+27*cos(k),304+l,d-63+20*sin(k))],[12,27,28,21,12,.1],8,3,.55,(1,0,0))
for rowIndex in range(4):
    for j in range(10):
        f=j/9
        x=-90-89*f-13*rowIndex
        y=280+rowIndex*60+16*sin(j*7)
        d=-132+40*f-22*rowIndex
        tube(pelt,[(x+45,y,d+51),(x,y+28,d+8),(x-22+14*sin(j*8),y+79,d-21),
           (x-47+23*cos(j),y+110+24*cos(j*4+rowIndex),d-39)],
           [10,21,14,.1],8,3,.58,(1,0,0))
joint('ribbons',52,281,-45)
for j in range(3):
    def tail(u,v):
        m=2*u-1
        return (59+(175-63*j)*v+44*sin(6*v+.91*j)+m*(17+20*v),
                263+(225+64*j)*v+26*sin(5*v+j*.9)+m*14-(34*abs(m)+9*sin(12*u))*v**6,
                -31-(146+24*j)*v+24*cos(6*v+j)+m*(17+10*v))
    cloth(silk,tail,16,24,1,lambda u,v:atlas(1,u,v))
    for t in (.78,.81):
        tube(gold,[tail(u,t-.04*sin(u*pi)) for u in seq(16)],1.2,6,1)

# Leg guards, arm bindings and boots
for s,L in zip(sides,'RL'):
    z=-s*9
    joint('leg'+L,52*s,449)
    # Mail under each articulated skirt panel hides gaps on high steps.
    thigh=[(434,52*s,0,24,25),(465,55*s,z,28,29),(498,58*s,z,33,34),
           (529,61*s,z,39,40),(559,68*s,z,39,40),(586,70*s,z,34,34),(609,71*s,z,26,26)]
    solid(etched,[row(*section(thigh,434+175*t),e=.93,n=32) for t in seq(18)],
          lambda i,j,n,p,k:emboss(3,((k%16)+(j!=k))/16,i/18),hide)
    ring(556,41,40,9,steel,65*s,z)
    joint('shin'+L,70*s,585,z)
    shape(hide,[(569,s*69,z,35,36),(587,s*71,z,42,41),(620,s*76,z,41,41),(680,s*81,z,32,35),(699,s*83,z+6,36,39)],.88)
    for y,x,r,c,h in [(589,72,47,ink,24),(595,72,48,gold,7),(638,77,39,bronze,8),(664,80,38,gold,10)]:
        ring(y,r,r,h,c,x*s,z)
    # Bindings wrap over a long tapered greave.
    def calf(u,v):
        a=(u-.5)*3.42
        radius=48-13*v
        return (s*(70+11*v)+radius*sin(a),563+117*v+10*(1-v)*abs(sin(a)),z+(radius+6)*cos(a))
    relief(2,calf,18,13,6,(0,.22,1,.78))
    for h in sides:
        def lace(u,v):
            a=(u-.5)*3.3
            f=.51+.285*h*sin(a)+.058*(v-.5)
            r=54-13*f
            return (s*(70+11*f)+r*sin(a),563+117*f,z+(r+6)*cos(a))
        relief(2,lace,20,4,2,(0,.067,1,.074))
    for yp,rp in [(581,50),(667,40)]:ring(yp,rp,rp,8,bronze,s*(72 if yp<600 else 80),z)
    def poleyn(u,v):
        a=tau*u
        return (s*72+33*v*sin(a),578+26*v*cos(a),z+69-15*v*v)
    relief(1,poleyn,24,8,9,(.08,.13,.84,.77))
    # Cross the boot bindings over the rear calf.
    for sign in sides:
        def binding(u,v):
            a=(u-.5)*3.9
            f=.50+.25*sign*sin(a)+.095*(v-.5)
            r=51-7*sin(a)*sign
            return (s*(72+12*f)+r*sin(a),560+116*f,z-r*cos(a))
        relief(2,binding,24,4,-4,(0,.065,1,.085))
    def heel(u,v):
        a=(u-.5)*3.6
        return (s*83+39*sin(a),657+32*v+7*cos(a),z+4-42*cos(a))
    relief(2,heel,20,6,-4,(0,.01,1,.33))
    shape(charcoal,[(659,s*81,z,32,32),(678,s*82,z+6,36,43),(691,s*84,z+19,41,58),
      (704,s*84,z+24,45,62),(723,s*84,z+24,46,63),(728,s*84,z+24,43,61)],.73,24)
    ring(721,51,69,15,ink,84*s,z+24)
    ring(713,51,69,6,bronze,84*s,z+24)
    # A continuous toe cap carries a chevron over the curved boot front.
    shape(steel,[(682,84*s,z+38,29,27),(691,84*s,z+42,42,44),
                 (705,84*s,z+40,49,54),(712,84*s,z+39,49,54)],.8,24)
    for j in range(2):
        arc=[]
        for u in seq(16):
            a=(u-.5)*pi*.96
            arc.append((s*84+(46-2*j)*sin(a),702-10*j-7*abs(sin(a)),z+43+(56-j*6)*cos(a)))
        tube(gold if j==0 else edge,arc,[.3]+[3]*15+[.3],7,1)
    def toe(u,v):
        a=(u-.5)*3.25
        return (s*84+(45+7*v)*sin(a),676+34*v+10*abs(sin(a))*(1-v),z+39+(32+27*v)*cos(a))
    relief(2,toe,22,8,4,(0,.25,1,.74))
    joint('arm'+L,100*s,316)
    shape(charcoal,[(294,102*s,0,16,16),(311,108*s,0,34,36),(334,117*s,1,36,37),
      (355,129*s,2,34,36),(380,139*s,8,30,31),(403,143*s,11,28,27)],.94)
    ring(357,37,38,17,hide,130*s,2)
    ring(351,38,39,6,gold,128*s,2)
    joint('wrist'+L,s*142,391,10)
    shape(charcoal,[(376,s*139,7,28,28),(398,s*144,12,34,34),(415,s*147,17,37,41),
        (442,s*154,29,33,33),(465,s*159,42,28,28),(489,s*165,52,30,29)],.89)
    for i in range(3):
        ring(405+i*25,42-i*4,42-i*4,11,gold if i!=1 else bronze,s*(145+i*7),14+11*i)
    bracer(s,False)
    def sleeve(u,v):
        a=(u-.5)*3.62
        return (s*(143+16*v)+(45-9*v)*sin(a),391+78*v,11+31*v-(45-10*v)*cos(a))
    relief(3,sleeve,24,10,-5,(0,0,.83,.48))
    X=s*165
    # Fitted fingerless gauntlet, closed sword hand and relaxed off hand.
    bulb(hide,X,478,49,29,19,30,18)
    if s>0:bulb(hide,X,489,52,27,28,32,18)
    for k in range(4 if s>0 else 0):
        t=29+k*15.3
        if s<0:
            digits=[(X-15,483,t),(X-24,495,t+3),(X-17,513,t+6),(X+6,517,t+7),(X+17,504,t+7)]
        else:
            length=[28,39,46,42][k]
            digits=[(X+10,486,t),(X+19,502,t),(X+18,504+length*.44,t),(X+12,504+length*.77,t+3),(X+2,503+length,t+5)]
        tube(skin,digits,[8,8.6,7.9,7.1,4.8],9,3)
        tube(hide,digits[:2],[9.1,8.4],9,3)
        for ratio in [.45,.74]:
            u=ratio
            tube(tan,[(X+20,503+length*u,t-5),(X+24,505+length*u,t),(X+20,503+length*u,t+5)],[.1,.67,.1],6,2)
        bulb(gold,X+26,496,t+1,2.15,2.7,2.7,9)
        bulb(skin,*digits[-1],5.2,5.4,5.8,10)
    thumb=[(X-s*17,481,61),(X-s*24,491,73),(X-s*16,504,81),(X+s*5,507,82)] if s<0 else [(X-13,480,67),(X-17,490,75),(X-23,504,82),(X-20,516,84)]
    if s>0:
        tube(skin,thumb,[11,11,9,6],10,3)
        bulb(skin,*thumb[-1],6,6,6,10)
    ring(471,33,33,10,ox,X,48)
    ring(468,34,34,4,bronze,X,48)
    for j in range(12):
        a=tau*j/12
        bulb(gold,X+33*sin(a),471,48+33*cos(a),2.2,2.4,2.2,9)
    joint('guard'+L,105*s,312,0)
    # Taper the pelt along the shoulder and across the back.
    for k in range(25 if s>0 else 0):
        a=(k%17)*.28-.84
        t=k//17
        x=s*(96+24*cos(a))
        z=sin(a)*58
        tube(pelt,[(s*57,285,z*.4),(x,274+14*t+5*cos(k*4),z*.88),
               (x+s*32,274+24*t+6*sin(k*2),z*1.21),
               (x+s*(80+20*cos(4*k)),260+44*t+24*sin(k*3.7),z*1.46-19)],
              [15,24,13,.12],9,3,.65,(0,0,1))
    if s<0:
        for i in [1,0]:
            def shoulder(u,v):
                a=(u-.5)*4.68
                radius=52+14*v
                return (-113-14*i+radius*sin(a),278+i*30+48*v+10*cos(a),radius*cos(a))
            relief(3,shoulder,32,8,7,(0,i*.24,1,.24))
            tube(gold,[shoulder(u,1) for u in seq(28)],2,6,1)
    else:
        # A shaped mask on a domed guard, with separate ears and canine teeth.
        bulb(steel,137,315,1,63,58,66,24)
        def rearGuard(u,v):
            a=(u-.5)*3.65
            r=56+12*sin(pi*v)
            return (136+r*sin(a),276+78*v+7*cos(a),-2-r*cos(a))
        relief(2,rearGuard,26,12,-7)
        tube(gold,[rearGuard(u,1) for u in seq(22)],2.2,6,1)
        def mask(u,v):
            x=2*u-1
            def g(m,n,w,h):return exp(-((abs(x)-m)/w)**2-((v-n)/h)**2)
            muzzle=39*g(0,.51,.32,.14)
            brow=16*g(.38,.25,.28,.09)
            mouth=15*g(0,.68,.21,.12)
            jaw=18*g(0,.82,.31,.12)
            width=69-25*v**4+7*sin(v*27)*abs(x)**3
            return (140+width*x,261+122*v+abs(x)**3*(21*sin(3*v)-23*v**3),
                    14+61*(1-x*x*.89)*sin(.43+2.22*v)+muzzle+brow-mouth+jaw)
        relief(1,mask,48,42,17)
        for h in sides:
            for j in range(3):
                pts=[(140+h*(39+12*u+4*j),275+28*j+26*u,51-23*u) for u in seq(9)]
                tube(gold,pts,[.32]+[2.05]*8+[.1],7,2)
            for j in range(5):
                a=j*.5
                bulb(bronze,140+h*(60+6*sin(a)),292+j*12,33-7*j,4,4,4,9)
        for h in sides:
            def ear(u,v):
                return (140+h*(58-21*v+(u-.5)*(5+37*v)),239+55*v+9*u,33+14*v+7*sin(pi*u))
            relief(1,ear,8,9,14,(.006,.006,.216,.22))
            tube(silver,[(140+h*11,332,99),(140+h*10,340,98),(140+h*8,351,90)],[4,3,.2],10,3)
            for k in range(3):
                tube(edge,[(140+h*45,298+15*k,33),(140+h*62,303+15*k,25),
                    (140+h*(81-4*k),294+23*k,1)],[11,10,.1],7,3,.58)
            tube(gold,[(140+h*51,292,23),(140+h*62,311,-17),(140+h*36,344,-51)],[3,4,1])
def cord3(c,pts,r,n=7,sub=1):
    tube(c,pts,[a*S for a in r] if type(r)==list else r*S,n,sub)
def sphere(c,x,y,z,r,n=9,steps=5):
    bulb(c,x,y,z,r*S,r*S,r*S,n)
def outline(c,pts,r,sub=3):
    cord3(c,pts,r,6,sub)
cord='552a26'; frost='e5ded3';enamel=brushed;spark='ffe691'
H=V((-165,499,56)); D=V((-.45,-.113,.886)).normalized()
B=D.cross(V((0,1,0))).normalized()
U=-B.cross(D).normalized()
def blade(t,y=0,b=0):
    return H+S*(D*t+U*y+B*b)
# Grasp in the blade frame. The thumb crosses the index, the other fingers wrap under the grip.
joint('grasp',-165,499,56)
def palm(t,y,b):
    return H+D*t+U*y+B*b
tube(hide,[palm(-33,19,1),palm(-15,21,1),palm(10,22,1),palm(32,17,1)],[8,15,15,9],14,4)
for j in range(4):
    t=[-24.6,-8.5,8.7,25.6][j]
    width=[7.1,7.74,8.08,7.64][j]
    d=j-1.5
    curve=[.85,.97,1,.93][j]
    line=[palm(t*.94,22*curve,9),palm(t,16*curve,19*curve),palm(t+.5,1,24*curve),palm(t-.6,-13*curve,20*curve),palm(t-1.9,-21*curve,6),palm(t-3,-19,-11),palm(t-4,-11,-16)]
    tube(skin,line,[width*r for r in [1,1.03,1,.95,.94,.82,.54]],12,4)
    bulb(skin,*line[-1],5.4,5.5,5.4,10)
    tube(hide,line[:3],[width*1.24,width*1.21,width*1.075],12,3)
    tube(bronze,[palm(t-6,2,24*curve+5),palm(t,1,24*curve+width+1),palm(t+6,2,24*curve+5)],[.74,1.22,.74],7,3)
    bulb(bronze,*palm(t,11,22*curve+width),3.72,3.85,3.72,10)
    bulb(lemon,*palm(t,11,22*curve+width+2.4),1.91,1.94,1.92,9)
    for y,b in [(-11,21)]:
        tube(flesh,[palm(t-5,y*curve,b*curve+5),palm(t-1,y*curve-1.5,b*curve+width+.32),palm(t+5,y*curve,b*curve+5)],[.1,.48,.08],6,4)
    if j<3:
        tube('!522d2b',[palm(t+width,13,23),palm(t+width,2,25.6),palm(t+width,-12,23),palm(t+width-1,-23,5)],[.32,1.08,.92,.21],6,3)
thumb=[palm(16,24,-10),palm(31,18,-16),palm(38,7,-6),palm(36,8,14),palm(24,3,28)]
tube(skin,thumb,[10,11,10,9,7.3],13,4)
bulb(skin,*thumb[-1],7.2,7.4,7.6,14)
tube('f0b9a3',[palm(32,7,23),palm(26,4,33),palm(22,3,34)],[3.3,4.6,3.1],9,3,.4,D)
tube(tan,[palm(37,2,12),palm(40,7,13),palm(37,12,12)],[.2,.87,.2],6,2)
joint('regalia',-165,499,56)
cord3(ink,[blade(-.31),blade(.24)],.046,14)
for i in range(11):
    t=i*.048-.29
    cord3(bronze if i in (0,10) else cord,[blade(t),blade(t+.023)],.048,12)
    for side in sides:
        cord3('8e2422' if side>0 else '591822',[blade(t+u*.046,.049*cos(u*tau*side),.049*sin(u*tau*side)) for u in seq(20)],.0066,6,1)
    if i in (1,2,8,9):
        sphere(gold,*blade(t+.021,0,.052),.008)
for a in range(8):
    t=a*pi/4
    cord3(bronze,[blade(-.358,.047*cos(t),.047*sin(t)),blade(-.33,.058*cos(t),.058*sin(t)),blade(-.298,.048*cos(t),.048*sin(t))],.006,6,2)
cord3(gold,[blade(-.365),blade(-.36),blade(-.353)],[.018,.049,.054],16)
cord3(ox,[blade(-.362),blade(-.361,-.06),blade(-.396,-.12),blade(-.419,-.154)],[.01,.009,.009,.011],8,4)
sphere(gold,*blade(-.417,-.152),.016)
for i in range(9):
    k=i-4
    cord3(red if i%2 else ox,[blade(-.417,-.168),blade(-.445+.006*k,-.223,.008*cos(i)),blade(-.52+k*.01,-.305+.026*cos(i),.008*sin(i))],[.006,.011,.0008],5,4)
for t in [-.326,.239]:
    cord3(gold,[blade(t-.04),blade(t),blade(t+.03)],[.044,.056,.042],12)
cord3(steel,[blade(.251),blade(.302),blade(.331)],[.115,.153,.091],24)
for i in range(16):
    a=tau*i/16
    def wing(t,r):return blade(t,r*cos(a),r*sin(a))
    cord3(bronze if i%2 else steel,[wing(.235,.115),wing(.275,.153),wing(.305,.156),wing(.37,.085)],[.006,.010,.011,.003],7,3)
for t,r in [(.247,.12),(.324,.12)]:
    cord3(bronze,[blade(t-.012),blade(t),blade(t+.012)],[r-.012,r,r-.012],24)
for q in sides:
    outline(bronze,[blade(t,q*h) for t,h in [(.24,.01),(.253,.117),(.27,.165),(.32,.186)]],[.038,.036,.027,.008])
    for h in [.054,.117]:
        sphere(bronze,*blade(.279,q*h,.045),.026)
# Broad fuller and a sinuous cloud pattern on the blue flats.
def sections(t):
    return (.32+1.138*t,.012+.03*t+.107*t**5,.082*(1-t**12)*(.84+.13*sin(t*pi*1.25))+.0005)
for c,lo,hi,d0,d1 in [(frost,-1,-.65,0,.182),(edge,-.65,-.47,.182,.254),(enamel,-.47,.54,.254,.282),(steel,.54,.84,.282,.213),(gold,.84,1,.213,0)]:
    rows=[]
    for a in seq(24):
        t,y,r=sections(a)
        rows.append([blade(t,y+r*h,r*b) for h,b in [(lo,-d0-.001),(lo,d0+.001),(hi,d1+.001),(hi,-d1-.001)]])
    if c==brushed:
        solid(c,rows,lambda i,j,n,p,k:atlas(3,.14 if j<2 else .78,i/24),steel)
    else:solid(c,rows)
for q in sides:
    outline(edge,[blade(t,y-r*.36,r*.28*q) for t,y,r in [sections(a) for a in seq(24)]],.003,1)
    outline(gold,[blade(t,y,r*.28*q) for t,y,r in [sections(a*.29) for a in seq(6)]],[.036,.034,.02,.008,.012,.006,.0002])
    cord3(gold,[blade(.284,0,q*.105),blade(.284,0,q*.139)],.074,12)
    cord3(ink,[blade(.284,0,q*.14),blade(.284,0,q*.149)],.061,12)
    # Domed wolf crest on both sides of the guard.
    def hilt(u,v):
        a=tau*u
        return blade(.284+v*.069*sin(a),v*.073*cos(a),q*(.175-.019*v*v))
    # Cap rings run perpendicular to the local blade axis.
    solid(etched,[[hilt(u,.01+.99*v) for u in seq(32)[:-1]] for v in seq(10)],
          lambda i,j,n,p,k:emboss(1,.5+.44*i/10*sin(tau*j/n),.5-.44*i/10*cos(tau*j/n)),bronze)
    for i in range(8):
        a=i*pi/4
        sphere(gold,*blade(.284+.063*cos(a),.063*sin(a),q*.15),.011)





def material(title,metal=0):
    m=bpy.data.materials.new(title)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    src=nodes.new('ShaderNodeVertexColor')
    src.layer_name='Pigment'
    src.location=(-420,200)
    shader=nodes.get('Principled BSDF')
    m.node_tree.links.new(src.outputs[0],shader.inputs[0])
    shader.inputs['Roughness'].default_value=.71
    shader.inputs['Metallic'].default_value=metal
    return m
mats=[material('Enamel'),material('Iron',.31),material('Complexion'),material('Linework'),material('Indigo')]
painted=material('Portrait')
tex=painted.node_tree.nodes.new('ShaderNodeTexImage')
tex.image=bpy.data.images.load(os.path.abspath('../art/turnaround/01-head-orthographic.png'))
tex.image.pack()
painted.node_tree.links.new(tex.outputs[0],painted.node_tree.nodes.get('Principled BSDF').inputs[0])
mats.append(painted)
def painted_surface(name,file):
    m=material(name)
    node=m.node_tree.nodes.new('ShaderNodeTexImage')
    node.image=bpy.data.images.load(os.path.abspath(file))
    node.image.pack()
    m.node_tree.links.new(node.outputs[0],m.node_tree.nodes.get('Principled BSDF').inputs[0])
    mats.append(m)
painted_surface('Engraving','blacksteel.png')
painted_surface('Weave','surfaces.png')
def index(c):
    if c==etched:return 6
    if c in (silk,pelt,strand,brushed):return 7
    if c=='fffefd':return 5
    if c.startswith('!'):return 3
    if c.startswith('^') or c in (lock,hair,glint):return 4
    if c in (skin,tan,sun,flesh):return 2
    if c in (gold,lemon,bronze,steel,silver,edge,frost):return 1
    return 0
def xyz(v):
    return (v[0]/S,-v[2]/S,-v[1]/S)
# Keep IK anchors and the weapon grip fixed while tapering exterior shells.
def fit(name,x,y,z):
    sign=-1 if name.endswith('R') else 1
    if name in ('head','plume'):
        return (.80*x,247+(y-265)*.906,.85*z)
    if name=='body':
        scale=section([(240,.89),(302,.93),(338,.88),(390,.72),(450,.75)],y)[1]
        return (x*scale,250+(y-250)*.865,z*(scale+.02))
    if name.startswith('guard'):
        return (-x*.86,305+(y-312)*.84,z*.86)
    if name.startswith('shin'):
        f=section([(530,.77),(590,.70),(648,.68),(690,.73),(729,.76)],y)[1]
        cx=sign*section([(550,68),(610,75),(690,83)],y)[1]
        return (cx+(x-cx)*f,y,z*(.82 if y>680 else .75))
    if name.startswith('leg'):
        cx=sign*(52+(y-449)*.136)
        return (cx+(x-cx)*.86,y,z*.85)
    if name.startswith('arm') or name.startswith('wrist'):
        _,cx,cz,f=section([(282,100,0,.81),(325,110,0,.88),(391,142,10,.79),
                            (425,151,20,.75),(461,159,40,.67),(484,165,55,.82),(540,165,55,.85)],y)
        return (cx*sign+(x-cx*sign)*f,y,cz+(z-cz)*f)
    return (x,y,z)
# Mirror the two pauldrons to put the wolf on the weapon side.
parts['guardL'],parts['guardR']=parts['guardR'],parts['guardL']
for key in ('guardL','guardR'):parts[key][0].x*=-1
for name,(origin,points,indices,shades) in parts.items():
    me=bpy.data.meshes.new(name)
    points=[fit(name,*p) for p in points]
    me.from_pydata([xyz(V(p)-origin) for p in points],[],indices)
    keys=sorted(set(index(c) for c,uv in shades))
    for i in keys:me.materials.append(mats[i])
    coords=me.uv_layers.new(name='Turnaround')
    data=me.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='CORNER')
    for f,(pig,uv) in zip(me.polygons,shades):
        ix=index(pig)
        f.material_index=keys.index(ix)
        col=[k/255 for k in bytes.fromhex(pig.lstrip('!^'))]+[1]
        for l in f.loop_indices:data.data[l].color_srgb=col
        if uv:
            for l,co in zip(f.loop_indices,uv):coords.data[l].uv=co
    bm=bmesh.new();bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for f in bm.faces:f.smooth=True
    for edge0 in bm.edges:edge0.smooth=edge0.calc_face_angle(0)<radians(53)
    bm.to_mesh(me);bm.free();me.validate();me.update()
    ob=bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(ob)
    ob.location=xyz(origin-V((0,729,0)))
parents={'head':'body','plume':'head','collar':'body','mantle':'body','ribbons':'body','regalia':'wristR','grasp':'wristR'}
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
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('shuolang-q.blend'))
def export(name):
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(name+'.glb'),export_format='GLB',export_yup=True,export_apply=True)
export('shuolang-q')
