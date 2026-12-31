# Renders small sculpted game pieces from solid shapes, lit from the upper left like the map.
# Writes PNG files; the game uses them as WebP (ffmpeg -i x.png -quality 88 x.webp).
import numpy as np, sys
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
def soldier(p):
    out=[]
    out.append((cyl(p,[0,0,1],7.2,1.1,.6),0))
    legs=np.minimum(cap(p,[-2,.6,2],[-1.3,0,9],1.5,1.9),cap(p,[2.6,-.4,2],[1.3,0,9],1.5,1.9)); feet=np.minimum(ell(p,[-1.4,.2,2.6],[2.4,1.6,1.1]),ell(p,[3.3,-.8,2.6],[2.4,1.6,1.1]))
    out.append((legs,2)); out.append((feet,3))
    q=p-np.array([0,0,10]); rr=L(q[...,:2]*np.array([1,1.25]),axis=-1); a=np.arctan2(q[...,1],q[...,0]); skirt=np.maximum((rr-(4.1-.33*q[...,2])-.22*np.cos(a*14))*.8,np.abs(q[...,2])-2.6); out.append((skirt,0))
    body=sm(ell(p,[0,0,16],[4.1,3.3,4.6]),ell(p,[0,0,12.7],[3.5,3,2]),1.2); body=body-.13*np.cos(p[...,2]*4.2); out.append((body,4))
    out.append((np.minimum(ell(p,[-3.6,-.6,18.6],[2,2.2,1.8]),ell(p,[3.6,.3,18.6],[2,2.2,1.8])),4))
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
def ship(p):
    out=[]; x,y,z=p[...,0],p[...,1],p[...,2]
    w=4.6*np.sqrt(np.clip(1-(np.abs(x)/17.5)**2.6,0,1)); keel=6.5*(np.abs(x)/17.5)**5; top=6+.012*x*x; 
    hw=w*np.clip((z+1.5)/6.5,0.02,1)**.45; hull=np.maximum(np.maximum((np.abs(y)-hw)*.62,z-top),np.maximum((keel-z)*.7,np.abs(x)-17.5)); inner=np.maximum((np.abs(y)-(hw-.9))*.7,-(z-top+1.1)); hull=np.maximum(hull,-np.maximum(np.abs(y)-(hw-.9),-(z-top+1.1)))
    out.append((hull,3))
    band=np.maximum((np.abs(np.abs(y)-hw)-.38)*.62,np.maximum(np.abs(z-top+.55)-.5,np.abs(x)-17.2)); out.append((band,1))
    q=p-np.array([-17.5,0,14.5]); an=np.arctan2(q[...,2],q[...,0]); stern=cap(p,[-16.3,0,6],[-19.6,0,12.5],1.7,1.2); stern=np.minimum(stern,cap(p,[-19.6,0,12.5],[-18.2,0,16.6],1.2,.95)); out.append((stern,3)); out.append((np.minimum(cap(p,[-18.2,0,16.6],[-15,0,17],.95,.6),ell(p,[-14.6,0,16.6],[1.1,1.1,1.1])),1))
    out.append((cap(p,[16.6,0,6],[18.8,0,11.5],1.6,1),3)); out.append((cap(p,[16,0,1.8],[22.3,0,1.6],1.5,.35),1)); out.append((ell(p,[15.3,-2.4,4.7],[1.1,.7,.9]),5))
    out.append((cap(p,[0,0,2],[0,0,29],.65,.5),6)); out.append((cap(p,[-10.5,-.8,26.4],[10.5,-.8,26.4],.6),6))
    # sail: billowing toward the viewer
    u=x/10.; v=(z-17.6)/8.6; bill=-1-3.4*np.clip(1-u*u,0,1)*np.clip(1-v*v,0,1)**.7; half=9.6+.9*v*-1; sail=np.maximum((np.abs(y-bill)-.32)*.6,np.maximum(np.abs(x)-half,np.abs(z-17.6)-8.6)); stripe=(np.abs((x+3.2*50)%6.4-3.2)<1.6)
    out.append((np.where(stripe,sail,sail+.02),0)); out.append((np.where(stripe,sail+.02,sail),5))
    q=np.stack([x,(y-bill)*1.,z-18],-1); out.append((np.maximum(L(q[...,[0,2]],axis=-1)-3.1,(np.abs(q[...,1])-.62)*.6),1))
    q=np.stack([x,y-bill,z-18],-1); out.append((ell(q,[0,-.5,0],[1.7,.8,1.7]),1))
    q=p.copy(); q[...,0]=x-np.clip(np.round(x/3.3),-3,3)*3.3; out.append((cap(q,[0,-4,3.6],[-1.7,-9.5,.3],.42,.62),3))
    q=p-np.array([0,0,29.5]); out.append((np.maximum(np.abs(q[...,1])-.25,np.maximum(np.abs(q[...,2])-1.4*(1-q[...,0]/5.5),np.maximum(-q[...,0],q[...,0]-5.5))*.8),0))
    return out
