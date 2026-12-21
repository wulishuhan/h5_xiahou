"""Ember Gate / original articulated general. Run Blender -b -P build.py.
Design points in Y up, facing +Z. Authoring scale: 1 unit = 1 metre.
"""
import bpy, bmesh, os, sys
from math import pi, tau, sin, cos, sqrt, atan2, exp, radians
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from functools import lru_cache
os.chdir(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)

# sRGB pigments. Each part shares a small set of physical surface finishes.
ink='101423'; shadow='090d18'; night='1c2236'; blue='2b415b'; steel='496480'
edge='98b2c4'; silver='d7e6eb'; enamel='203450'; bronze='96542e'; gold='e6a44b'; bright='ffdc89'
red='b5112d'; ruby='ed2433'; blood='73102b'; silk='db152c'; orange='ff6640'; cord='781e25'
hide='46282b'; skin='cc794f'; skin2='f0ac71'; hair='1c131a'; ivory='ffddad'; spark='ffae39'; frost='c0efff'
metal={blue,steel,edge,silver,enamel,bronze,gold,bright}
cloth={blood,silk,ruby,red,cord,orange}
def style(c):
    if c in metal: return 0
    if c in cloth: return 1
    if c==spark: return 3
    if c==frost: return 4
    return 2
materials=[]
for name,m,r in [('Burnished bronze and steel',.69,.34),('Vermilion silk',.01,.59),('Matte leather and skin',.06,.68),('Sunstone',.26,.24),('Moon silver',.58,.25)]:
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    bsdf=mat.node_tree.nodes.get('Principled BSDF')
    vc=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    vc.layer_name='Ink'
    vc.location=(-480,310)
    mat.node_tree.links.new(vc.outputs[0],bsdf.inputs[0])
    bsdf.inputs['Metallic'].default_value=m
    bsdf.inputs['Roughness'].default_value=r
    if name=='Sunstone':
        bsdf.inputs['Emission Color'].default_value=(1,.22,.012,1)
        bsdf.inputs['Emission Strength'].default_value=1.45
    if name=='Moon silver':
        bsdf.inputs['Emission Color'].default_value=(.29,.58,.82,1)
        bsdf.inputs['Emission Strength'].default_value=.62
    materials.append(mat)

pieces={}
def part(name,origin=(0,0,0)):
    global verts,faces,shades
    verts,faces,shades=[],[],[]
    pieces[name]=(V(origin),verts,faces,shades)

def face(ids,c):
    faces.append(ids)
    shades.append(c)

def loft(c,rings,cap=True):
    n=len(rings[0])
    base=len(verts)
    for i,row in enumerate(rings):
        verts.extend(row)
        a=base+n*i
        if i==0:
            if cap: face(list(range(a+n-1,a-1,-1)),c)
        else:
            for j in range(n):
                k=(j+1)%n
                face([a+j-n,a+k-n,a+k,a+j],c)
    if cap: face(list(range(a,a+n)),c)

def power(x,e):
    return abs(x)**e*(1 if x>=0 else -1)
def lathe(c,rows,n=24,e=1):
    # y, x radius, z radius, x, z. Superellipse profiles for padding and armour.
    rings=[]
    for y,w,d,*pos in rows:
        x,z=(pos+[0,0])[:2]
        rings.append([(x+w*power(sin(tau*i/n),e),y,z+d*power(cos(tau*i/n),e)) for i in range(n)])
    loft(c,rings)
def orb(c,x,y,z,w,h=None,d=None,n=12,steps=7):
    h=h or w;d=d or w
    lathe(c,[(y+h*sin(a),w*cos(a),d*cos(a),x,z) for a in [(i/steps-.5)*3.08 for i in range(steps+1)]],n)
def curve(pts,sub=3):
    vs=list(map(V,pts))
    out=[]
    for j,(a,b) in enumerate(zip(vs,vs[1:])):
        m=(b-vs[max(j-1,0)])*.5
        k=(vs[min(j+2,len(vs)-1)]-a)*.5
        for i in range(sub):
            t=i/sub
            out.append(a+(b-a)*(3-2*t)*t*t+m*t*(1-t)**2-k*(1-t)*t*t)
    return out+[vs[-1]]
def tube(c,pts,r,n=7,sub=1,flat=1,axis=None):
    if isinstance(r,(int,float)): r=[r]*len(pts)
    path=curve([(*p,w) for p,w in zip(pts,r)],sub)
    rings=[]; u=V(axis) if axis else None
    for j,v in enumerate(path):
        p=V(v[:3])
        t=V((path[min(j+1,len(path)-1)]-path[max(j-1,0)])[:3]).normalized()
        if u is None or abs(u.dot(t))>.97: u=t.orthogonal()
        u=(u-t*t.dot(u)).normalized()
        b=t.cross(u)*flat
        rings.append([p+max(.0002,v.w)*(u*cos(i*tau/n)+b*sin(i*tau/n)) for i in range(n)])
    loft(c,rings)

