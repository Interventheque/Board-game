# Renders small sculpted game pieces from solid shapes, lit from the upper left like the map.
# Writes PNG files; the game uses them as WebP (ffmpeg -i x.png -quality 88 x.webp).
import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np, sys
from multiprocessing import Pool
from PIL import Image
L=np.linalg.norm
def ell(p,c,r): r=np.array(r,float); q=(p-c); k0=L(q/r,axis=-1); k1=L(q/r**2,axis=-1); return k0*(k0-1)/np.maximum(k1,1e-6)
def cap(p,a,b,r0,r1=None):
    r1=r0 if r1 is None else r1; a=np.array(a,float);b=np.array(b,float); pa=p-a;ba=b-a; h=np.clip((pa@ba)/(ba@ba),0,1); return L(pa-h[...,None]*ba,axis=-1)-(r0+(r1-r0)*h)
def box(p,c,b,r=.0):
    q=np.abs(p-c)-(np.array(b)-r); return L(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def cyl(p,c,r,h,rd=.0): # axis z
    q=p-c; d=np.stack([L(q[...,:2],axis=-1)-r+rd,np.abs(q[...,2])-h+rd],-1); return np.minimum(d.max(-1),0)+L(np.maximum(d,0),axis=-1)-rd
def rot(p,c,deg,ax):
    a=np.radians(deg);q=p-c;i,j=[(1,2),(2,0),(0,1)][ax];o=q.copy();o[...,i]=np.cos(a)*q[...,i]+np.sin(a)*q[...,j];o[...,j]=-np.sin(a)*q[...,i]+np.cos(a)*q[...,j];return o
def sm(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
# world: x right, y away from the viewer, z up. Materials: 0 player's colour, 1 gold, 2 skin, 3 leather/wood, 4 steel, 5 sail, 6 dark wood
STRIKE={'up':([-6.6,-3.4,19.5],[-5.6,-4.2,25],[-10.5,-4.6,35]),'over':([-3.2,-4.6,22],[1.2,-5.6,26.2],[7.5,-6,34.4]),'hit':([1,-5.4,20.2],[6,-6.4,20.6],[17,-6.2,18.2])} # elbow, hand, tip of the sword
THRUST={'back':([-8.4,-3.2,18.2],[-7.6,-4.8,22.4],[1,-.03,-.03],19,10.5),'mid':([-4.2,-4.4,18.4],[-.6,-5.6,22],[1,-.03,-.05],19,10.5),'hit':([1.4,-5.4,19.8],[6.2,-6.4,21],[1,-.02,-.08],19,10.5)} # spear: elbow, hand, direction, length ahead of and behind the hand
def soldier(p,step=0,sword=None,spear=None):
    # step: the leg in front while marching, 1 or -1. sword: arm of the fight, instead of the spear.
    out=[]
    out.append((cyl(p,[0,0,1],7.2,1.1,.6),0))
    a,b,za,zb=(-2,2.6,2,2) if not step else (5.2,-4.2,3.4,2.2) if step>0 else (-4.4,5.6,2.2,3.4)
    if sword or spear: a,b=(-3.6,3.8) if spear!='hit' else (-4.6,5.4)
    legs=np.minimum(cap(p,[a,.8,za],[-1.1,.4,9],1.5,1.9),cap(p,[b,-.8,zb],[1.1,-.4,9],1.5,1.9)); feet=np.minimum(ell(p,[a+.7,.6,za+.6],[2.4,1.6,1.1]),ell(p,[b+.7,-1,zb+.6],[2.4,1.6,1.1]))
    out.append((legs,2)); out.append((feet,3))
    q=p-np.array([0,0,10]); rr=L(q[...,:2]*np.array([1,1.25]),axis=-1); a=np.arctan2(q[...,1],q[...,0]); skirt=np.maximum((rr-(4.1-.33*q[...,2])-.22*np.cos(a*14))*.8,np.abs(q[...,2])-2.6); out.append((skirt,0))
    body=sm(ell(p,[0,0,16],[4.1,3.3,4.6]),ell(p,[0,0,12.7],[3.5,3,2]),1.2); body=body-.13*np.cos(p[...,2]*4.2); out.append((body,4))
    out.append((np.minimum(ell(p,[-3.6,-.6,18.6],[2,2.2,1.8]),ell(p,[3.6,.3,18.6],[2,2.2,1.8])),4))
    if sword:
        elbow,hand,tip=(np.array(v,float) for v in STRIKE[sword]); u=(tip-hand)/L(tip-hand); side=np.cross(u,[0,1,0])
        out.append((np.minimum(cap(p,[-3.4,-1.6,18.4],elbow,1.35),cap(p,elbow,hand,1.2)),2))
        out.append((np.minimum(cap(p,hand-u*1.6,hand+u*1.4,.5),ell(p,hand-u*2.1,[.95,.95,.95])),1)); out.append((cap(p,hand+u*1.7-side*1.9,hand+u*1.7+side*1.9,.62),1))
        q=p-hand; along=q@u; w=np.abs(q@side); thick=np.abs(q[...,1]-along*u[1]); n=L(tip-hand)
        out.append((np.maximum(np.maximum(w-np.minimum(1.05,(n-along)*.55),thick-.42),np.maximum(1.8-along,along-n))*.7,4))
    elif spear:
        elbow,hand,u,ahead,behind=THRUST[spear]; elbow,hand,u=(np.array(v,float) for v in (elbow,hand,u)); u/=L(u); tip=hand+u*ahead
        out.append((np.minimum(np.minimum(cap(p,[-3.4,-1.6,18.4],elbow,1.35),cap(p,elbow,hand,1.2)),ell(p,hand,[1.35,1.25,1.35])),2))
        out.append((cap(p,hand-u*behind,tip-u*4,.5),3)); out.append((cap(p,hand-u*(behind+1.4),hand-u*behind,.2,.6),4)); out.append((cap(p,tip-u*4.9,tip-u*4.1,.72),1))
        q=p-tip; along=-(q@u); r=L(q+along[...,None]*u,axis=-1); out.append((np.maximum(r-np.minimum(along*.42,(4.6-along)*1.2+.45),np.abs(along-2.2)-2.3)*.7,4))
    else:
        arm=np.minimum(cap(p,[-4,-1,18],[-6.6,-2.4,14.6],1.3),cap(p,[-6.6,-2.4,14.6],[-6.9,-4,17],1.15)); out.append((arm,2))
        out.append((cap(p,[-7.4,-4,2.5],[-6.6,-4,30],.5),3)); q=p-np.array([-6.5,-4,31.5]); out.append((np.maximum((L(q[...,:2],axis=-1)-.95*(1-(q[...,2]+1.5)/5.2))*.8,np.abs(q[...,2]-1)-2.6),4))
    out.append((ell(p,[.6,-.2,23],[2.9,2.9,3.2]),2))
    helm=np.maximum(ell(p,[.1,0,24],[3.7,3.6,3.9]),-(p[...,2]-23.2+.35*np.maximum(p[...,0],-2)*0)); helm=np.minimum(helm,ell(p,[-2.6,.2,21.9],[1.7,3,1.7])); helm=np.minimum(helm,ell(p,[-.3,-2.9,21.7],[1.2,.7,2])); helm=np.minimum(helm,ell(p,[2.6,-.2,23.7],[2.4,3,.6])); out.append((helm,1))
    q=p-np.array([-.4,0,24.6]); r=L(q[...,[0,2]],axis=-1); an=np.arctan2(q[...,2],q[...,0]); crest=np.maximum(np.maximum(np.abs(r-5)-1.75-.12*np.cos(an*22),np.abs(q[...,1])-1.1),-(q[...,2]+.6-.35*np.abs(q[...,0])*(q[...,0]<0)*2)); out.append((crest-.15,0))
    # scutum, curved, carried in front
    q=rot(p,np.array([3.8,-4.6,12.4]),24,2); q=rot(q,0,-4,1); cx=np.array([0,7,0]); rad=L((q-cx)[...,:2],axis=-1); sh=np.maximum(np.maximum(np.abs(rad-7)-.45,np.abs(q[...,0])-3.9),np.maximum(np.abs(q[...,2])-6.1,q[...,1]-5)); 
    rimd=np.maximum(sh-.35,-np.maximum(np.abs(q[...,0])-3.3,np.abs(q[...,2])-5.5)); out.append((sh-.15,0)); out.append((rimd,1))
    out.append((ell(q,[0,-.5,0],[1.35,1.2,1.35]),1)); out.append((np.minimum(cap(q,[0,-.55,-4.6],[0,-.55,4.6],.36),cap(q,[-3,.1,0],[3,.1,0],.36)),1))
    return out
def ship(p,oar=(-1.7,.3),wind=1):
    # oar: where the blades are, along and up. wind: how full the sail is.
    p=p.copy(); far=p[...,1]>0 # both sides alike
    out=[]; x,y,z=p[...,0],p[...,1],p[...,2]
    w=4.6*np.sqrt(np.clip(1-(np.abs(x)/17.5)**2.6,0,1)); keel=6.5*(np.abs(x)/17.5)**5; top=6+.012*x*x; 
    hw=w*np.clip((z+1.5)/6.5,0.02,1)**.45; hull=np.maximum(np.maximum((np.abs(y)-hw)*.62,z-top),np.maximum((keel-z)*.7,np.abs(x)-17.5)); inner=np.maximum((np.abs(y)-(hw-.9))*.7,-(z-top+1.1)); hull=np.maximum(hull,-np.maximum(np.abs(y)-(hw-.9),-(z-top+1.1)))
    out.append((hull,3))
    band=np.maximum((np.abs(np.abs(y)-hw)-.38)*.62,np.maximum(np.abs(z-top+.55)-.5,np.abs(x)-17.2)); out.append((band,1))
    q=p-np.array([-17.5,0,14.5]); an=np.arctan2(q[...,2],q[...,0]); stern=cap(p,[-16.3,0,6],[-19.6,0,12.5],1.7,1.2); stern=np.minimum(stern,cap(p,[-19.6,0,12.5],[-18.2,0,16.6],1.2,.95)); out.append((stern,3)); out.append((np.minimum(cap(p,[-18.2,0,16.6],[-15,0,17],.95,.6),ell(p,[-14.6,0,16.6],[1.1,1.1,1.1])),1))
    out.append((cap(p,[16.6,0,6],[18.8,0,11.5],1.6,1),3)); out.append((cap(p,[16,0,1.8],[22.3,0,1.6],1.5,.35),1)); s=p*np.array([1,-1,1])*far[...,None]+p*~far[...,None]; out.append((ell(s,[15.3,-2.4,4.7],[1.1,.7,.9]),5))
    out.append((cap(p,[0,0,2],[0,0,29],.65,.5),6)); out.append((cap(p,[-10.5,-.8,26.4],[10.5,-.8,26.4],.6),6))
    # sail: billowing toward the viewer
    u=x/10.; v=(z-17.6)/8.6; bill=-1-3.4*wind*np.clip(1-u*u,0,1)*np.clip(1-v*v,0,1)**.7; half=9.6+.9*v*-1; sail=np.maximum((np.abs(y-bill)-.32)*.6,np.maximum(np.abs(x)-half,np.abs(z-17.6)-8.6)); stripe=(np.abs((x+3.2*50)%6.4-3.2)<1.6)
    out.append((np.where(stripe,sail,sail+.02),0)); out.append((np.where(stripe,sail+.02,sail),5))
    q=np.stack([x,(y-bill)*1.,z-18],-1); out.append((np.maximum(L(q[...,[0,2]],axis=-1)-3.1,(np.abs(q[...,1])-.62)*.6),1))
    q=np.stack([x,y-bill,z-18],-1); out.append((ell(q,[0,-.5,0],[1.7,.8,1.7]),1))
    q=s.copy(); near=np.round((x-oar[0]*.5)/3.3); oars=[]
    for k in (-1,0,1): q[...,0]=x-np.clip(near+k,-3,3)*3.3; oars.append(cap(q,[0,-4,3.6],[oar[0],-9.5,oar[1]],.42,.62))
    out.append((np.min(oars,0),3))
    q=p-np.array([0,0,29.5]); out.append((np.maximum(np.abs(q[...,1])-.25,np.maximum(np.abs(q[...,2])-1.4*(1-q[...,0]/5.5),np.maximum(-q[...,0],q[...,0]-5.5))*.8),0))
    return out
def catapult(p,angle=126,stone=True):
    # The arm turns around its axle; 126 degrees at rest, 82 when it hits the bar.
    q=p*np.array([1,1.35,1]); out=[(cyl(q,[0,0,1],13.6,1.1,.6)*.74,0)]
    beams=np.minimum(box(p,[0,-4.3,6.6],[12,.95,1.5],.3),box(p,[0,4.3,6.6],[12,.95,1.5],.3)); out.append((beams,0)); out.append((np.minimum(box(p,[-11.2,0,6.6],[.9,5.6,1.8],.3),box(p,[11.2,0,6.6],[.9,5.6,1.8],.3)),1))
    for x in (-7.4,7.4):
        for y in (-6.3,6.3):
            r=L((p-np.array([x,0,5.6]))[...,[0,2]],axis=-1); h=np.abs(p[...,1]-y); out.append((np.maximum(np.abs(r-3.4)-.75,h-.75)-.1,3)); a=np.arctan2(p[...,2]-5.6,p[...,0]-x); w=np.minimum(np.abs(np.sin(a*2))*r*.5,9); out.append((np.maximum(np.maximum(w-.45,r-3.2),h-.42)*.8,3)); out.append((ell(p,[x,y,5.6],[1.2,1.3,1.2]),1))
    post=np.minimum(cap(p,[4.6,-4,7],[3,-4,19.5],1.05),cap(p,[4.6,4,7],[3,4,19.5],1.05)); post=np.minimum(post,np.minimum(cap(p,[10.6,-4,7.5],[3.6,-4,17],.8),cap(p,[10.6,4,7.5],[3.6,4,17],.8))); out.append((post,3))
    out.append((cap(p,[2.4,-4.8,19.6],[2.4,4.8,19.6],1.5),0)); out.append((np.minimum(ell(p,[2.6,-5.6,19.6],[1.4,.9,1.4]),ell(p,[2.6,5.6,19.6],[1.4,.9,1.4])),1))
    r=L((p-np.array([-1.5,0,7]))[...,[0,2]],axis=-1); out.append((np.maximum(r-2.1-.16*np.cos(p[...,1]*6),np.abs(p[...,1])-3.9)*.8,5))
    return out+arm(rot(p,np.array([-1.5,0,7]),126-angle,1)+np.array([-1.5,0,7]),stone)
def arm(p,stone=False):
    out=[(cap(p,[-1.5,0,7],[-10.6,0,19.6],1.25,.95),3),(cap(p,[-5,0,11.85],[-6,0,13.2],1.55),1)]
    c=np.array([-12.2,0,21.6]); bowl=np.maximum(np.maximum(L(p-c,axis=-1)-3.6,-(L(p-c,axis=-1)-2.9)),(p-c)@np.array([.55,0,.83])-.6); out.append((bowl*.9,3))
    return out+(stone(p-c-np.array([.5,0,.9])) if callable(stone) else rock(p-c-np.array([.5,0,.9])) if stone else [])
def rock(p):
    n=np.sin(p[...,0]*1.7)*np.sin(p[...,1]*1.9+1)*np.sin(p[...,2]*1.8); return [((L(p,axis=-1)-2.8-.18*n)*.85,8)]
def fire(p):
    q=p+0; w=.9*np.sin(q[...,2]*.9+.6)*np.clip(q[...,2]/5,0,1); q[...,0]=q[...,0]-w
    f=sm(ell(q,[0,0,2.6],[2.5,2.3,3]),cap(q,[0,0,3],[.5,0,8.6],1.9,.25),1); g=np.minimum(cap(q,[-1.6,.2,2],[-2.6,0,5.6],1,.2),cap(q,[1.6,-.2,2],[2.3,0,4.8],1,.2)); core=ell(q,[0,-1.7,2.4],[1.35,1.1,2.4])
    pot=np.maximum(ell(p,[0,0,0],[3.1,3.1,2.9]),p[...,2]-1.9); return [(pot,10),(np.abs(pot+.2)-.35+np.abs(p[...,2]-1.9)*2,1),(np.minimum(f,g),9),(core,11)]
def siege(p,angle=116,load=True):
    out=[x for n,x in enumerate(ship(p)) if n in (0,1,2,3,4,5,6,13)]
    near=p.copy(); near[...,1]=-np.abs(p[...,1])
    q=near.copy(); q[...,0]=p[...,0]-1.6-np.clip(np.round((p[...,0]-1.6)/3.3),-3,2)*3.3; out.append((cap(q,[0,-4.2,1.9],[-1.5,-8,-.6],.4,.6),3))
    hw=4.1*np.sqrt(np.clip(1-(np.abs(p[...,0])/17)**2.6,0,1)); out.append((np.maximum(np.maximum(np.abs(p[...,1])-hw,np.abs(p[...,0])-15),np.abs(p[...,2]-6.1)-.4)*.7,3))
    s=near.copy(); s[...,0]=p[...,0]-.8-np.clip(np.round((p[...,0]-.8)/3.4),-3,3)*3.4; out.append((ell(s,[0,-4.7,4.9],[1.35,.6,1.35]),0)); out.append((ell(s,[0,-5.2,4.9],[.5,.4,.5]),1))
    c=np.array([-8.8,0,0]); gro=.12*np.abs(np.sin(p[...,2]*1.5)); out.append((box(p,c+[0,0,11.5],[4.1,3.7,6],.2)+gro*.6,3))
    out.append((box(p,c+[0,0,15.6],[4.5,4.1,2.1],.25),0)); out.append((np.minimum(box(p,c+[0,0,13.4],[4.8,4.4,.45],.15),box(p,c+[0,0,17.9],[5,4.6,.5],.15)),1))
    m=p-c-np.array([0,0,19.3]); mx=np.abs(np.abs(m[...,0])-3.7); cren=np.minimum(np.maximum(np.maximum(np.minimum(mx,np.abs(m[...,0]))-.95,np.abs(np.abs(m[...,1])-4)-.45),np.abs(m[...,2])-1.2),np.maximum(np.maximum(np.minimum(np.abs(np.abs(m[...,1])-3.3),np.abs(m[...,1]))-.9,np.abs(np.abs(m[...,0])-4.4)-.45),np.abs(m[...,2])-1.2)); out.append((cren,3))
    out.append((np.maximum(box(p,c+[0,0,9.3],[1.2,4.2,2],.1),-99),6)); out.append((np.minimum(box(near,c+[-1.9,-4.2,15.7],[.35,.3,1],.05),box(near,c+[1.9,-4.2,15.7],[.35,.3,1],.05)),6))
    out.append((cap(p,c+[0,0,17],c+[0,0,28],.45),6)); f=p-c-np.array([0,0,26]); out.append((np.maximum(np.abs(f[...,1]-.35*np.sin(f[...,0]*.9))-.25,np.maximum(np.abs(f[...,2])-1.9*(1-f[...,0]/8.5),np.maximum(-f[...,0],f[...,0]-8))*.8),0))
    k=.66; w=(p-np.array([7.2,0,3.6]))/k
    for n,(d,m) in enumerate(catapult(w,angle,fire if load else False)):
        if n==0 or 3<=n<=14: continue
        out.append((d*k,m))
    return out
def wheel(p):
    r=L(p[...,[0,2]],axis=-1); h=np.abs(p[...,1]); a=np.arctan2(p[...,2],p[...,0]); w=np.abs(np.sin(a*2))*r*.5
    return [(np.maximum(np.abs(r-3.4)-.75,h-.75)-.1,3),(np.maximum(np.maximum(w-.45,r-3.2),h-.42)*.8,3),(ell(p,[0,0,0],[1.2,1.3,1.2]),1)]
def shard(p): return [(np.maximum(box(p,[0,0,0],[5.5,1,1.3],.2),np.abs(p[...,0]+p[...,2]*.9)-4.6),3)]
KINDS={**{f'siege{n}':(lambda p,a=a,l=l:siege(p,a,l)) for n,(a,l) in enumerate(((116,1),(140,1),(98,1),(82,0)),1)},'soldier':soldier,'walk1':lambda p:soldier(p,1),'walk2':lambda p:soldier(p,-1),**{'sword-'+k:(lambda p,k=k:soldier(p,0,k)) for k in STRIKE},**{'spear-'+k:(lambda p,k=k:soldier(p,0,None,k)) for k in THRUST},
  'ship':ship,**{f'ship{n}':(lambda p,o=o,w=w:ship(p,o,w)) for n,(o,w) in enumerate((((3.4,.6),1.15),((0,-.5),1.3),((-3.8,.4),1.15),((-.4,3.2),1)),1)},'rock':rock,'wheel':wheel,'shard':shard,'pot':fire,'flame':lambda p:fire(p-np.array([0,0,-3]))[2:],'arm':lambda p:arm(p+np.array([-6.8,0,14.3])),
  'cata1':lambda p:catapult(p),'cata2':lambda p:catapult(p,150),'cata3':lambda p:catapult(p,104),'cata4':lambda p:catapult(p,82,False)}
LOOSE=('pot','flame','rock','wheel','shard','arm') # flying pieces: no shadow, no player's colour
COL={0:None,1:(.93,.66,.18),2:(.83,.56,.38),3:(.46,.26,.12),4:(.66,.69,.72),5:(.96,.90,.76),6:(.24,.13,.07),7:(.5,.5,.5),9:(1.,.42,.05),10:(.62,.27,.13),11:(1.,.86,.25),8:(.58,.56,.53)}
SPEC={0:.55,1:.8,2:.2,3:.25,4:.8,5:.12,6:.15,7:.35,8:.15,9:0,10:.3,11:0}
def render(kind,colours,W,H,cx,cz,span,tilt=24,ss=2,yaw=0,mid=0):
    f0=KINDS[kind]; ya=np.radians(yaw); Y=np.array([[np.cos(ya),np.sin(ya),0],[-np.sin(ya),np.cos(ya),0],[0,0,1]]); side=np.array([1,-1 if np.cos(ya)<-.1 else 1,1]); f=lambda p:f0((p@Y.T)*side+np.array([mid,0,0])); w,h=W*ss,H*ss; t=np.radians(tilt); fw=np.array([0,np.cos(t),-np.sin(t)]); up=np.array([0,np.sin(t),np.cos(t)]); rt=np.array([1.,0,0])
    X,Yy=np.meshgrid((np.arange(w)+.5)/w-.5,.5-(np.arange(h)+.5)/h); s=span; O=np.array([cx,0,cz])+(X*s)[...,None]*rt+(Yy*s*h/w)[...,None]*up-60*fw
    P=O.reshape(-1,3).copy(); n=len(P); T=np.zeros(n); act=np.arange(n); hit=np.zeros(n,bool)
    near_=lambda q: np.min([a for a,_ in f(q)],0)
    d=lambda q: near_(q) if len(q)<5000 else np.concatenate([near_(q[i:i+4000]) for i in range(0,len(q),4000)]) # small pieces stay in the processor's cache
    for _ in range(140):
        v=d(P[act]+0); T[act]+=np.clip(v,.0,8)*.8; P[act]+=(np.clip(v,0,8)*.8)[:,None]*fw; ok=v<.02; hit[act[ok]]=True; act=act[~ok&(T[act]<120)]
        if len(act)==0: break
    lum=np.zeros((n,3)); I=np.where(hit)[0]; Q=P[I]; e=.06; N=np.stack([d(Q+e*np.eye(3)[k])-d(Q-e*np.eye(3)[k]) for k in range(3)],-1); N/=np.maximum(L(N,axis=-1,keepdims=True),1e-6)
    parts=f(Q); m=np.array([k for _,k in parts])[np.argmin([a for a,_ in parts],0)]
    lit=np.array([-.55,-.5,.72]); lit/=L(lit)
    def shade(Q0,N0):
        R=Q0+N0*.25; tt=np.full(len(R),.2); sh=np.ones(len(R))
        for _ in range(38): v=d(R+tt[:,None]*lit); sh=np.minimum(sh,np.clip(9*v/tt,0,1)); tt+=np.clip(v,.15,3)
        return sh
    sh=shade(Q,N); ao=np.ones(len(Q))
    for k in (.6,1.4,2.8): ao-=np.clip(k-d(Q+N*k),0,None)/k*.22
    ao=np.clip(ao,.25,1)
    m0=m; sp=np.array([SPEC[k] for k in range(12)])[m]
    dif=np.clip(N@lit,0,1)*sh; sky=.5+.5*N[:,2]; hv=lit-fw; hv/=L(hv); spec=np.clip(N@hv,0,1)**38*sh*sp; fres=(1-np.clip(-(N@fw),0,1))**3
    A=hit.astype(float)
    # cast shadow on the table (z=0)
    M=np.where(~hit)[0]; O2=O.reshape(-1,3)[M]; k=-O2[:,2]/fw[2]; G=O2+k[:,None]*fw; near=(G[:,0]>-24)&(G[:,0]<23)&(G[:,1]>-22)&(G[:,1]<40); M=M[near];G=G[near]; soft=np.zeros(len(G)); 
    if kind in LOOSE: A[M]=0
    elif not kind.startswith(('ship','siege')):
        soft=1-shade(G,np.tile([0,0,1.],(len(G),1))); A[M]=soft*.5*np.clip(1-(G[:,0]-6)/13,0,1)
    else:
        A[M]=(1-shade(G,np.tile([0,0,1.],(len(G),1))))*.38*np.clip(1-(G[:,0]-8)/15,0,1)
    images=[]
    for colour in colours:
        c=np.array([COL[k] if k else colour for k in range(12)])[m]
        col=(c**2.2)*(1.75*dif[:,None]*np.array([1,.95,.86])+.62*(sky*ao)[:,None]*np.array([.86,.95,1.08])+.12*fres[:,None])+(spec*.75)[:,None]; col=np.where((m==9)[:,None]|(m==11)[:,None],c**1.6*(1.7+.5*N[:,2:3]),col)
        lum[I]=np.clip(col/(1+.18*col),0,1)**(1/2.2)
        a0=A[:,None]; lum[M]=np.array([.03,.05,.07])
        im=np.concatenate([lum*a0,a0],-1).reshape(H,ss,W,ss,4).mean((1,3)); a=im[...,3:]; im[...,:3]=np.where(a>0,im[...,:3]/np.maximum(a,1e-6),0)
        images.append(Image.fromarray((np.clip(im,0,1)*255).round().astype('uint8'),'RGBA'))
    return images
C=[(.70,.07,.09),(.09,.30,.66),(.93,.89,.80)]
# kind: file, width and height of one picture, centre of the view (x, z), width of the view, middle of the piece, poses
SHEETS={'soldat':(('soldier','walk1','walk2','spear-back','spear-mid','spear-hit'),340,250,1.6,15.5,57.8,0),'bateau':(('ship','ship1','ship2','ship3','ship4'),280,252,1,12,52,1.6),
  'catapulte':(('cata1','cata2','cata3','cata4'),260,216,1,12,46,0),'galere':(('siege1','siege2','siege3','siege4'),320,288,1,13.5,54,1.6)}
SMALL={'rock':('pierre',72,72,7.2),'wheel':('roue',90,90,9.6),'shard':('planche',120,60,12.6),'arm':('bras',170,170,23),'pot':('pot',90,130,8.4),'flame':('flamme',80,120,7.4)}
def sheets(out,name):
    poses,w,h,cx,cz,span,mid=SHEETS[name]; all_=[Image.new('RGBA',(w*8,h*len(poses))) for _ in C]
    jobs=[(kind,C,w,h,cx,cz,span,24,2,45*k,mid) for kind in poses for k in range(8)]
    with Pool() as pool:
        for n,images in enumerate(pool.starmap(render,jobs,1)):
            for sheet,image in zip(all_,images): sheet.paste(image,(n%8*w,n//8*h))
    for side,sheet in enumerate(all_): sheet.save(f'{out}/{name}-{side}.png')
if __name__=='__main__':
    # python3 tools/figurines.py folder small
    # python3 tools/figurines.py folder soldat|bateau|catapulte|galere: one picture per player, one column per direction (east, north-east, north... every 45 degrees), one row per pose
    out,name=sys.argv[1:3]
    if name=='small':
        for kind,(file,w,h,span) in SMALL.items(): render(kind,C[:1],w,h,0,2 if kind in('pot','flame') else 0,span)[0].save(f'{out}/{file}.png')
    else:
        sheets(out,name)
