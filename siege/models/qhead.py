# Seven-view Shuolang head. Sample the same surface as the independent study.
import runpy
joint('head',0,265,0)
study=runpy.run_path(os.path.abspath('../art/turnaround/head_surface.py'))
def studyVertex(py,theta):
    x,y,z=study['point'](py,theta)
    return V((x/study['s']*.57,263-z/study['s']*.568,-y/study['d']*.455))
def portrait(i,j,n,p,k):
    # Planar registration only across the front. Sample clean skin at the jaw,
    # preventing the scarf and painted silhouette from stretching around the chin.
    x=p.x/.57
    y=645+(p.y-263)/.568
    limit=section([(228,45),(383,79),(451,127),(490,137),(534,136),
                   (567,125),(593,110),(610,86),(627,54),(640,12),(645,6)],y)[1]
    return ((351+max(-limit,min(limit,x)))/2172,1-min(636,y)/724)
solid(lambda i,j,n:'fffefd' if min(j,n-j-1)<n*.219 else skin,
      [[studyVertex(228+417*v,tau*j/144) for j in range(144)] for v in seq(142)],portrait,skin)
# Thin sculpted lash ridges follow the curvature of the reference sockets.
def contour(points,radii):
    curve=[]
    for x,y in points:
        a=math.asin(x/study['width'](y))
        p=studyVertex(y,a)
        p.z+=.31
        curve.append(p)
    tube('!241215',curve,radii,6,3)
import math
for sign in sides:
    contour([(sign*x,y) for x,y in [(37,533),(55,520),(82,510),(111,506),(129,499),(141,489)]],
            [.04,.55,.87,1.2,.72,.03])
for s in sides:
    # Rolled helix and recessed concha, tilted to follow the jaw hinge.
    earStart=len(pos)
    bulb(skin,s*101,190,8,17,29,11,22)
    bulb(tan,s*104,188,17,12,21,3,20)
    tube(flesh,[(s*99,183,21),(s*109,176,21),(s*111,184,21),(s*104,192,22),(s*106,199,21)],[1,3,2,3,1])
    tube(skin,[(s*93,177,17),(s*105,164,15),(s*116,169,14),(s*117,185,13),(s*108,206,16),(s*99,214,13)],[2,3,3,2.5,2,1])
    tube(skin,[(s*97,189,22),(s*106,184,25),(s*109,191,24),(s*104,201,23)],[2,1.6,1.8,.6])
    for i in range(earStart,len(pos)):
        x,y,z=pos[i]
        dx=x*s-101
        dz=z-8
        pos[i]=V((s*(101+.69*dx+.63*dz-.14*(y-190)),193+.96*(y-190),15+.69*dz-.67*dx))
def scalp(u,v):
    a=tau*u
    t=.03+v*(2.72-1.40*max(0,cos(a))**.39)-v**4*exp(-(sin(a)/.67)**2)*max(0,cos(a))*(.36+.08*abs(sin(3*a)))
    return (114*sin(t)*sin(a),138-130*cos(t),-9+125*sin(t)*cos(a))
solid(strand,[[scalp(u,v) for u in seq(64)[:-1]] for v in seq(24)],
      lambda i,j,n,p,k:atlas(0,((k%16)+(j!=k))/16,i/24),hair)
def lockPath(line,widths,axis=(1,0,0),flat=.42,split=0):
    tube(strand,line,widths,10,4,flat,axis)
    for h in range(split):
        d=(-1 if h%2 else 1)
        fine=[(x+d*w*.73,y+2,z+w*flat*.62+2) for (x,y,z),w in zip(line,widths)]
        x,y,z=fine[-1]
        fine[-1]=(x+d*(7+3*h),y+8+5*h,z-2)
        tube(strand,fine,[w*.19 for w in widths],6,4,.54,axis)
for s in sides:
    for j in range(8):
        a=(j+.6)*.385
        x=s*sin(a);z=cos(a)
        bound=2.6-1.33*max(0,z)**.52-.29*max(z,0)**4
        pts=[(x*120*sin(t),140-125*cos(t),-13+z*126*sin(t)) for t in [bound,bound*.78,bound*.52,.55]]
        lockPath(pts+[(x*23,16,-46)],[8,28,27,21,10],(cos(a),0,-s*sin(a)),.45)
    # Narrow roots above the forehead divide into overlapping swept layers.
    for j in range(4):
        lockPath([(s*(9+6*j),85+4*j,88),(s*59,75+15*j,101-j*4),
          (s*91,72+j*25,76-j*6),(s*(105+6*j),57+j*29,26-j*10),
          (s*(87+16*j),29+j*31,-31-10*j),(s*(48+30*j),10+j*28,-65-10*j)],
          [2,19-j,24-j*2,15-j*2,8-j,.04],(0,1,0),.57)
    for j in range(3):
        lockPath([(s*66,113+10*j,-69),(s*102,149+12*j,-76),(s*110,194+12*j,-64),
                  (s*103,237+10*j,-74),(s*(132-8*j),254+13*j,-90)],
                 [15,20,14,7,.03],(1,0,0),.69)
    lockPath([(s*63,110,78),(s*88,143,64),(s*92,178,54),(s*88,203,56),(s*79,221,71)],[10,11,5,2,.04],split=1)
    lockPath([(s*91,130,51),(s*92,159,38),(s*88,197,40),(s*86,233,45)],[8,9,5,.03])
    lockPath([(s*60,110,90),(s*79,149,84),(s*83,185,72),(s*80,208,75),(s*69,223,80)],
             [5,3,1.5,.62,.035])