def rider(p):
    out=[]; k=.86; q=(p-np.array([-1.6,0,9.6]))/k
    for n,(d,m) in enumerate(soldier(q)):
        if n in (0,1,2,7,8): continue # his own base, legs and spear
        out.append((d*k,m))
    leg=np.minimum(cap(p,[-1.5,-3,18.5],[2.6,-5,14.5],1.7,1.4),cap(p,[2.6,-5,14.5],[1,-5,9.5],1.25,1)); out.append((leg,2)); out.append((ell(p,[1.8,-5,9],[2,1.1,1]),3))
    out.append((cap(p,[-9.5,-4.4,13],[-5.6,-4,36.5],.5),6)); s=rot(p,np.array([-5.4,-4,37.6]),-9.6,1); out.append((np.maximum((L(s[...,:2],axis=-1)-.95*(1-(s[...,2]+1.5)/5.2))*.8,np.abs(s[...,2]-1)-2.6),4))
    return out
def horseman(p):
    q=p*np.array([1,1.35,1]); out=[(cyl(q,[0,0,1],12.2,1.1,.6)*.74,0)]
    b=sm(ell(p,[0,0,14],[8.5,3.9,4.1]),ell(p,[6.2,0,14.8],[4.2,3.7,4.7]),1.5); b=sm(b,ell(p,[-6.6,0,14.8],[4.2,3.9,4.5]),1.5); b=sm(b,cap(p,[7.6,0,17],[12,0,25],3.1,2),1.6); b=sm(b,cap(p,[12,0,25.6],[16.6,0,21.4],2.05,1.3),.8)
    for a,k,f in (((-7,-2,13),(-8.6,-2.2,7.6),(-7.4,-2.2,3)),((-6.4,2,13),(-5.6,2.2,7.6),(-4.6,2.2,3)),((6.6,2,12.5),(7,2.2,7.4),(6.4,2.2,3)),((7,-2,12.5),(11.4,-2.4,10.4),(10.8,-2.4,5.4))):
        b=sm(b,cap(p,a,k,2,1.15),.8); b=np.minimum(b,cap(p,k,f,1.15,.95)); out.append((cap(p,np.array(f)-[0,0,.2],np.array(f)-[-.3,0,1.1],1.15,1.35),6))
    b=np.minimum(b,np.minimum(cap(p,[11.4,-.9,27],[11.6,-1.1,29],.7,.25),cap(p,[11.4,.9,27],[11.6,1.1,29],.7,.25))); out.append((b,7))
    out.append((np.minimum(cap(p,[6,0,20.6],[10.3,0,27.4],1.25,1),cap(p,[10.6,0,27.4],[13.2,0,27],.8,.5)),6)); out.append((np.minimum(cap(p,[-10.4,0,16.8],[-13.4,0,14],1.2,1.5),cap(p,[-13.4,0,14],[-13.6,0,6.8],1.5,.6)),6))
    body=ell(p,[0,0,14],[8.8,4.5,4.7]); out.append((np.maximum(body,np.maximum(np.abs(p[...,0]+1)-4.4,11-p[...,2]))-.1,0)); out.append((np.maximum(body-.2,np.maximum(np.abs(np.abs(p[...,0]+1)-4.4)-.4,10.6-p[...,2])),1)); out.append((np.maximum(np.maximum(body-.2,np.abs(p[...,0]+1)-4.8),np.abs(p[...,2]-11)-.4),1))
    out.append((np.minimum(cap(p,[14.6,-1.7,23.9],[13.4,-1.8,21.6],.32),cap(p,[13.6,-1.9,23],[4,-3.4,19.6],.3)),1)); out.append((ell(p,[13.2,-1.75,25.4],[.42,.35,.42]),6))
    return out+rider(p)