def panel(c,pts,d=.012,rise=.005,bevel=.09):
    # Bevelled relief set on the curved surface given by the front perimeter.
    pts=list(map(V,pts))
    o=sum(pts,V())/len(pts)
    rings=[[v-V((0,0,d)) for v in pts],pts,[v.lerp(o,bevel)+V((0,0,rise)) for v in pts]]
    loft(c,rings)
def jewel(x,y,z,w,h,tc=ruby,trim=gold):
    def diamond(r):return [(x,y+h*r,z),(x+w*r,y,z),(x,y-h*r,z),(x-w*r,y,z)]
    panel(trim,diamond(1),.014,.007,.17)
    panel(tc,[(a,b,c+.009) for a,b,c in diamond(.7)],.008,.015,.78)
def stud(x,y,z,w=.008,c=gold):
    orb(c,x,y,z,w,w,w*.73,8,4)
def band(c,y,w,d,h,x=0,z=0,n=24,e=1):
    lathe(c,[(y+h*t,w*k,d*k,x,z) for t,k in [(-.5,.94),(-.32,1),(.32,1),(.5,.94)]],n,e)
def path2(c,pts,r,sub=3):
    tube(c,pts,r,6,sub)
def mirror(s,pts):
    return [(s*x,y,z) for x,y,z in pts]
def drape(c,fn,n,m,t=.006):
    # Two layers with turned edges, so that the reverse also catches the rim light.
    grid=[[V(fn(i/n,j/m)) for i in range(n+1)] for j in range(m+1)]
    rings=[]
    for j,row in enumerate(grid):
        back=[]
        for i,p in enumerate(row):
            u=row[min(i+1,n)]-row[max(i-1,0)]
            v=grid[min(j+1,m)][i]-grid[max(j-1,0)][i]
            back.append(p+t*u.cross(v).normalized())
        rings.append(row+back[::-1])
    loft(c,rings)
def stripe(c,fn,uv,w=.004,N=1):
    # Interpolate the design in fabric space first; an interpolated 3D chord
    # would otherwise cut through deep folds in the cape.
    if N>1:
        N=max(8,N)
        path=curve([(u,v,0) for u,v in uv],N)
        if isinstance(w,list): w=[p.x for p in curve([(x,0,0) for x in w],N)]
        tube(c,[fn(p.x,p.y) for p in path],w,6)
    else:
        tube(c,[fn(a,b) for a,b in uv],w,6)
def seq(n):return [i/n for i in range(n+1)]
sides=(-1,1)


# The head is a separate swivel. The eye sockets follow the curvature of the face.
part('head',(0,1.63,0))
lathe(skin2,[(1.61,.052,.065,0,.039),(1.65,.10,.102,0,.026),
    (1.746,.143,.144,0,.015),(1.80,.149,.147,0,.012),(1.855,.151,.153,0,.008),
    (1.94,.122,.123),(1.986,.063,.069)],36,.85)
orb(hair,0,1.804,-.029,.158,.177,.123,24,13)
def cheek(x):
    return .012+.148*(1-(abs(x)/.149)**2.35)**.425
for s in sides:
    def feature(c,xy,bias):
        panel(c,[(s*x,y,cheek(x)+bias) for x,y in xy],.006,.002,.06)
    feature(skin,[(.009,1.822),(.101,1.852),(.126,1.834),(.106,1.786),(.046,1.779),(.019,1.792)],.002)
    feature(hair,[(.017,1.811),(.055,1.823),(.117,1.834),(.102,1.803),(.058,1.792),(.028,1.798)],.006)
    feature(ivory,[(.025,1.807),(.051,1.814),(.103,1.825),(.087,1.805),(.055,1.798)],.009)
    x=.054
    for c,w,o in [(ink,.012,.012),(gold,.008,.015),(shadow,.005,.018)]:
        orb(c,s*x,1.808,cheek(x)+o,w,w*.92,.004,12,5)
    stud(s*.051,1.813,cheek(x)+.021,.0022,silver)
    feature(hair,[(.009,1.828),(.064,1.858),(.128,1.862),(.094,1.849),(.055,1.839),(.022,1.819)],.013)
    path2(hair,mirror(s,[(.119,1.876,.085),(.124,1.841,.101),(.118,1.792,.111),(.098,1.754,.119)]),[.025,.017,.011,.0004])
    # Split cheek guards and raised jaw filigree.
    P=lambda a:mirror(s,a)
    panel(enamel,P([(.129,1.859,.101),(.183,1.86,.038),(.197,1.698,.031),(.149,1.612,.087),(.113,1.668,.121),(.101,1.758,.139)]),.089,.012)
    path2(gold,P([(.129,1.86,.113),(.112,1.764,.135),(.117,1.683,.137),(.151,1.622,.096)]),[.004,.007,.004,.0015])
    jewel(.151*s,1.74,.109,.023,.053,blue)
    # Fine lines painted under the outer corners.
    path2(hide,[(s*x,y,cheek(x)+.006) for x,y in [(.064,1.787),(.092,1.793),(.109,1.803)]],[.0003,.0019,.0002])

