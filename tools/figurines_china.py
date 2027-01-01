# The first pieces of the Three Kingdoms map, replaced by those of tools/dynastie; still used for the mountains.
#   python3 tools/figurines_china.py folder soldat|bateau|catapulte|galere   sheets for the game, as in figurines.py
#   python3 tools/figurines_china.py folder chefs                            the three leaders, for the menu
#   python3 tools/figurines_china.py folder monts                            the mountains of the map
import sys
import numpy as np, figurines as F
from figurines import ell,cap,box,cyl,rot,sm,L,rock
A=np.array;mn=lambda *a:np.minimum.reduce(a)
from multiprocessing import Pool
from PIL import Image
F.COL[7]=(.16,.10,.11)      # black lacquer
F.COL[10]=(.60,.13,.15)     # red lacquer
F.SPEC[7]=.6;F.SPEC[10]=.5
def plum(q,s,depth): # five petals on a flat face: q[0] and q[2] in the plane, q[1] across
    d=np.min([np.maximum(L(q[...,[0,2]]-A([np.sin(a),np.cos(a)])*s,axis=-1)-s*.82,np.abs(q[...,1])-depth)*.8 for a in np.arange(5)*2*np.pi/5],0);return d
def base(p): return (cyl(p,[0,0,1],7.2,1.1,.6),0)
def plates(q,d): return d-.16*np.abs(np.sin(q[...,2]*2.1))-.1*np.cos(np.arctan2(q[...,1],q[...,0])*16)
def soldier(p,step=0,sword=None,spear=None):
    out=[base(p)]
    a,b,za,zb=(-2,2.6,2,2) if not step else (5.2,-4.2,3.4,2.2) if step>0 else (-4.4,5.6,2.2,3.4)
    if spear: a,b=(-3.6,3.8) if spear!='hit' else (-4.6,5.4)
    out.append((mn(cap(p,[a,.8,za+2.4],[-1.1,.4,9],1.75,2.2),cap(p,[b,-.8,zb+2.4],[1.1,-.4,9],1.75,2.2)),5))
    out.append((mn(cap(p,[a,.8,za],[a*.9,.7,za+3],1.35,1.6),cap(p,[b,-.8,zb],[b*.9,-.7,zb+3],1.35,1.6),ell(p,[a+.8,.6,za-.1],[2.5,1.5,1.1]),ell(p,[b+.8,-1,zb-.1],[2.5,1.5,1.1])),7))
    q=p-A([0,0,9.6]);rr=L(q[...,:2]*A([1,1.22]),axis=-1);an=np.arctan2(q[...,1],q[...,0])
    out.append((np.maximum((rr-(4.5-.36*q[...,2])-.16*np.cos(an*11))*.8,np.abs(q[...,2])-3.1),0))
    tas=np.maximum(np.maximum((rr-(4.75-.34*q[...,2]))*.8,np.abs(q[...,2]-.8)-2.1),np.abs(q[...,0])-2.6);out.append((plates(q,tas),4))
    out.append((plates(p-A([0,0,16]),sm(ell(p,[0,0,16],[4.2,3.4,4.6]),ell(p,[0,0,12.7],[3.7,3.1,2]),1.2)),4))
    out.append((np.maximum(np.abs(p[...,2]-12.4)-.6,L(p[...,:2]*A([1,1.2]),axis=-1)-4.15)*.8,10))
    out.append((mn(ell(p,[-3.9,-.6,18.2],[2.1,2.3,2.2]),ell(p,[3.9,.3,18.2],[2.1,2.3,2.2])),0))
    out.append((np.maximum(np.abs(L(p[...,:2]-A([0,-.2]),axis=-1)-2.5)-.75,np.abs(p[...,2]-20)-.8)*.8,0)) # scarf
    if spear:
        elbow,hand,u,ahead,behind=F.THRUST[spear];elbow,hand,u=(A(v,float) for v in(elbow,hand,u));u/=L(u);foot=hand-u*(behind+1);top=hand+u*(ahead-6.6)
        out.append((cap(p,[-3.4,-1.6,18.2],elbow,1.5),0));out.append((mn(cap(p,elbow,hand,1.2),ell(p,hand,[1.35,1.3,1.35])),2))
    else:
        u=A([.8,0,28.5]);u/=L(u);foot=A([-7.4,-4,2.2]);top=foot+u*29.4
        out.append((cap(p,[-4.2,-1,17.6],[-6.6,-2.4,14.6],1.45),0));out.append((mn(cap(p,[-6.6,-2.4,14.6],[-7,-4,17],1.15),ell(p,[-7,-4,17.2],[1.35,1.3,1.35])),2))
    # the ji: a spear with a side blade, which hangs down when the spear is level
    out.append((cap(p,foot,top,.52),10));sd=A([-u[2],0,u[0]])*(1 if spear else -1);sd=sd-u*(sd@u);sd/=L(sd);v=p-top;q=np.stack([v@sd,v@np.cross(u,sd),v@u],-1)
    out.append((np.maximum((L(q[...,:2],axis=-1)-.95*(1-(q[...,2]-.4)/5.4))*.8,np.abs(q[...,2]-3)-3),4))
    c=q-A([2.6,0,.6]);arc=np.maximum(np.maximum(L(c[...,[0,2]],axis=-1)-3.1,-(L(c[...,[0,2]]-A([-1.7,0]),axis=-1)-3)),np.abs(c[...,1])-.42);out.append((arc*.8,4));out.append((cap(q,[0,0,.6],[2.7,0,.6],.42),1))
    out.append((mn(ell(q,[0,0,-1.2],[1.05,1.05,.9]),np.maximum(L(q[...,:2],axis=-1)-.9-.28*(-1.6-q[...,2]),np.abs(q[...,2]+2.7)-1.3)*.8),0)) # tassel
    out.append((ell(p,[.6,-.2,23],[2.9,2.9,3.2]),2));out.append((mn(cap(p,[2.4,-1.7,22.3],[3.1,-1,21.9],.32),ell(p,[2.4,-.6,20.5],[1.1,1.1,1.1]),ell(p,[2.9,-1.55,23.7],[.42,.42,.5])),7))
    h=np.maximum(ell(p,[.1,0,24.2],[3.7,3.6,4]),-(p[...,2]-24));g=p-A([.1,0,24]);h=h-.12*np.cos(np.arctan2(g[...,1],g[...,0])*10);out.append((h,4))
    out.append((np.maximum(np.abs(p[...,2]-24.2)-.5,L(g[...,:2],axis=-1)-3.95),1))
    nk=np.maximum(np.maximum(np.abs(L(g[...,:2],axis=-1)-3.3-.13*(24-p[...,2]))-.4,np.abs(p[...,2]-22)-2.3),g[...,0]*1-.6)*.8;out.append((nk-.1*np.abs(np.sin(p[...,2]*2.2)),4))
    out.append((cap(p,[.1,0,28],[.1,0,29.4],.55),1));pl=mn(cap(p,[.1,0,29.2],[-1.4,0,32.2],.7,1.4),cap(p,[-1.4,0,32.2],[-4.9,0,31.4],1.4,.45));out.append((pl-.1*np.cos(p[...,0]*5),0))
    q=rot(p,A([4,-4.7,11.6]),24,2);q=rot(q,0,-4,1);cx=A([0,8,0]);rad=L((q-cx)[...,:2],axis=-1);half=3.9-.5*np.cos(np.clip(q[...,2]/6.8,-1,1)*np.pi*1)*.9
    top_=np.abs(q[...,2])+.16*np.abs(q[...,0])**1.6-7.6;sh=np.maximum(np.maximum(np.abs(rad-8)-.45,np.abs(q[...,0])-half),np.maximum(top_*.8,q[...,1]-5))
    out.append((sh-.15,0));out.append((np.maximum(sh-.35,-np.maximum(np.abs(q[...,0])-half+.6,top_+.7)),1));f=q-A([0,-.1,0]);out.append((plum(f,1.55,.55),5));out.append((ell(q,[0,-.5,0],[.95,.8,.95]),1))
    return out