def catapult(p):
    q=p*np.array([1,1.35,1]); out=[(cyl(q,[0,0,1],13.6,1.1,.6)*.74,0)]
    beams=np.minimum(box(p,[0,-4.3,6.6],[12,.95,1.5],.3),box(p,[0,4.3,6.6],[12,.95,1.5],.3)); out.append((beams,0)); out.append((np.minimum(box(p,[-11.2,0,6.6],[.9,5.6,1.8],.3),box(p,[11.2,0,6.6],[.9,5.6,1.8],.3)),1))
    for x in (-7.4,7.4):
        for y in (-6.3,6.3):
            r=L((p-np.array([x,0,5.6]))[...,[0,2]],axis=-1); h=np.abs(p[...,1]-y); out.append((np.maximum(np.abs(r-3.4)-.75,h-.75)-.1,3)); a=np.arctan2(p[...,2]-5.6,p[...,0]-x); w=np.minimum(np.abs(np.sin(a*2))*r*.5,9); out.append((np.maximum(np.maximum(w-.45,r-3.2),h-.42)*.8,3)); out.append((ell(p,[x,y,5.6],[1.2,1.3,1.2]),1))
    post=np.minimum(cap(p,[4.6,-4,7],[3,-4,19.5],1.05),cap(p,[4.6,4,7],[3,4,19.5],1.05)); post=np.minimum(post,np.minimum(cap(p,[10.6,-4,7.5],[3.6,-4,17],.8),cap(p,[10.6,4,7.5],[3.6,4,17],.8))); out.append((post,3))
    out.append((cap(p,[2.4,-4.8,19.6],[2.4,4.8,19.6],1.5),0)); out.append((np.minimum(ell(p,[2.6,-5.6,19.6],[1.4,.9,1.4]),ell(p,[2.6,5.6,19.6],[1.4,.9,1.4])),1))
    r=L((p-np.array([-1.5,0,7]))[...,[0,2]],axis=-1); out.append((np.maximum(r-2.1-.16*np.cos(p[...,1]*6),np.abs(p[...,1])-3.9)*.8,5))
    out.append((cap(p,[-1.5,0,7],[-10.6,0,19.6],1.25,.95),3)); out.append((cap(p,[-5,0,11.85],[-6,0,13.2],1.55),1))
    c=np.array([-12.2,0,21.6]); bowl=np.maximum(np.maximum(L(p-c,axis=-1)-3.6,-(L(p-c,axis=-1)-2.9)),(p-c)@np.array([.55,0,.83])-.6); out.append((bowl*.9,3)); n=np.sin(p[...,0]*1.7)*np.sin(p[...,1]*1.9+1)*np.sin(p[...,2]*1.8); out.append(((L(p-c-np.array([.5,0,.9]),axis=-1)-2.8-.18*n)*.85,8))
    return out