# Fitted indigo face veil with a gold-lined, fluted faceplate.
lathe(night,[(1.612,.079,.08,0,.049),(1.651,.113,.112,0,.047),(1.72,.14,.123,0,.042),(1.76,.142,.11,0,.038)],24,.78)
for s in sides:
    P=lambda a:mirror(s,a)
    panel(enamel,P([(0,1.799,.179),(.052,1.768,.173),(.126,1.774,.136),(.103,1.682,.153),(.047,1.634,.158),(0,1.619,.174)]),.048,.012,.22)
    tube(gold,P([(0,1.799,.185),(.05,1.771,.183),(.108,1.771,.155),(.134,1.79,.129)]),[.005,.006,.004,.001],7,3)
    for k in range(3):
        x=.029+.021*k
        panel(ink,P([(x,1.737+k*.003,.193-k*.007),(x+.014,1.75+k*.002,.188-k*.007),
                (x+.003,1.681+k*.01,.181-k*.004),(x-.007,1.669+k*.01,.182-k*.004)]),.011,.001)
    tube(bright,P([(.118,1.754,.152),(.089,1.709,.177),(.083,1.669,.178)]),[.002,.008,.0006],6,4)
panel(steel,[(0,1.801,.188),(.019,1.75,.191),(0,1.642,.191),(-.019,1.75,.191)],.021,.015,.84)
# Lobed helm, rear lames, gilt seams and central firebird crest.
lathe(enamel,[(1.852,.189,.189),(1.9,.191,.187),(1.951,.173,.176),(1.992,.13,.148),(2.032,.072,.084),(2.044,.014,.016)],36)
for j in range(4):
    y=1.618+j*.066
    def guard(u,v):
        a=1.04+u*(tau-2.08)
        r=.24-.015*j-.016*(1-v)
        return (r*sin(a),y+.091*(1-v)+.021*cos(a),r*cos(a)-.006)
    drape(blue if j%2 else enamel,guard,26,2,.014)
    stripe(gold if not j else steel,guard,[(u,1) for u in seq(26)],.006)
    for u in (.042,.958,.35,.65):
        orb(gold,*guard(u,.66),.007,n=7,steps=4)
for j in range(10):
    a=tau*j/10
    path2(gold if j%2==0 else steel,[(r*sin(a),y,d*cos(a)) for r,y,d in [(.192,1.878,.19),(.178,1.951,.176),(.131,1.995,.149),(.07,2.035,.084),(.019,2.047,.022)]],.004)
band(bronze,1.878,.196,.198,.045)
band(gold,1.86,.198,.202,.014)
band(bright,1.898,.193,.195,.008)
for j in range(18):
    a=tau*j/18
    orb(bright,.196*sin(a),1.88,.199*cos(a),.006,n=8,steps=4)
for s in sides:
    P=lambda a:mirror(s,a)
    panel(blue,P([(0,1.836,.223),(.169,1.86,.139),(.198,1.916,.073),(.098,1.91,.191),(0,1.892,.231)]),.067,.008)
    tube(gold,P([(0,1.835,.231),(.061,1.849,.217),(.145,1.868,.16),(.2,1.907,.078)]),[.008,.009,.007,.0015],7,3)
    # Three tapered feather blades, rising above each temple.
    for j in range(3):
        x=.057+j*.014; y=1.877+j*.029; z=.222-j*.008
        points=[(x,y,z),(.15,y+.02,.174),(.225-j*.019,y+.061,.119),(.287-.036*j,y+.12+.022*j,.028)]
        tube(gold if j!=1 else bronze,P(points),[.016,.028-j*.003,.019,.0005],8,4,.41,(0,1,0))
        path2(bright,P([(a,b+.009*(k<3),c+.013*(k<3)) for k,(a,b,c) in enumerate(points)]),[.005,.006,.004,.0003])
    panel(gold,P([(0,1.84,.235),(.013,1.94,.227),(.082,2.033,.17),(.056,1.941,.213),(.11,1.96,.181),(.073,1.895,.23)]),.026,.015)
    path2(bronze,P([(.028,1.891,.248),(.041,1.924,.236),(.079,2.026,.174)]),[.002,.005,.0003])
    stud(s*.147,1.897,.194,.012,bright)
jewel(0,1.92,.248,.041,.083,ruby,bright)
jewel(0,1.92,.269,.012,.041,spark,red)
for y,w,h,c in [(2.034,.077,.032,bronze),(2.055,.061,.023,gold),(2.076,.048,.032,enamel),(2.098,.052,.016,bright)]:
    band(c,y,w,w,h)
part('plume',(0,2.08,0))
for j in range(15):
    a=tau*j/15
    x=cos(a);z=sin(a)
    tube([red,red,blood,silk,ruby][j%5],[(.027*x,2.08,.027*z),(.034*x,2.186+.03*z,-.04),
        (.082+.067*x,2.237+.057*z,-.196),(.245+.071*x,2.201+.059*z,-.356),
        (.368+.064*x,2.08+.078*z,-.498),(.43+.054*x,1.98+.074*z,-.62),
        (.541+.063*x,1.947+.11*z,-.684-.068*x)],[.013,.026,.048,.045,.031,.016,.0004],7,4,.72)