def junk(p,oar=(-1.7,.1),wind=1,tower=False,ang=215,load=True):
    # oar: where the blades are, along and up. wind: how full the sails are. ang, load: the trebuchet of the tower ship.
    p=p.copy();out=[];x,y,z=p[...,0],p[...,1],p[...,2];far=y>0
    u=np.clip(np.abs(x)/17.5,0,1);w=4.9*np.sqrt(np.clip(1-u**4.2*.62,0,1));keel=5.2*u**3.2;top=5.8+4.2*np.clip(-x/17.5,0,1)**2+2.6*np.clip(x/17.5,0,1)**2
    hw=w*np.clip((z+2)/6.5,.02,1)**.4;outer=np.maximum(np.maximum((np.abs(y)-hw)*.62,z-top),np.maximum((keel-z)*.7,np.abs(x)-17.2));inn=np.maximum(np.abs(y)-(hw-.8),-(z-top+1.1));out.append((np.maximum(outer,-inn)+.08*np.abs(np.sin(z*2.6)),3))
    out.append((np.maximum((np.abs(np.abs(y)-hw)-.42)*.62,np.maximum(np.abs(z-top+.35)-.45,np.abs(x)-17))*.9,10));out.append((np.maximum((np.abs(np.abs(y)-hw)-.34)*.62,np.maximum(np.abs(z-top+1.7)-.32,np.abs(x)-16.8))*.9,1))
    for sx,zz in((-17,9.2),(17,7.6)): out.append((box(p,[sx,0,zz-1.6],[.5,3.5,2.2],.2),10));
    s=p.copy();s[...,1]=-np.abs(y);out.append((ell(s,[14.4,-3.55,6],[1.25,.7,1.05]),5));out.append((ell(s,[14.7,-4.1,6],[.6,.4,.55]),7))
    q=s.copy();near=np.round((x+.4-oar[0]*.5)/3.4);out.append((mn(*[cap(np.concatenate([(x+.4-np.clip(near+k,-3,3)*3.4)[...,None],q[...,1:]],-1),[0,-4.2,3.4],[oar[0],-9.2,oar[1]],.4,.6) for k in(-1,0,1)]),3))
    def roof(c,a,b,h): # curved roof with raised corners
        r=p-A(c);k=np.clip(1-r[...,2]/h,0,1);ra=np.abs(r[...,0])-(a*.35+a*.65*k**1.7);rb=np.abs(r[...,1])-(b*.1+b*.9*k**1.7);lift=.5*(np.abs(r[...,0])/a)**4+.4*(np.abs(r[...,1])/b)**4;return np.maximum(np.maximum(ra,rb)*.55,np.maximum(r[...,2]-h,lift-r[...,2]-.5)*.7)+.07*np.cos(r[...,0]*4)
    def sail(cx,zc,H,Wd,lean=0):
        k=x-cx-(z-zc)*lean;v=(z-zc)/H;hd=Wd*(1-.16*v)-.5*v*v;bill=-1-2.1*wind*np.clip(1-(k/Wd)**2,0,1)-.35*np.abs(np.cos(v*np.pi*3));fan=v-.13*k/Wd
        d=np.maximum((np.abs(y-bill)-.3)*.6,np.maximum(np.abs(k)-hd,(np.abs(fan)-1)*H*.95)*.9);rib=np.maximum(np.maximum(np.abs(((fan*3+3.0)%1)-.5)*-1+.42,0)*H/3,0)
        r=np.maximum(np.maximum(rib*.6,np.abs(k)-hd-.4),np.maximum((np.abs(y-bill)-.62)*.6,(np.abs(fan)-1.03)*H*.9));f=np.stack([k,y-bill,z-zc-.2],-1)
        return [(d,0),(r*.8,3),(plum(f,1.35*H/8,.55),5),(ell(f,[0,-.5,0],[.8,.6,.8]),1)]
    if not tower:
        out.append((cap(p,[1.5,0,3],[1.5,0,31],.65,.45),6));out+=sail(1.5,18.6,9,7.6,.04);out.append((cap(p,[11.6,0,4],[13,0,22],.5,.35),6));out+=sail(12.6,15,5.2,3.6,.06)
        out.append((box(p,[-10.6,0,9.6],[4.2,3.1,2.4],.2)+.1*np.abs(np.sin(x*2)),3));out.append((roof([-10.6,0,12.4],6.4,5,2.6),0));out.append((cap(p,[-13,0,15.2],[-8.2,0,15.2],.42),1))
        f=p-A([1.5,0,30.3]);
    else:
        for c,hx,zc,h in((-3,8,9.4,3),(-3.4,6,15.3,2.4)):
            b=box(p,[c,0,zc],[hx,3.6 if hx>7 else 2.9,h],.15);out.append((b,10));o=p.copy();o[...,0]=(x-c+1.2)%2.4-1.2;wn=np.maximum(np.abs(o[...,0])-.62,np.maximum(np.abs(np.abs(y)-(3.6 if hx>7 else 2.9))-.22,np.maximum(np.abs(z-zc+.1)-h*.5,np.abs(x-c)-hx+1)));out.append((wn*.9,7))
            out.append((roof([c,0,zc+h+.2],hx+2.6,6.2 if hx>7 else 5.2,2.6),0));
        out.append((cap(p,[-6.6,0,20.9],[-.2,0,20.9],.45),1));out.append((mn(ell(p,[-6.8,0,21.4],[.8,.7,1.2]),ell(p,[0,0,21.4],[.8,.7,1.2])),1))
        t=(p-A([10,0,6]))/.56
        out+=[(d*.56,m) for d,m in trebuchet(t,ang,load,False)]
        out.append((cap(p,[-3.4,0,20],[-3.4,0,30],.45),6));f=p-A([-3.4,0,28.6])
    wv=f[...,1]-.5*np.sin(f[...,0]*.8);out.append((np.maximum(np.abs(wv)-.25,np.maximum(np.abs(f[...,2])-1.5*(1-f[...,0]/11),np.maximum(-f[...,0],f[...,0]-8))*.7),0))
    return out
