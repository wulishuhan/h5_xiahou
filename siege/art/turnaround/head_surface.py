"""Shared front and profile sections in drawing coordinates."""
import math
s=.4/123
d=.4/132
# y on the front drawing, half width, x of facial midline and occiput on the left profile.
sections=[(228,1,1055,1057),(235,55,1000,1115),(260,107,934,1182),
(305,148,863,1242),(365,171,819,1277),(419,174,802,1280),(465,167,801,1267),
(489,161,799,1251),(505,158,803,1232),(522,156,808,1219),(540,151,806,1198),
(553,146,799,1182),(559,142,787,1170),(564,139,789,1161),(574,134,795,1142),
(586,127,802,1121),(597,118,805,1100),(601,113,806,1090),(605,108,814,1078),
(609,102,817,1059),(613,96,817,1040),(619,85,824,1013),(628,65,831,972),
(636,41,837,931),(642,20,841,891),(645,1,853,855)]
def section(y,k,sections=sections):
    for i,(a,b) in enumerate(zip(sections,sections[1:])):
        if a[0]<=y<=b[0]:
            prev=sections[max(i-1,0)]
            nxt=sections[min(i+2,len(sections)-1)]
            h=b[0]-a[0]
            t=(y-a[0])/h
            m=h*(b[k]-prev[k])/(b[0]-prev[0])
            n=h*(nxt[k]-a[k])/(nxt[0]-a[0])
            return (1-3*t*t+2*t**3)*a[k]+(3*t*t-2*t**3)*b[k]+t*(1-t)*((1-t)*m-t*n)
def g(x,w):return math.exp(-(x/w)**2)
shell=[(228,1055,1057),(235,1000,1115),(260,934,1182),(305,863,1242),(365,819,1277),
       (419,802,1280),(465,800,1267),(500,805,1241),(530,808,1210),
       (550,806,1182),(569,804,1145),(584,808,1114),(600,815,1086),
       (616,825,1036),(629,836,974),(639,842,915),(645,853,855)]
from functools import lru_cache
@lru_cache(None)
def width(y):
    # Fair the jaw silhouette separately from the lip and nose landmarks.
    r=min(21, y-228,645-y)
    return sum(section(y+r*i/8,1)*math.exp(-(i/4)**2) for i in range(-8,9))/sum(math.exp(-(i/4)**2) for i in range(-8,9))
def point(y,a):
    w=width(y)
    front=section(y,1,shell)
    back=section(y,2,shell)
    x=w*math.sin(a)
    t=math.cos(a)
    u=abs(x)
    p=1-.42*g(y-501,99)
    dep=(front+back)/2-(back-front)/2*math.copysign(abs(t)**p,t)
    if t>0:
        # Localise the nose and lips while preserving the measured sagittal outline.
        dep+=t*(section(y,2)-front)*g(u,13+16*g(y-603,14))
        dep+=t*(13*g(u-74,42)*g(y-520,19)-8*g(u-79,46)*g(y-491+.19*(u-70),13))
        dep-=t*9*g(u-88,43)*g(y-556,23)
        dep-=t*3*g(y-600,9)*g(u,25)
        dep-=t*2*g(u-12,6)*g(y-568,5)
    return (x*s,(dep-1032)*d,(645-y)*s)