# Cuirass. Curved lames overlap like feathers over the padded gambeson.
part('body',(0,1.025,0))
lathe(ink,[(.907,.237,.151),(1.064,.214,.143),(1.23,.211,.14),(1.33,.264,.158),
    (1.469,.31,.169),(1.538,.26,.144),(1.6,.133,.121),(1.704,.115,.106)],28,.85)
for j in range(4):
    y=1.08+.064*j
    w=.224+j*.014
    def rib(u,v):
        a=(u-.5)*tau
        return ((w+.011*v)*sin(a), y+.094*(1-v)+.044*abs(sin(a)),(.168+.009*j+.015*v)*cos(a))
    drape(enamel if j%2 else blue,rib,32,2,.009)
    stripe(steel,rib,[(u,1) for u in seq(34)],.006)
    for s in sides:
        for k in range(3):
            u=.5+s*(.045+.043*k)
            stud(*rib(u,.70),.0065,bronze if k==1 else gold)
for s in sides:
    P=lambda a:mirror(s,a)
    for j in range(3):
        y=1.227+j*.056; z=.21+j*.012
        def breast(u,v):
            return (s*(.009+.283*u),y+.11*(1-v)+.12*u**1.27,
                z+.027*sin(u*pi)-.105*u**3+.012*sin(v*pi))
        drape([steel,blue,enamel][j],breast,13,4,.016*s)
        stripe(gold if j==2 else edge,breast,[(u,1) for u in seq(13)],.007 if j==2 else .004)
        if j==2:
            stripe(bronze,breast,[(u,.862) for u in seq(13)],.003)
        for u in (.38,.73):
            stud(*breast(u,.72),.006,gold)
    # Collar straps with small alternating stitches.
    path2(hide,P([(.261,1.529,.106),(.239,1.481,.159),(.205,1.409,.226),(.147,1.351,.235)]),[.032,.031,.026,.021])
    for i in range(2):
        stud(s*(.221+.014*i),1.446+.026*i,.21-.023*i,.009)
    # Flame scrolls framing the medallion.
    path2(gold,P([(.026,1.379,.268),(.093,1.432,.27),(.18,1.456,.26),(.245,1.503,.201)]),[.007,.012,.009,.0003])
    path2(gold,P([(.08,1.39,.27),(.132,1.409,.271),(.17,1.405,.261),(.152,1.422,.264),(.131,1.416,.269)]),[.001,.006,.008,.005,.0004])
    path2(bright,P([(.088,1.431,.268),(.14,1.476,.271),(.177,1.479,.249)]),[.009,.006,.0003])
    # Leather side fittings.
    for k in range(3):
        a=.84+k*.24
        tube(hide,[(.222*s*sin(a),1.08,.163*cos(a)),(.272*s*sin(a),1.238,.192*cos(a)),(.273*s*sin(a),1.334,.186*cos(a))],.014)
        for j in range(2):
            orb(gold,s*.264*sin(a),1.207+.068*j,.202*cos(a),.008,n=8,steps=4)
def medallion(x,y,z,r):
    for k,(w,h,c) in enumerate([(1,.23,bronze),(.94,.13,gold),(.79,.13,ink),(.59,.11,bright)]):
        tube(c,[(x,y,z+r*(.095*k-.22)),(x,y,z+r*(.095*k-.22+h))],r*w,24)
    for i in range(8):
        a=i*tau/8
        stud(x+r*.72*cos(a),y+r*.72*sin(a),z+r*.12,r*.055,bright)
    jewel(x,y,z+r*.23,r*.419,r*.63,red,enamel)
    stud(x,y,z+r*.52,r*.148,spark)
medallion(0,1.369,.268,.081)
jewel(0,1.254,.235,.028,.048,blue)
# Sash over the waist, gilded segmented belt and hanging rings.
band(blood,1.056,.256,.19,.149,e=.87)
band(hide,1.061,.262,.195,.107,e=.89)
for i in range(18):
    a=i*tau/18
    def buckle(u,v):
        t=a+(u-.5)*.313
        r=.96+.04*sin(v*pi)
        return (.272*sin(t)*r,1.106-.091*v,.207*cos(t)*r)
    drape(bronze if i%2 else blue,buckle,3,3,.01)
    orb(gold,.272*sin(a),1.061,.208*cos(a),.012,n=8,steps=4)
for y in [1.014,1.108]:
    band(gold,y,.266,.198,.012)
medallion(0,1.058,.222,.092)
for s in sides:
    jewel(.151*s,1.06,.19,.029,.048,enamel)
    path2(gold,[(.185*s+.04*cos(tau*u),.993+.055*sin(tau*u),.166) for u in seq(16)],.007,1)
    path2(cord,mirror(s,[(.189,1.023,.164),(.244,.969,.128),(.28,.923,.107),(.292,.929,.009)]),.013)
    for j in range(2):
        path2(bronze,mirror(s,[(.074,1.05,.213),(.143,.992-.04*j,.203),(.2,1.012,.173)]),.004)