def trebuchet(p,ang=215,load=True,ground=True):
    # ang: where the long arm points, in the plane of the shot. 215 at rest, behind and low; 75 when the stone leaves.
    out=[];Z,LONG,SHORT=18,14.5,7.5
    if ground:
        q=p*A([1,1.35,1]);out.append((cyl(q,[0,0,1],13.6,1.1,.6)*.74,0))
    s=p.copy();s[...,1]=-np.abs(p[...,1]);z0=4.6
    out.append((mn(box(s,[0,-4.6,z0],[11,.85,1],.25),box(p,[-8.4,0,z0],[.85,5.4,.85],.2),box(p,[8.4,0,z0],[.85,5.4,.85],.2)),3))
    if ground:
        w=s.copy();w[...,0]=np.abs(p[...,0]);r=L((w-A([7.6,0,4.7]))[...,[0,2]],axis=-1);h=np.abs(w[...,1]+6.6);out.append((np.maximum(np.abs(r-2.9)-.6,h-.6)-.1,10));a=np.arctan2(p[...,2]-4.7,w[...,0]-7.6);out.append((np.maximum(np.maximum(np.abs(np.sin(a*3))*r*.4-.35,r-2.8),h-.4)*.8,3));out.append((ell(w,[7.6,-6.8,4.7],[1,1,1]),1))
    out.append((mn(cap(s,[-6.4,-4.6,5],[0,-3.4,Z],.95,.8),cap(s,[6.4,-4.6,5],[0,-3.4,Z],.95,.8),cap(s,[-3.4,-4,11.4],[3.4,-4,11.4],.6)),3))
    out.append((cap(p,[0,-4.8,Z],[0,4.8,Z],1.05),0));out.append((ell(s,[0,-4.9,Z],[1.35,.8,1.35]),1))
    t=np.radians(ang);u=A([np.cos(t),0,np.sin(t)]);c=A([0,0,Z]);tip,end=c+u*LONG,c-u*SHORT
    out.append((cap(p,tip,end,.6,1.15),3));al=(p-c)@u;rad=L(p-c-al[...,None]*u,axis=-1)
    out.append((np.min([np.maximum(np.abs(al-k)-.45,rad-(1.25-.02*(k+5)))*.9 for k in(12.4,8,3.6,-5)],0),10));out.append((cap(p,end-A([0,2.6,0]),end+A([0,2.6,0]),.7),1))
    low=max(4.2,end[2]-10.5);out.append((np.min([cap(p,end+A([0,y,0]),[end[0]+k,y,low],.24) for y,k in((-2.4,-1.2),(-.8,.4),(.8,1.6),(2.4,2.8))],0),5)) # the ropes the soldiers pull
    # the sling: it hangs while the arm rests, trails behind as it rises, and is thrown forward, empty, at the end
    lag=A([.28,0,-1.]) if ang>200 else A([np.cos(t+1.9),0,np.sin(t+1.9)]) if load else A([.75,0,.55]);lag/=L(lag);b=tip+lag*5.2;b[2]=max(b[2],3.2);side=A([lag[2],0,-lag[0]])
    out.append((mn(cap(p,tip,b+side*1.7-lag,.24),cap(p,tip,b-side*1.7-lag,.24)),5));out.append((np.maximum(ell(p,b,[2.7,2.5,2.4]) if load else ell(p,b,[1.5,1.6,1.5]),(p-b)@(-lag)-.4),7))
    if load: out+=rock((p-b+lag*.7)/.8)
    return out