KINDS={'soldier':soldier,'ship':ship,'horseman':horseman,'catapult':catapult}
COL={0:None,1:(.93,.66,.18),2:(.83,.56,.38),3:(.46,.26,.12),4:(.66,.69,.72),5:(.96,.90,.76),6:(.24,.13,.07),7:(.56,.30,.14),8:(.58,.56,.53)}
SPEC={0:.55,1:.8,2:.2,3:.25,4:.8,5:.12,6:.15,7:.35,8:.15}
def render(kind,colour,W,H,cx,cz,span,tilt=24,ss=2,left=False):
    f0=KINDS[kind]; f=(lambda p:f0(p*np.array([-1,1,1]))) if left else f0; w,h=W*ss,H*ss; t=np.radians(tilt); fw=np.array([0,np.cos(t),-np.sin(t)]); up=np.array([0,np.sin(t),np.cos(t)]); rt=np.array([1.,0,0])
    X,Y=np.meshgrid((np.arange(w)+.5)/w-.5,.5-(np.arange(h)+.5)/h); s=span; O=np.array([cx,0,cz])+(X*s)[...,None]*rt+(Y*s*h/w)[...,None]*up-60*fw
    P=O.reshape(-1,3).copy(); n=len(P); T=np.zeros(n); act=np.arange(n); hit=np.zeros(n,bool)
    d=lambda q: np.min([a for a,_ in f(q)],0)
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
    c=np.array([COL[k] if k else colour for k in range(9)])[m]; sp=np.array([SPEC[k] for k in range(9)])[m]
    dif=np.clip(N@lit,0,1)*sh; sky=.5+.5*N[:,2]; hv=lit-fw; hv/=L(hv); spec=np.clip(N@hv,0,1)**38*sh*sp; fres=(1-np.clip(-(N@fw),0,1))**3
    col=(c**2.2)*(1.75*dif[:,None]*np.array([1,.95,.86])+.62*(sky*ao)[:,None]*np.array([.86,.95,1.08])+.12*fres[:,None])+(spec*.75)[:,None]
    lum[I]=np.clip(col/(1+.18*col),0,1)**(1/2.2); A=hit.astype(float)
    # cast shadow on the table (z=0)
    M=np.where(~hit)[0]; O2=O.reshape(-1,3)[M]; k=-O2[:,2]/fw[2]; G=O2+k[:,None]*fw; near=(np.abs(G[:,0])<45)&(np.abs(G[:,1])<40); M=M[near];G=G[near]; soft=np.zeros(len(G)); 
    if kind!='ship':
        soft=1-shade(G,np.tile([0,0,1.],(len(G),1))); A[M]=soft*.5*np.clip(1-(G[:,0]-6)/13,0,1)
    else:
        A[M]=(1-shade(G,np.tile([0,0,1.],(len(G),1))))*.38*np.clip(1-(G[:,0]-8)/15,0,1)
    lum[M]=np.array([.03,.05,.07])
    im=np.concatenate([lum*A[:,None],A[:,None]],-1).reshape(h,w,4).reshape(H,ss,W,ss,4).mean((1,3)); a=im[...,3:]; im[...,:3]=np.where(a>0,im[...,:3]/np.maximum(a,1e-6),0)
    return Image.fromarray((np.clip(im,0,1)*255).round().astype('uint8'),'RGBA')
C=[(.70,.07,.09),(.09,.30,.66),(.93,.89,.80)]
SIZES={'soldier':('soldat',240,300,2,15.5,34),'ship':('bateau',360,288,2,13,56),'horseman':('cavalier',330,330,2,18,46),'catapult':('catapulte',330,264,2,12,46)}
if __name__=='__main__':
    # python3 tools/figurines.py folder side [kinds]: both directions for one player, light always from the upper left
    out,i=sys.argv[1],int(sys.argv[2])
    for kind in sys.argv[3:] or SIZES:
        name,w,h,cx,cz,span=SIZES[kind]
        for left in (0,1): render(kind,C[i],w,h,cx,cz,span,left=left,ss=int(__import__('os').environ.get('SS','2'))).save(f'{out}/{name}-{i}{"dg"[left]}.png')