# Lamellar waist panels and silk tabard.
part('skirt',(0,.99,0))
lathe(night,[(.673,.364,.235,0,-.025),(.746,.362,.237,0,-.02),(.963,.254,.168),(1.038,.236,.165)],26)
for i in range(10):
    a=pi/10+i*tau/10
    for j in range(4):
        def scale(u,v):
            t=(u-.5)*.592+a
            k=(j+v*1.22)/4
            f=.009*(j+v*1.22)
            return ((.258+.155*k+f-.006*j)*sin(t),1.012-.322*k-.033*sin(pi*u),
                (.195+.081*k+.013*cos(2*t)+f-.006*j)*cos(t))
        drape(enamel if j%2 else blue,scale,6,2,.012)
        stripe(gold if j==3 else steel,scale,[(u,1) for u in seq(6)],.0046)
        for u in (.14,.86):
            orb(bronze if j%2 else gold,*scale(u,.71),.0065,n=6,steps=3)
    for u in [.205,.795]:
        path2(cord,[scale(u,v) for v in [0,.4,.8]],.005,1)
def pennant(u,v):
    w=2*u-1
    return (w*(.11+.014*sin(1.3*pi*v))+.047*v*v,
            1.016-.516*v+.089*v**5*abs(w),.221+.138*v+.02*sin(pi*v)+.015*sin(3*pi*u+v*4)-.025*w*w)
drape(red,pennant,16,16,.011)
for u in [.045,.955,.1,.9]:
    stripe(gold if u in [.045,.955] else bronze,pennant,[(u,v) for v in seq(16)],.004)
for v in [.82,.955]:
    stripe(gold,pennant,[(u,v) for u in seq(16)],.005)
for s in sides:
    def ribbon(seq):return [(.5+s*u,v) for u,v in seq]
    for uv in [[(0,.166),(.21,.36),(0,.63)],[(0,.71),(.285,.491),(.308,.37)],
               [(.02,.48),(.095,.375),(0,.277)],[(.01,.79),(.36,.686)]]:
        stripe(gold,pennant,ribbon(uv),.005,4)
jewel(.008,.82,.31,.027,.055,red,bright)


# Cape gathered under the collar. The hem is wind swept; its gold border
# follows the fold surface instead of bridging the concave sections.
part('mantle',(0,1.54,-.139))
def mantle(u,v):
    f=2*u-1
    fold=sin(10*pi*u-3*v+.52*sin(pi*v))+.29*cos(17*pi*u-3*v)
    return (f*(.256+.44*v)+.45*v**1.64+.044*sin(6*v),
        1.573-.092*f*f-1.209*v+v**3*(.201*f+.272*f*f+.042*cos(8*pi*u))+.021*v*fold,
        -.179-.589*v-.073*sin(pi*v)+(.029+.116*v)*f*f+(.013+.077*v)*fold)
drape(blood,mantle,44,28,-.012)
for u in [.024,.976,.044,.956]:
    stripe(gold if u in (.024,.976) else bronze,mantle,[(u,v) for v in seq(28)],.006)
for v,w in [(.90,.003),(.927,.009),(.975,.004)]:
    stripe(gold,mantle,[(u,v) for u in seq(44)],w)
def embroidery(u,v):
    x,y,z=mantle(u,v)
    return x,y,z-.009
for s in sides:
    for k in range(3):
        uv=[(.5+s*u,v+.072*k) for u,v in [(0,.492),(.084,.413),(.18,.358),(.274,.279),(.31,.197)]]
        stripe(bronze if k==1 else gold,embroidery,uv,[.004,.013,.015,.012,.0004],5)
    for uv in [[(0,.183),(.084,.28),(0,.42)],[(0,.235),(.039,.288),(0,.345)],
               [(.026,.588),(.092,.627),(.032,.749),(.009,.787)]]:
        stripe(gold,embroidery,[(.5+s*u,v) for u,v in uv],.006,5)
for j in range(12):
    stripe(bronze,mantle,[((j+u)/12,.905-.04*sin(pi*u)) for u in seq(8)],.004)
part('collar',(0,1.55,0))
lathe(red,[(1.493,.176,.164),(1.531,.216,.177),(1.593,.196,.161),(1.651,.161,.146)],30)
for i in range(4):
    def fold(u,v):
        a=u*tau
        bulge=.009*sin(v*pi)+.005*sin(a*3+i)
        w=.235-.012*i-.013*v+bulge
        return (w*sin(a),1.478+.036*i+.063*v+.059*sin(a)**2+.047*sin(a+i*1.23),(.23-.008*i-.017*v+bulge)*cos(a))
    drape([blood,red,silk,red][i],fold,52,6,-.01)
    if i==0: stripe(gold,fold,[(u,0) for u in seq(36)],.005)
# Two loose scarf ends.
part('ribbons',(.129,1.57,-.13))
for j in range(2):
    def streamer(u,v):
        return (.127+1.016*v-.13*j*v+.039*cos(u*pi+5*v)*v-.074*v**8*sin(pi*u),
            1.561+.103*sin(7*v+.27*j)+(.136-.171*j)*v+(.5-u)*(.119+.044*sin(6*v))-.036*v**4*sin(pi*u),
            -.133-.633*v+.093*sin(v*6+u)-.111*j*v+.02*sin(3*pi*u+4*v))
    drape(silk if not j else red,streamer,12,32,.007)
    stripe(gold,streamer,[(.084,v) for v in seq(32)],.0045)
    stripe(bronze,streamer,[(u,.93) for u in seq(12)],.004)