def leader(p,who):
    out=[base(p)];q=p-A([0,0,8.6]);an=np.arctan2(q[...,1],q[...,0]);rr=L(q[...,:2]*A([1,1.15]),axis=-1)
    out.append((np.maximum((rr-(4.6-.27*q[...,2])-.2*np.cos(an*9))*.8,np.abs(q[...,2])-6.6),0));out.append((np.maximum((np.abs(rr-(4.7-.27*q[...,2]))-.35)*.8,np.abs(q[...,2]+5.6)-.75),1))
    out.append((np.maximum(np.maximum((rr-(4.85-.27*q[...,2]))*.8,np.abs(q[...,0]-.6)-1.25),np.abs(q[...,2]+.6)-6.2),5 if who=='wu' else 7 if who=='wei' else 10))
    out.append((sm(ell(p,[0,0,16.4],[4.3,3.4,4.6]),ell(p,[0,0,13],[3.7,3.1,2]),1.2),0))
    ch=ell(p,[.3,-.25,16.8],[3.9,3.45,3.4]);out.append((plates(p-A([0,0,16.4]),ch),1 if who=='wu' else 4))
    out.append((np.maximum(np.abs(p[...,2]-12.6)-.75,L(p[...,:2]*A([1,1.2]),axis=-1)-4.2)*.8,1))
    out.append((mn(ell(p,[-4,-.6,18.5],[2.2,2.4,1.9]),ell(p,[4,.3,18.5],[2.2,2.4,1.9])),1))
    # cloak behind
    r=p-A([-1.6,2.6,11.5]);k=(18.8-p[...,2])/16;out.append((np.maximum(np.maximum(np.abs(L(r[...,:2]*A([.8,1]),axis=-1)-(3.6+2.2*k)-.25*np.cos(np.arctan2(r[...,1],r[...,0])*8)*k)-.4,np.abs(p[...,2]-10.9)-8.2),-(r[...,1]*.8-r[...,0]*.6+.6))*.7,10 if who=='wei' else 5 if who=='wu' else 10))
    ha,hb=A([-6.4,-3.6,15]),A([5.4,-4.2,13.4])
    if who=='wu': ha=A([-7,-2.6,22.4])
    for sho,h in((A([-4.2,-1,17.8]),ha),(A([4.2,-1,17.8]),hb)): m=(sho+h)/2+A([np.sign(sho[0])*1.3,-.4,-1.6]);out.append((mn(cap(p,sho,m,1.5,1.7),cap(p,m,h-(h-m)*.25,1.7,2)),0));out.append((ell(p,h,[1.3,1.25,1.3]),2));e=h-(h-m)*.25;out.append((ell(p,e,[2.05,2.05,2.05])+.25,1))
    def sword(h,u,n=13):
        u=A(u,float);u/=L(u);sd=np.cross(u,[0,1,0]);sd/=L(sd);q=p-h;al=q@u;w=np.abs(q@sd);th=np.abs(q[...,1]-al*u[1]);out.append((mn(cap(p,h-u*2,h+u*1.4,.48),cap(p,h+u*1.7-sd*1.5,h+u*1.7+sd*1.5,.6),ell(p,h-u*2.4,[.8,.8,.8])),1));out.append((np.maximum(np.maximum(w-np.minimum(.85,(n-al)*.5),th-.38),np.maximum(1.8-al,al-n))*.7,4))
    if who=='wei': sword(hb,[.25,-.1,-1],11.5)
    if who=='shu': sword(ha,[-.35,-.1,1],14);sword(hb,[.55,-.1,1],14)
    if who=='wu': sword(ha,[-.25,-.05,1],14)
    if who=='wei': out.append((cap(p,ha-A([1.6,0,0]),ha+A([1.6,-.2,.2]),.95),5)) # a scroll in the other hand
    H=A([.4,-.2,23.4]);out.append((ell(p,H,[2.9,2.9,3.2]),2));out.append((mn(ell(p,H+A([2.5,-1.3,.4]),[.42,.45,.55]),ell(p,H+A([2.5,1.3,.4]),[.42,.45,.55])),7))
    bc=7
    if who=='wei': bd=mn(cap(p,H+A([1.9,-.5,-2.2]),H+A([3.1,-1,-6.4]),1.35,.3),cap(p,H+A([2.4,-1.4,-1]),H+A([2.9,-2,-2.2]),.35))
    elif who=='shu': bd=mn(cap(p,H+A([2.1,-.5,-2.4]),H+A([2.5,-.8,-4]),.9,.3),cap(p,H+A([2.6,-1.3,-1]),H+A([2.8,-1.9,-1.9]),.32))
    else: bd=sm(ell(p,H+A([1.5,-.6,-2.5]),[2,2,2]),cap(p,H+A([1.9,-.7,-2.6]),H+A([2.6,-1,-5]),1.4,.7),.8);bc=3
    out.append((bd,bc));out.append((np.maximum(ell(p,H+A([-.5,.1,.5]),[3.05,3.1,3.3]),(p-H)@A([.8,0,-.35])-.4),7))
    if who=='wei':  # black hat of a minister, high at the back
        out.append((np.maximum(np.abs(p[...,2]-H[2]-1.9)-.6,L((p-H)[...,:2],axis=-1)-3.2),1));k=p-H-A([-.5,0,5.4]);tp=1-.05*k[...,2];out.append((np.maximum(np.maximum(np.abs(k[...,0])-2.7*tp,np.abs(k[...,1])-2.5*tp),k[...,2]-2.2-.55*np.abs(k[...,1])*0+.55*k[...,0]) if 0 else np.maximum(np.maximum(L(k[...,:2],axis=-1)-2.8*tp,-k[...,2]-3.2),(k[...,2]+.75*k[...,0]-1.6)*.8)-.2,7));out.append((cap(p,H+A([-.4,-4.4,4]),H+A([-.4,4.4,4]),.35),1));out.append((ell(p,H+A([2.3,0,4.3]),[.5,.9,.9]),0))
    elif who=='shu': # the crown of an emperor, a flat board with strings of beads
        out.append((np.maximum(np.abs(p[...,2]-H[2]-3)-1.5,L((p-H)[...,:2],axis=-1)-2.9),7));out.append((np.maximum(np.abs(p[...,2]-H[2]-1.8)-.4,L((p-H)[...,:2],axis=-1)-3.15),1));b=rot(p,H+A([0,0,5.2]),6,1);out.append((box(b,[0,0,0],[5.6,3.1,.4],.15),7));out.append((np.maximum(box(b,[0,0,0],[5.8,3.3,.28],.1),-box(b,[0,0,0],[5.2,2.8,2],.1)),1))
        for ex in(5.3,-5.3): g=b.copy();g[...,1]=b[...,1]-np.clip(np.round(b[...,1]/1.25),-2,2)*1.25;zz=g[...,2]-np.clip(np.round((g[...,2]+.9)/.95),-3,0)*.95+.9;out.append((L(np.stack([g[...,0]-ex,g[...,1],zz],-1),axis=-1)-.4,0 if ex>0 else 1))
    else:  # gold crown and topknot
        g=p-H;a=np.arctan2(g[...,1],g[...,0]);out.append((np.maximum(np.abs(L(g[...,:2],axis=-1)-2.95)-.35,np.abs(g[...,2]-2.7)-1.1-.7*np.cos(a*6))*.7,1));out.append((ell(p,H+A([-.4,0,4.3]),[1.7,1.7,1.9]),7));out.append((cap(p,H+A([-.4,-3,4.6]),H+A([-.4,3,4.6]),.32),1));out.append((ell(p,H+A([2.9,-.3,3]),[.6,.75,.8]),0))
    return out