lockPath([(-32,96,120),(-51,119,120),(-48,144,116),(-35,162,117),(-14,174,119)],
         [4.2,3.1,1.28,.71,.03])
lockPath([(36,95,118),(53,114,117),(56,136,115),(49,153,110),(37,163,110)],
         [3.8,3.2,1.5,.74,.04])
# Individual forelocks registered in front sheet pixels. z in sculpt units.
def bangs(points,widths,axis=(1,0,0),thickness=.44):
    line=[((x-351)*.57,263+(y-645)*.568,z) for x,y,z in points]
    lockPath(line,widths,axis,thickness)
    for side in (-1,1):
        curve=[(x+side*w*.73*axis[0],y+side*w*.73*axis[1],z+w*thickness*.7+1.1)
               for (x,y,z),w in zip(line,widths)]
        x,y,z=curve[-1]
        curve[-1]=(x+side*4,y+3*side,z-2)
        tube(strand,curve,[max(.028,.09*w) for w in widths],6,4,.4,axis)
bangs([(356,401,107),(339,311,116),(264,290,108),(151,323,89),(89,301,70),(122,252,43)],
      [1,17,24,17,5,.04],(0,1,0))
bangs([(347,376,106),(280,308,108),(201,337,94),(114,389,71),(53,372,39),(32,329,11)],
      [2,17,23,15,7,.03],(0,1,0))
bangs([(349,357,111),(269,344,115),(168,405,87),(101,485,52),(59,516,24),(46,475,3)],
      [2,17,24,11,4,.04],(0,1,0))
bangs([(348,375,106),(317,310,122),(284,377,126),(298,453,119),(326,510,110),(383,558,111)],
      [2,10,12,6,1.6,.025])
bangs([(303,322,101),(244,357,112),(201,424,90),(188,482,71),(216,548,81),(260,567,97)],
      [4,13,12,7,2,.035])
bangs([(352,404,108),(371,311,108),(443,281,98),(482,235,55),(468,194,22)],
      [1,19,22,10,.04],(1,0,0))
bangs([(365,383,108),(419,343,117),(452,394,117),(436,443,113),(391,505,108)],
      [1,9,9,4,.03])
bangs([(407,342,109),(454,364,107),(488,433,89),(489,495,69),(480,553,73),(459,571,78)],
      [3,11,8,4,2,.03])
bangs([(408,342,106),(465,346,103),(523,390,85),(585,410,46),(636,379,20)],
      [2,12,15,8,.04],(0,1,0))
for side in sides:
    for j in range(5):
        a=j/4
        lockPath([(side*(9+13*a),112,106),(side*(34+43*a),80+24*a,102-18*a),
                  (side*(44+57*a),43+34*a,80-27*a),(side*(33+55*a),19+23*a,41-42*a),
                  (side*27,3,-25)],[1,18,22,18,7],(1,0,0),.54)
    for j in range(3):
        lockPath([(side*75,129,68),(side*(93+5*j),166,55),(side*(91+j*3),211,39-j*12),
                  (side*(86+j*5),245,34-18*j),(side*(95-j*17),268-8*j,38-20*j)],
                 [6,6-j,4,2,.05])
    for j in range(3):
        lockPath([(side*56,96,90),(side*103,118+j*10,68),(side*(127+9*j),159+j*7,42),
                  (side*(143+11*j),191+14*j,12),(side*(134+j*13),220+10*j,-18)],
                 [2,4,2.4,1,.03],(0,1,0))
# Soft temple sweeps tie the roots into the nape.
for side in sides:
    for j in range(4):
        lockPath([(side*62,91+j*7,73),(side*94,106+j*11,58),(side*112,112+j*13,12),
                  (side*109,99+j*21,-39),(side*85,93+j*27,-87),(side*51,147+j*21,-121)],
                 [2,10-j,13-j*1.2,10-j,6,.04],(0,1,0),.54)
    for j in range(2):
        lockPath([(side*62,120,83),(side*(89+6*j),153,62),(side*94,195,35),
                  (side*(90+10*j),222,36),(side*(102+7*j),243,29),(side*(98+11*j),254,22)],
                  [2,5,3,1.7,.65,.02])
# A neck inset stays below the jaw through the full portrait rotation.
shape(skin,[(231,0,1,29,25),(260,0,0,34,33),(297,0,0,37,32)],.91,26)
# Three engraved gilded leaves on a red silk circlet.
tube(strand,[(0,44,-22),(0,7,-37),(0,-27,-52)],[46,36,25],26,3)
for j in range(6):
    ring(12-4*j,47-j,46-j,5,[bronze,ox,red,ox,red,bronze][j],0,-22)