# Staggered stance. Greaves and shoes rotate below each knee.
for s,l in zip(sides,'RL'):
    x=.235*s
    z=.062*s
    foot=.295*s
    part('leg'+l,(.147*s,.95,0))
    lathe(night,[(.463,.087,.086,x,z),(.568,.129,.124,x,z*.9),(.746,.142,.145,.184*s,z*.5),(.95,.129,.124,.14*s,0)],18)
    for i in range(3):
        y=.541+.044*i
        band(hide if i==0 else ink,y,.132,.128,.037,x-i*s*.006,z*.85,16)
    part('shin'+l,(x,.511,z))
    lathe(ink,[(.086,.092,.106,foot,z),(.193,.081,.092,foot,z),(.309,.098,.108,.28*s,z-.025),
        (.407,.112,.115,.255*s,z-.021),(.517,.093,.092,x,z)],20)
    # Boots, layered soles and curved steel toe.
    lathe(hide,[(.005,.114,.198,foot,z+.087),(.017,.121,.203,foot,z+.087),(.046,.122,.2,foot,z+.087)],24,.65)
    lathe(ink,[(.04,.121,.202,foot,z+.087),(.083,.119,.198,foot,z+.085),(.127,.109,.15,foot,z+.046),(.184,.091,.102,foot,z)],24,.69)
    for j in range(3):
        def toe(u,v):
            a=(u-.5)*pi
            return (foot+.115*sin(a),.067+(.062+.022*j+.018*v)*cos(a),
                z+.28-.053*j-.063*v-.039*abs(sin(a))+.017*sin(pi*v))
        drape(blue if j!=1 else enamel,toe,12,3,.011)
        stripe(gold if j==0 else steel,toe,[(u,0) for u in seq(12)],.004)
    band(bronze,.044,.122,.202,.011,foot,z+.087,24,.65)
    for j in range(3):
        y=.156+j*.119
        band(gold if j!=1 else hide,y,.103+.008*j,.113+.006*j,.026 if j==0 else .039,foot-.018*s*j,z-.008*j,18)
    def greave(u,v):
        a=(u-.5)*pi
        return (foot-.048*s*v+(.078+.034*v)*sin(a),.153+.291*v+.046*(1-v)*abs(sin(a)),
            z+.134*cos(a)+.032*(1-abs(sin(a)))-.031*v)
    drape(blue,greave,16,6,-.019)
    for u in [.038,.962,.5]:
        stripe(gold,greave,[(u,v) for v in seq(8)],.006)
    for q in sides:
        for i in range(3):
            stripe(steel,greave,[(.5+q*.37*t,.14+i*.215+.174*t) for t in seq(7)],.005)
    jewel(foot-s*.012,.262,z+.16,.025,.054,enamel,bronze)
    orb(enamel,x,.484,z+.08,.123,.113,.082,16,8)
    for q in sides:
        path2(gold,[(x,.355,z+.154),(x+q*.083,.441,z+.147),(x+q*.119,.527,z+.08),
            (x+q*.069,.549,z+.124),(x,.569,z+.142)],.007)
        stud(x+.086*q,.481,z+.143,.01)
    jewel(x,.476,z+.159,.058,.09,enamel)
    jewel(x,.482,z+.181,.023,.045,red,bronze)