def mount(peaks,seed):
    g=np.random.default_rng(seed);ph=g.uniform(0,6.28,(len(peaks),3))
    def f(p):
        best=None
        for (x,y,h,r),q in zip(peaks,ph):
            d=p-A([x,y,0]);a=np.arctan2(d[...,1],d[...,0]);rr=L(d[...,:2],axis=-1);z=np.clip(d[...,2]/h,0,1.2)
            spur=1+.2*np.cos(a*5+q[0]+z*1.5)+.13*np.cos(a*9+q[1]-z*3);v=(rr-r*spur*np.clip(1-z,0,1)**1.12)*.55;v=np.maximum(v,(d[...,2]-h)*.7);best=v if best is None else np.minimum(best,v)
        a=np.arctan2(p[...,1],p[...,0]);line=np.max([h for *_,h,_ in peaks])*.56+1.5*np.sin(a*4+seed)+.9*np.sin(p[...,0]*1.3+seed);best=np.maximum(best,-p[...,2]-.5)
        return [(best,2),(np.where(p[...,2]>line,best-.05,best+.6),8)]
    return f
OARS=(((3.4,.6),1.15),((0,-.5),1.3),((-3.8,.4),1.15),((-.4,3.2),1))
SHOTS=((215,1),(224,1),(135,1),(74,0))
F.KINDS.update({'soldier':soldier,'walk1':lambda p:soldier(p,1),'walk2':lambda p:soldier(p,-1),**{'spear-'+k:(lambda p,k=k:soldier(p,0,None,k)) for k in F.THRUST},
  'ship':junk,**{f'ship{n}':(lambda p,o=o,w=w:junk(p,o,w)) for n,(o,w) in enumerate(OARS,1)},**{f'siege{n}':(lambda p,a=a,l=l:junk(p,tower=True,ang=a,load=l)) for n,(a,l) in enumerate(SHOTS,1)},
  **{f'cata{n}':(lambda p,a=a,l=l:trebuchet(p,a,l)) for n,(a,l) in enumerate(SHOTS,1)},**{'chef-'+k:(lambda p,k=k:leader(p,k)) for k in('wei','shu','wu')},
  'mont0':mount([(0,0,15,7),(-6,1.5,9.5,5.5),(5.8,-1,8.5,5)],1),'mont1':mount([(-2,0,13,6.5),(4.5,.5,11,5.6)],2),'mont2':mount([(1,0,16.5,7),(-5,-1.5,8,4.8)],5)})