def coronet(x,y,z,w,height,lean):
    def leaf(u,v):
        a=u*2-1
        return (x+a*w*(1-.16*v)+lean*v,y-height*v*(1-.55*abs(a)),z+6*(1-a*a)-5*v)
    relief(2,leaf,14,10,4,(.24,.22,.48,.58))
    tube(gold,[leaf(t,1) for t in seq(14)],1.5,7,2)
    tube(lemon,[leaf(.5,t) for t in seq(6)],[.3,.85,1,.8,.5,.35,.1],6,2)
    for side in sides:
        tube(gold,[(x+side*w*r,y-height*f,z+6-4*f) for r,f in
            [(0,.14),(.48,.32),(.64,.50),(.34,.52),(.26,.36),(.41,.40)]],[1,1.2,1,1,.7,.15])
for side in sides:coronet(side*25,-5,21,12,26,side*8)
coronet(0,-4,26,19,48,0)
gem(0,-13,32,7,8,ox)
for side in sides:
    def wing(u,v):
        a=.57+1.50*u
        rad=42+3*sin(pi*u)+5*v
        return (side*rad*sin(a),-3-v*(18+8*sin(3*pi*u)-9*u),-22+rad*cos(a))
    relief(2,wing,26,9,3,(.2,.33,.6,.34))
    tube(gold,[wing(t,1) for t in seq(30)],1.2,6,1)
    for j in range(5):
        bulb(lemon,*wing(.11+.18*j,.44),1.9,1.9,1.9,8)
    tube(ox,[(side*44,3,-23),(side*35,8,13),(side*19,5,24),(0,1,29)],3.2)
    tube(red,[(side*44,1,-23),(side*35,5,13),(side*19,2,24),(0,-2,29)],1.7)
for j in range(-4,5):
    a=.33*j
    bulb(gold,47*sin(a),3,46*cos(a)-21,2,2,2,8)
# The tail arches over the knot before falling to the nape.
joint('plume',0,7,-35)
# Braided lobes, curled tips and a separate fringe of short flyaways.
for j in range(12):
    a=tau*j/12
    x=sin(a);w=cos(a)
    tip=212+36*w+15*sin(3*a)
    lockPath([(16*x,-4,-37),(48*x,-35+19*w,-71),
              (85*sin(a+.23),-31+31*w,-109),(105*sin(a+.45),5+32*w,-154-24*w),
              (90*sin(a+.95),90+21*w,-173-42*cos(a+.95)),
              (72*sin(a+1.4),158+17*w,-178-37*cos(a+1.4)),
              (59*sin(a+1.95),tip,-160-28*cos(a+1.95)),
              (72*sin(a+2.3),tip+13*cos(2*a),-125-32*cos(a+2.3))],
              [10,21,23,23,20,13,6,.05],(1,0,0),.76)
for side in sides:
    for j in range(4):
        v=side*(1 if j%2==0 else .83)
        lockPath([(v*9,-6,-43),(v*(38+j*9),-53+j*4,-89),(v*(89+j*8),-51+j*11,-142),
                  (v*(112+11*j),3+16*j,-161),(v*(109+12*j),53+23*j,-166),
                  (v*(90+13*j),62+24*j,-147),(v*(90+15*j),47+25*j,-129)],
                  [5,12-j,9-j*2,5-j,2,1,.02])
    for j in range(3):
        k=side*(1-j*.26)
        lockPath([(k*7,-12,-73),(k*52,-43+9*j,-138),(k*102,35+j*10,-189-j*18),
                  (k*96,99+j*8,-207-j*14),(k*(61-5*j),153+12*j,-224-j*9),
                  (k*(7+4*j),206+14*j,-210-j*5),(-k*(26+16*j),190+31*j,-182)],
                 [4,11,15,14,11,4,.03],(1,0,0),.64)
    for j in range(4):
        lockPath([(side*16,-2,-43),(side*(50+10*j),-45+5*j,-75),(side*(105+8*j),-34+10*j,-106),
                  (side*(124+9*j),21+19*j,-118),(side*(105+14*j),44+29*j,-107),
                  (side*(83+15*j),30+32*j,-95)],[3,6-j,5-j,2.2,1,.04])
    lockPath([(side*54,185,-58),(side*97,224,-70),(side*94,259,-56),(side*81,278,-39),(side*84,298,-28)],
             [13,13,8,3,.02])
for j in range(2):
    def tie(u,v):
        w=(2*u-1)*(6+5*sin(pi*v))
        return (24+162*v+15*sin(v*5)+w*sin(v*5),2+v*(104+j*43)+w*cos(v*5)+14*sin(8*v+1.2*j),-14-91*v+23*sin(5*v)+w*.9)
    cloth(silk,tie,7,32,.85,lambda u,v:atlas(1,u*.5,v))
for key in ('head','plume'):
    for i,point in enumerate(parts[key][1]):
        x,y,z=point
        parts[key][1][i]=V((1.105*x,y,1.065*z if z>=0 else 1.14*z))