# Pauldrons float on their own pivots. A stylised taotie face sits on
# the front of each shoulder; the horns sweep out along the top ridge.
for s,l in zip(sides,'RL'):
    x=s*.366
    part('guard'+l,(x,1.477,0))
    for j in range(4):
        w=.174+.006*j
        def lame(u,v):
            a=(u-.5)*tau
            r=w-.047*(1-v)
            return (s*(.43-.014*j)+r*sin(a)+.04*s*v,
                1.214+.085*j+.127*(1-v)+.04*s*sin(a)-.028*cos(a*2),
                r*1.15*cos(a))
        drape([enamel,blue,enamel,blue][j],lame,28,4,.013)
        stripe(gold if j in (0,3) else edge,lame,[(u,1) for u in seq(28)],.008)
        stripe(bronze,lame,[(u,.83) for u in seq(28)],.004)
        for i in range(-3,4):
            a=i*pi/6
            orb(gold,*lame(.5+i/12,.6),.008,n=7,steps=4)
    orb(enamel,x,1.524,0,.165,.104,.188,20,8)
    for j in range(2):
        tube(gold if j==0 else steel,mirror(s,[(.303,1.557-j*.02,.049),(.427,1.583-j*.029,.067-j*.144),
            (.576,1.66-j*.078,.027-j*.11),(.667,1.738-j*.079,-.031-j*.124)]),[.036,.06,.042,.0003],9,4,.58)
    path2(bright,mirror(s,[(.321,1.582,.069),(.441,1.61,.084),(.559,1.679,.064),(.664,1.734,-.023)]),[.006,.012,.008,.0004])
    X=.424*s
    orb(enamel,X,1.467,.196,.132,.116,.056,16,9)
    for q in sides:
        def beast(coords):
            return [(X+q*u,1.46+v,.25+h) for u,v,h in coords]
        panel(bronze,beast([(.005,.025,.014),(.053,.087,.009),(.101,.05,-.017),(.121,-.008,-.045),
            (.071,-.089,-.015),(.027,-.046,.021)]),.033,.012)
        panel(ink,beast([(.009,.018,.03),(.077,.052,.012),(.082,.018,.012),(.03,-.003,.032)]),.032)
        path2(spark,beast([(.017,.017,.041),(.043,.017,.034),(.069,.034,.025)]),[.002,.008,.0004])
        path2(gold,beast([(.003,.02,.047),(.044,.054,.038),(.104,.076,.008),(.15,.124,-.036)]),[.009,.021,.013,.0002])
        path2(bright,beast([(.006,.032,.05),(.047,.065,.042),(.121,.09,-.006)]),[.004,.007,.0004])
        path2(gold,beast([(.049,-.024,.032),(.094,.007,.008),(.093,-.041,.008),(.06,-.057,.012),(.062,-.033,.018)]),[.006,.013,.015,.01,.001])
        path2(ivory,beast([(.043,-.041,.034),(.043,-.075,.039),(.027,-.103,.044)]),[.012,.01,.0003])
        stud(X+q*.021,1.44,.3,.019,gold)
    jewel(X,1.521,.278,.027,.049,red,gold)
    panel(ink,[(X-.03,1.446,.312),(X+.03,1.446,.312),(X,1.414,.314)],.024,.008)
    path2(gold,[(X-.046,1.391,.265),(X,1.37,.292),(X+.046,1.391,.265)],.01)
    part('arm'+l,(x,1.465,0))
    elbow=(s*.492,1.148,.012)
    tube(ink,[(x,1.49,0),(s*.442,1.302,0),elbow],[.109,.116,.089],16)
    for j in range(2):
        band(hide if j else red,1.148+j*.043,.106,.111,.042,s*.483,.017,16)
    part('wrist'+l,elbow)
    X=.534*s
    Y=.926 if s<0 else .897
    Z=.219 if s<0 else .143
    def fore(t):
        return (s*(.492+.042*t),1.148+(Y-1.148)*t,.012+(Z-.012)*t)
    tube(night,[fore(0),fore(.5),fore(1)],[.095,.088,.065],16)
    for j in range(3):
        t=.09+.21*j
        tube(blue if j%2 else enamel,[fore(t-.056),fore(t+.059),fore(t+.243)],[.096-j*.006,.114-j*.007,.085-j*.005],16)
        tube(gold if j!=1 else steel,[fore(t+.031),fore(t+.075)],.115-j*.007,16)
    for q in [-1,0,1]:
        path2(gold if q==0 else steel,[(a+s*(.118-.041*t)*(1-.17*abs(q)),b+q*.043,c+q*.04) for a,b,c,t in [(*fore(t),t) for t in [0,.35,.74]]],[.001,.009,.002])
    tube(gold,[fore(.746),fore(.829)],.079,16)
    # Gauntlets: separate knuckles, fingertips and thumb.
    orb(hide,X,Y,Z,.075,.081,.098,16,8)
    for j in range(4):
        z=Z-.069+j*.043
        y=Y+(j-2)*.008
        path2(night,[(X+s*.042,y+.025,z),(X+s*.065,y-.028,z),(X+s*.021,y-.067,z),(X-s*.034,y-.061,z)],
                [.023,.026,.025,.018])
        orb(steel,X+s*.063,y-.021,z,.021,.03,.019,8,4)
    tube(hide,[(X-s*.042,Y+.016,Z+.036),(X-s*.077,Y-.017,Z+.066),(X-s*.049,Y-.063,Z+.055)],[.035,.034,.021],10,3)
    jewel(X,Y,Z+.098,.036,.046,blue,bronze)
    if s==1: continue
    # Moonlit edge: ornamental contour and alternating polished facets.
    H=V((X,Y,Z)); D=V((-.45,.113,.886)).normalized()
    B=D.cross(V((0,1,0))).normalized()
    U=B.cross(D).normalized()
    def blade(t,y=0,b=0):
        return H+D*t+U*y+B*b
    tube(ink,[blade(-.31),blade(.24)],.037,14)
    for i in range(11):
        t=i*.048-.29
        tube(gold if i in (0,10) else cord,[blade(t),blade(t+.023)],.04,12)
    for t in [-.326,.239]:
        tube(gold,[blade(t-.04),blade(t),blade(t+.03)],[.044,.056,.042],12)
    tube(bronze,[blade(.251),blade(.302),blade(.331)],[.101,.144,.083],12)
    for q in sides:
        path2(gold,[blade(t,q*h) for t,h in [(.249,.01),(.283,.122),(.361,.187),(.414,.244)]],[.049,.044,.025,.0005])
        for h in [.054,.117]:
            orb(blue,*blade(.279,q*h,.045),.026)
    # Broad fuller and a sinuous cloud pattern on the blue flats.
    def sections(t):
        return (.32+1.138*t,.014+.044*t+.298*t**5,.084*(1-t**9)*(.94+.27*sin(t*pi*1.6))+.0005)
    for c,lo,hi,d0,d1 in [(frost,-1,-.65,0,.182),(edge,-.65,-.47,.182,.254),(enamel,-.47,.54,.254,.282),(steel,.54,.84,.282,.213),(gold,.84,1,.213,0)]:
        rows=[]
        for a in seq(24):
            t,y,r=sections(a)
            rows.append([blade(t,y+r*h,r*b) for h,b in [(lo,-d0-.001),(lo,d0+.001),(hi,d1+.001),(hi,-d1-.001)]])
        loft(c,rows)
    for q in sides:
        path2(gold,[blade(t,y+.03*sin(a*14)+.007,r*.28*q) for a in seq(16) if a<.85 for t,y,r in [sections(a)]],[.007*(1-i/14)+.0005 for i in range(14)],2)
        path2(gold,[blade(t,y,r*.28*q) for t,y,r in [sections(a*.29) for a in seq(6)]],[.036,.034,.02,.008,.012,.006,.0002])
        tube(gold,[blade(.284,0,q*.105),blade(.284,0,q*.139)],.074,12)
        tube(blue,[blade(.284,0,q*.14),blade(.284,0,q*.149)],.061,12)
        orb(red,*blade(.284,0,q*.15),.044,n=8,steps=4)
        orb(spark,*blade(.284,0,q*.188),.012,n=7,steps=4)