# The colours of Wu, Wei and Shu. The tokens take theirs from js/world.js.
F.C[:]=[(.72,.10,.17),(.13,.27,.60),(.93,.89,.80)]
F.SHEETS.update({'soldat':(('soldier','walk1','walk2','spear-back','spear-mid','spear-hit'),360,264,1.6,16.5,61.2,0),'bateau':(('ship','ship1','ship2','ship3','ship4'),280,272,1,13.5,52,0),
  'catapulte':(('cata1','cata2','cata3','cata4'),260,244,0,15.8,46,0),'galere':(('siege1','siege2','siege3','siege4'),320,300,1,14,54,0)})
if __name__=='__main__':
    out,name=sys.argv[1:3]
    if name=='chefs':
        with Pool() as pool:
            for side,im in enumerate(pool.starmap(F.render,[('chef-'+k,[F.C[n]],340,340,0,17,42,20,2,-48) for n,k in enumerate(('wu','wei','shu'))],1)): im[0].save(f'{out}/chef-{side}.png')
    elif name=='monts':
        F.COL[2]=(.45,.36,.42);F.SPEC[2]=.06;F.COL[8]=(.98,.96,.97);F.SPEC[8]=.25
        for k in range(3): F.render(f'mont{k}',[(1,1,1)],200,200,0,7,27,34,2,0)[0].save(f'{out}/mont{k}.png')
    else: F.sheets(out,name)