# Smooth curved sections while keeping sharp rims and relief edges.
# Bake ambient contact in the vertex colours, independent of the arena lights.
@lru_cache(None)
def rgb(c):
    return tuple((q/255/12.92 if q/255<=.04045 else ((q/255+.055)/1.055)**2.4) for q in bytes.fromhex(c))
def to_blender(v):
    x,y,z=v
    return (x,-z,y)
objects=[]
world=[]; polys=[]
for name,(center,points,indices,colors) in pieces.items():
    me=bpy.data.meshes.new(name)
    me.from_pydata([to_blender(V(p)-center) for p in points],[],indices)
    used=sorted(set(style(c) for c in colors))
    for i in used: me.materials.append(materials[i])
    me.polygons.foreach_set('material_index',[used.index(style(c)) for c in colors])
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for f in bm.faces: f.smooth=True
    for e in bm.edges: e.smooth=e.calc_face_angle(0)<radians(54)
    bm.to_mesh(me)
    bm.free()
    me.update()
    ob=bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(ob)
    ob.location=to_blender(center)
    objects.append((ob,colors))
    polys.extend([[k+len(world) for k in f] for f in indices])
    world.extend([to_blender(p) for p in points])
tree=BVHTree.FromPolygons(world,polys)
samples=12
dirs=[V((cos(i*2.4)*sqrt(1-z*z),sin(i*2.4)*sqrt(1-z*z),z)) for i in range(samples) for z in [(i+.5)*2/samples-1]]
for ob,colors in objects:
    me=ob.data
    def occlusion(v):
        if '--fast' in sys.argv:return 1
        p=v.co+ob.location
        normal=v.normal
        start=p+normal*.002
        loss=0
        for d in dirs:
            if d.dot(normal)<.03:continue
            hit=tree.ray_cast(start,d,.128)[3]
            if hit!=None:loss+=1-hit/.128
        return max(.27,1-loss*.131)
    ao=[occlusion(v) for v in me.vertices]
    data=me.color_attributes.new(name='Ink',type='BYTE_COLOR',domain='CORNER')
    values=[]
    for f,c in zip(me.polygons,colors):
        r,g,b=rgb(c)
        for j in f.vertices:
            a=ao[j] if c!=spark else 1
            values.extend((r*a,g*a,b*a,1))
    data.data.foreach_set('color',values)
    me.update()
# Preserve the same local joint transforms in Blender and in glTF.
parents={'head':'body','plume':'head','collar':'body','mantle':'body','ribbons':'body'}
for side in 'LR':
    parents.update({'guard'+side:'body','arm'+side:'body','wrist'+side:'arm'+side,'shin'+side:'leg'+side})
for name,parent in parents.items():
    ob=bpy.data.objects[name]
    ob.parent=bpy.data.objects[parent]
    ob.location=to_blender(pieces[name][0]-pieces[parent][0])
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.shading.color_type='VERTEX'
        space.region_3d.view_location=(0,0,1.15)
        space.region_3d.view_distance=3.75
        space.region_3d.view_rotation=(.759,.648,0,0)
        space.overlay.show_floor=False
        space.overlay.show_cursor=False
print('Built',len(objects),'pivots',len(world),'vertices',sum(len(p)-2 for p in polys),'triangles')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('hero.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.abspath('hero.glb'),export_format='GLB',export_yup=True)

# Generate a distance model from the same bind pose. The authoring file keeps
# its full resolution and all pivots, including the moving silk parts.
for ob,_ in objects:
    mod=ob.modifiers.new('Combat silhouette','DECIMATE')
    mod.ratio=.46 if ob.name in ('mantle','ribbons','plume') else .215
    mod.use_collapse_triangulate=True
bpy.ops.export_scene.gltf(filepath=os.path.abspath('field.glb'),export_format='GLB',export_yup=True,export_apply=True)
