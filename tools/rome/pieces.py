# The Roman pieces and leaders in the style of the Dynastie ones. python pieces.py kind pose outdir [test]   needs bpy and scikit-image
#   kind: sol (poses 0..5), bateau (0..4), galere (0..3), catapulte (0..3), and with pose 0 cesar|pompee|crassus|cleopatre, or a loose part: pierre|roue|planche|bras|pot|flamme
#   environment: SS scale of the picture, SA samples, TH threads, WAYS and CC to make only some directions and colours (0,3)
import sys,os;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','dynastie'))
from kit import *
kind,pose,out=sys.argv[1],int(sys.argv[2]),sys.argv[3];test='test' in sys.argv;fast=test;more=False
KINGS=('cesar','pompee','crassus','cleopatre');who=kind;COLS=[(.50,.02,.035),(.03,.10,.38),(.70,.64,.52),eval(os.environ.get('COL4','(.015,.20,.075)'))];TOY=kind in('sol',)+KINGS
s=reset();U=1/3.
COL=COLS[{'pompee':1,'crassus':2,'cleopatre':3}.get(who,0)]
P_=lambda n,c,r=.42,m=0,e=.10,w=.28,**k:paint(n,c,r,metal=m,edge=e,wash=w,**k)
main=P_('main',COL);dark=P_('dark',tuple(.38*c for c in COL));skin=P_('skin',(.60,.31,.17),.5,e=.06);black=P_('black',(.022,.017,.02),.38,e=.05);gold=P_('gold',(.66,.38,.07),.33,.55,e=.2);steel=P_('steel',(.42,.46,.52),.34,.45,e=.2);cream=P_('cream',(.74,.65,.48),.5);wine=P_('wine',(.24,.02,.035),.5);wood=P_('wood',(.20,.07,.03),.45);white=P_('white',(.85,.82,.75),.3);jade=P_('jade',(.06,.34,.24),.25)
RES=.05 if fast else .032
def S(fn,lo,hi,name,mat,res=None): return sdf(lambda p:fn(p*3)*U,A(*lo)*U,A(*hi)*U,res or RES,name,mat)
band=lambda d,z,z0,z1:np.maximum(d,np.maximum(z0-z,z-z1))
sat=lambda d,r:d-r
def shell(d,t): return np.abs(d)-t
an=lambda p:np.arctan2(p[:,0],-p[:,1])  # 0 in front
def rnd(q2,r): # rounded 2D corner from two distances
    q=np.stack(q2,-1)+r;return L(np.maximum(q,0))+np.minimum(np.max(q,-1),0)-r
from mathutils import Matrix
def mark(): return set(o.name for o in bpy.data.objects)
def turn(before,pivot,*rots): # rotate everything made since `before`
    pv=Vector([v*U for v in pivot]);M=Matrix.Translation(pv)
    for ax,deg in rots: M=M@Matrix.Rotation(math.radians(deg),4,ax)
    M=M@Matrix.Translation(-pv)
    for o in bpy.data.objects:
        if o.name not in before: o.matrix_world=M@o.matrix_world
# --- base
if TOY: S(lambda p:rnd([L(p[:,:2])-7.4,np.abs(p[:,2]-1.1)-1.1],.55),(-8,-8,-.4),(8,8,2.8),'base',main)
if more: S(lambda p:L(np.stack([L(p[:,:2])-6.35,p[:,2]-2.18],-1))-.2,(-7,-7,1.7),(7,7,2.6),'lip',gold)
def head(H,r,brow=1.,browm=None):
    # a clean face: nose, two eyes, brows
    x0,y0,z0=H;R=A(r,r*.98,r*1.08)
    def f(p):
        q=(p-A(*H));ax=np.stack([np.abs(q[:,0]),q[:,1],q[:,2]],-1);d=ell(q,(0,0,0),R);d=un(d,ell(q,(0,-.42*r,-.62*r),(.62*r,.52*r,.46*r)),k=.5*r)
        d=un(d,cap(q,(0,-.96*r,.12*r),(0,-1.10*r,-.17*r),.10*r,.17*r),k=.16*r);d=un(d,ell(ax,(1.0*r,.08*r,-.1*r),(.13*r,.24*r,.3*r)),k=.08*r)
        if more: d=cut(d,ell(ax,(.38*r,-1.02*r,.10*r),(.27*r,.20*r,.17*r)),k=.14*r)
        return d
    o=[S(f,A(*H)-1.45*r,A(*H)+1.4*r,'head',skin,.03 if not fast else None)]
    for sg in(-1,1):
        c=A(x0+sg*.38*r,y0-(.86 if more else .90)*r,z0+.10*r)
        if more: S(lambda p:ell(p,c,(.2*r,.13*r,.155*r)),c-r*.4,c+r*.4,'eye',white,.02);S(lambda p:ell(p,c+A(sg*-.03*r,-.085*r,.01*r),(.105*r,.08*r,.13*r)),c-r*.4,c+r*.4,'iris',black,.015)
        else: S(lambda p:ell(p,c,(.12*r,.11*r,.17*r)),c-r*.4,c+r*.4,'eye',black,.02)
        a,b=A(x0+sg*.16*r,y0-1.02*r,z0+(.31-.05*brow)*r),A(x0+sg*.66*r,y0-.82*r,z0+(.42+.09*brow)*r);S(lambda p:un(cap(p,a,(a+b)/2+A(0,-.05*r,.07*r),.085*r,.10*r),cap(p,(a+b)/2+A(0,-.05*r,.07*r),b,.10*r,.045*r),k=.05*r),np.minimum(a,b)-.4*r,np.maximum(a,b)+.4*r,'brow',browm or black,.02)
def tash(H,r,drop=.55,w=.62,m=None):
    def f(p):
        q=p-A(*H);ax=np.stack([np.abs(q[:,0]),q[:,1],q[:,2]],-1);return un(cap(ax,(.08*r,-1.10*r,-.36*r),(.40*r,-1.02*r,-.43*r),.10*r,.115*r),cap(ax,(.40*r,-1.02*r,-.43*r),(w*r,-.86*r,-(.43+drop)*r),.115*r,.035*r),k=.08*r)
    S(f,A(*H)-1.6*r,A(*H)+A(1.6*r,.2*r,.2*r),'tash',m or black,.022)
def fist(c,r,mat=skin): # a mitten with a thumb; the second version shows the fingers
    c=A(*c)
    def f(p):
        q=p-c;d=ell(q,(0,0,0),(r,r*.95,r*.95));d=un(d,cap(q,(-.5*r,-.7*r,.3*r),(.35*r,-.95*r,.35*r),.32*r,.28*r),k=.15*r)
        if more: d=d+.07*r*np.exp(-(((q[:,2]+.1*r)/(.4*r)-np.round((q[:,2]+.1*r)/(.4*r)))/.18)**2)*(q[:,2]<.15*r)*(q[:,1]<0)
        return d
    S(f,c-1.7*r,c+1.7*r,'fist',skin,.025)
def arm(sh,el,ha,r0,r1,r2,mat=main,cuff=None):
    sh,el,ha=A(*sh),A(*el),A(*ha);lo=np.minimum(np.minimum(sh,el),ha)-r2*1.8-1.5;hi=np.maximum(np.maximum(sh,el),ha)+r2*1.8+1.5;d=(ha-el)/L(ha-el);end=ha-d*1.1
    def f(p):
        a=un(cap(p,sh,el,r0,r1),cap(p,el,end,r1,r2),k=.8);return np.maximum(a,(p-end)@d)
    S(lambda p:np.maximum(f(p),-np.maximum(cap(p,el,end+d*2,r1*.5,r2*.80),-((p-end)@d+1.6))),lo,hi,'arm',mat)
    if cuff: S(lambda p:np.maximum(np.maximum(shell(cap(p,el,end,r1,r2)-.02,.22),np.abs((p-end)@d+.45)-.48),-99),lo,hi,'cuff',cuff)
def folds(p,n,amp,ph=0): c=np.cos(an(p)*n+ph);return amp*(np.sign(c)*np.abs(c)**.8)

# ---------- what the soldier and the leaders share
leather=P_('leather',(.19,.065,.025),.5);brown=P_('hair',(.085,.033,.015),.42,e=.08);lip=P_('lip',(.36,.10,.07),.5)
def ang(d): return (d+math.pi)%(2*math.pi)-math.pi
def lozenge(p,c,ax,r): q=(p-A(*c))@np.array(ax).T;return ell(q,(0,0,0),r) # ellipsoid along its own axes
def axes(a,n): a=A(*a);a/=L(a);n=A(*n);n=n-a*(n@a);n/=L(n);return np.stack([a,n,np.cross(a,n)])
def legs(P,skinny=1.):
    for x,y,t in P:
        ft=A(x,y,2.2);kn=A(x*.80,y*.55,7.2);hp=A(x*.5,y*.2,10.5)
        S(lambda p:np.maximum(un(cap(p,ft+A(0,0,1),kn,1.25,1.6),cap(p,kn,hp,1.6,1.9),k=.5),3-p[:,2]),np.minimum(ft,hp)-3,np.maximum(ft,hp)+3,'leg',skin)
        boot=lambda p:un(cap(p,ft+A(0,0,1.0),ft+(kn-ft)*.62,1.42,1.62),ell(p,(x+t*.6,y-1.25,2.75),(1.5,2.4,1.05)),k=.7)
        zt=2.2+(7.2-2.2)*.60
        S(lambda p:np.maximum(np.maximum(boot(p),2.15-p[:,2]),p[:,2]-zt)+.10*np.exp(-((((p[:,2]-2.4)/.95)%1-.5)/.12)**2)*(p[:,2]>3.6),(x-3,y-4.4,1.8),(x+3.4,y+3,7.5),'boot',leather)
        S(lambda p:np.maximum(shell(boot(p)-.05,.22),np.abs(p[:,2]-zt+.1)-.38),(x-3,y-4.4,3.5),(x+3,y+3,7.5),'boottop',gold)
def tunic(rs,z0,z1,n=7):
    sk=lambda p:(L(p[:,:2]*A(1,1.12))-rs(p[:,2])-folds(p,n,.16+.05*(z1-p[:,2]),.4))*.8
    S(lambda p:np.maximum(band(sk(p),p[:,2],z0,z1),-np.maximum(sk(p)+.75,p[:,2]-z0-2.4)),(-8,-8,z0-.6),(8,8,z1+.6),'skirt',main)
    return sk
def straps(rs,zlo,zhi,w=.40,out=.5,sc=A(1,1.12)): # leather strips under the armour, each with a gold end
    def g(p):
        a=an(p);u=a/w-np.round(a/w);d=(L(p[:,:2]*sc)-rs(p[:,2])-out)*.8+.34*np.exp(-((np.abs(u)-.5)/.13)**2);return u,d
    def f(p): u,d=g(p);return np.maximum(np.maximum(np.maximum(d,-(d+.7)),p[:,2]-zhi),zlo+.9*(2*u)**2-p[:,2])
    S(f,(-8,-8,zlo-.5),(8,8,zhi+.5),'straps',cream)
    def tip(p): u,d=g(p);return np.maximum(np.maximum(d-.16,-(d+.5)),np.maximum(p[:,2]-zlo-1.25,zlo+.9*(2*u)**2-p[:,2]-.05))
    S(tip,(-8,-8,zlo-.5),(8,8,zlo+2),'ends',gold)
def drawn(H,r,lines,t=.035): # thin lines that follow the face
    def f(p):
        q=(p-A(*H))/r;d=ell(q,(0,0,0),(1,.98,1.08));d=un(d,ell(q,(0,-.42,-.62),(.62,.52,.46)),k=.5);k=q*A(1,0,1)
        return np.maximum(np.abs(d)-.035,np.min([un(*[cap(k,(a[0],0,a[1]),(b[0],0,b[1]),t) for a,b in zip(l,l[1:])],k=.02) for l in lines],0))*r*.8
    S(f,A(*H)-A(1.1*r,1.5*r,1.2*r),A(*H)+A(1.1*r,-.2*r,.3*r),'mouth',lip,.018)
def mouth(H,r,smile=.0): drawn(H,r,[[(-.27,-.50+smile),(0,-.55),(.27,-.50+smile)]],.042)
def helmet(H,r,crest='long',big=1.):
    H=A(*H);dome=lambda p,k=0:ell(p,H+A(0,.15,.55),(r*1.17+k,r*1.17+k,r*1.20+k))
    S(lambda p:np.maximum(dome(p),H[2]+1.85-p[:,2]),H-6,H+7,'helm',gold)
    def visor(p): q=p-H;a=np.abs(an(q-A(0,.15,0)));return rnd([np.abs(L((q[:,:2]-A(0,.15)))-r*1.18-.30*np.clip(1.5-a,0,1))-.50,np.abs(q[:,2]-2.05-.35*np.clip(1-a/1.2,0,1))-.40],.3)
    S(visor,H-6.4,H+6.4,'visor',gold)
    S(lambda p:np.maximum(shell(dome(p),.30),np.abs(p[:,2]-H[2]-3.0)-.24),H-6,H+6,'helmband',main)
    for sg in(-1,1): # cheek pieces, and the guard of the neck
        def ck(p): # from the temple down to the jaw, and forward to the cheek
            q=p-H;t=np.clip((2.0-q[:,2])/(1.42*r),0,1);a=np.abs(an(q-A(0,.1,0)));mid=1.52-.52*t**1.3;w=.34-.10*np.sin(t*math.pi)-.12*t**3
            return np.maximum(np.maximum(np.abs(L(q[:,:2]*A(1,1)-A(0,.1))-(1.115-.13*t**2.5)*r)-.24,(np.abs(a-mid)-w)*r),np.maximum(q[:,2]-2.1,-.72*r-q[:,2]))*.8-.14
        S(ck,H+A(-6,-5,-6),H+A(6,3,3),'cheek',gold);S(lambda p:ell(p,H+A(sg*1.10*r,-.10*r,.16*r),(.5,.5,.5)),H-6,H+6,'rivet',steel,.025)
    def neck(p): q=p-H;z=q[:,2];return np.maximum(np.maximum(shell(L(q[:,:2]-A(0,.15))-r*1.10-.20*np.clip(-z-.6,0,9)**1.6,.34),np.abs(z+.35)-2.6),(1.82-np.abs(an(q)))*3.2)*.75
    S(neck,H-A(8,8,5),H+A(8,9,3),'neck',gold)
    c=H+A(0,.25,.35)
    def cr(p):
        q=p-c;q=q if crest=='long' else q[:,[1,0,2]];R=L(q[:,1:]);a=np.arctan2(q[:,1],q[:,2]) # 0 at the top, positive towards the back
        lo,hi=(-1.02,1.72) if crest=='long' else(-1.45,1.45);e=np.clip(np.minimum(a-lo,hi-a)/.45,0,1)**.5
        d=rnd([np.abs(R-r*1.50-.55*big)-(.75+.85*big)*(.45+.55*e),np.abs(q[:,0])-.62-.28*np.clip((R-r*1.2)/2.4,0,1)],.45)
        return np.maximum(d,np.maximum(lo-a,a-hi)*r*1.3)*.85+.10*np.cos(a*26)
    S(cr,c-A(8,8,4),c+A(8,9.5,10),'crest',main)
    def hold(p): q=p-c;q=q if crest=='long' else q[:,[1,0,2]];a=np.arctan2(q[:,1],q[:,2]);return np.maximum(rnd([np.abs(L(q[:,1:])-r*1.24)-.36,np.abs(q[:,0])-.95],.2),np.maximum(-1.0-a,a-1.66) *r if crest=='long' else np.abs(a)*r-1.4*r)*.9
    S(hold,c-A(8,8,4),c+A(8,8,8),'holder',gold)
def wings(q,y): # a pair of wings on each side of the boss
    q=q.copy();q[:,0]=np.abs(q[:,0]);o=[]
    for a0,ln in((62,3.3),(38,3.5),(14,3.2)):
        for sz in(1,-1):
            a=math.radians(a0);o.append(np.maximum(cap(np.stack([q[:,0],q[:,2]*sz],-1)@np.array([[1,0,0],[0,0,1]]),(1.1*math.cos(a)+.4,0,1.0*math.sin(a)+.2),(ln*math.cos(a)+.3,0,ln*1.35*math.sin(a)+.2),.50,.30),np.abs(q[:,1]-y)-.34))
    return np.min(o,0)
if who=='sol':
    legs([((-2.5,.7,-.5),(2.5,-1.3,.5)),((-2.2,-3.0,-.2),(2.2,3.6,.2)),((-2.2,3.6,-.2),(2.2,-3.0,.2)),((-2.7,2.8,-.4),(2.5,-2.4,.4)),((-2.7,3.0,-.4),(2.5,-2.8,.4)),((-2.8,3.9,-.4),(2.5,-3.6,.4))][pose])
    rs=lambda z:4.25+.34*(12.6-z);tunic(rs,7.5,12.8);straps(rs,9.0,12.8,.42)
    T=lambda p:un(ell(p,(0,0,16.3),(4.5,3.7,4.3)),ell(p,(0,0,13.1),(4.0,3.45,2.2)),k=1.4)
    def cu(p): z=(p[:,2]-12.2)/1.45;f=z-np.floor(z);return T(p)-.20+.22*np.exp(-((z-np.round(z))/.09)**2)+.10*f+.10*np.exp(-(p[:,0]/.16)**2)*(p[:,1]<0)
    S(cu,(-6,-5.2,11.6),(6,5.2,21.4),'cuirass',steel)
    for z in(14.35,15.8,17.25): 
        for sg in(-1,1): S(lambda p:ell(p,(sg*.75,-3.72+.10*(z-15.8)**2,z),(.42,.4,.42)),(-2,-5,z-1),(2,-2,z+1),'hook',gold,.022)
    S(lambda p:rnd([L(p[:,:2]*A(1,1.13))-4.45,np.abs(p[:,2]-12.6)-.70],.3),(-6,-6,11.4),(6,6,14),'belt',leather)
    for a in np.linspace(-1.5,1.5,7): c=A(4.5*math.sin(a),-4.0*math.cos(a),12.6);S(lambda p:ell(p,c,(.5,.5,.5)),c-1,c+1,'stud',gold,.025)
    for sg in(-1,1): # shoulders of three steel bands
        c=A(sg*4.5,0,17.9);d_=A(sg*.72,0,.69)
        S(lambda p:(lambda t:np.maximum(ell(p,c,(2.75,3.05,2.7))-.16*(1-(t-np.floor(t)))+.20*np.exp(-((t-np.round(t))/.10)**2),-(p[:,2]-16.5-.35*np.abs(p[:,0]-c[0]))*.8))((p-c)@d_/1.15),c-3.4,c+3.4,'pad',steel);S(lambda p:np.maximum(shell(ell(p,c,(2.75,3.05,2.7)),.24),np.abs(p[:,2]-16.8-.35*np.abs(p[:,0]-c[0]))-.36),c-3.6,c+3.6,'padrim',gold)
    HR,EL=[(A(-7.4,-4.4,15.6),(-7.3,-.9,13.8)),(A(-6.4,4.2,19.4),(-7.6,5.6,15.8)),(A(-6.3,-3.6,19.2),(-7.6,1.6,16.2)),(A(-4.6,-8.6,19.0),(-6.8,-4.0,17.2))][max(0,pose-2)];level=pose>2
    def bare(sh,el,ha): # short sleeve, bare arm, leather round the wrist
        sh,el,ha=A(*sh),A(*el),A(*ha);lo=np.minimum(np.minimum(sh,el),ha)-3;hi=np.maximum(np.maximum(sh,el),ha)+3;d=(ha-el)/L(ha-el)
        S(lambda p:un(cap(p,sh,el,1.5,1.4),cap(p,el,ha,1.4,1.1),k=.5),lo,hi,'arm',skin);m=sh+(el-sh)*.62;n=(el-sh)/L(el-sh);S(lambda p:np.maximum(cap(p,sh,el,1.95,2.0),(p-m)@n),lo,hi,'sleeve',main)
        S(lambda p:np.maximum(shell(cap(p,sh,el,1.98,2.03),.20),np.abs((p-m)@n+.1)-.28),lo,hi,'sleevehem',gold);w=ha-d*2.3;S(lambda p:np.maximum(cap(p,el,ha,1.62,1.42),np.abs((p-w)@d)-.85)+.0,lo,hi,'bracer',leather)
    bare((-4.9,-.3,17.2),EL,HR);fist(HR,1.35);bare((4.9,-.3,17.2),(6.6,-2.2,14.0),(4.4,-5.2,14.4))
    S(lambda p:un(L(np.stack([L((p-A(0,-.1,0))[:,:2]*A(1,1.05))-2.9,(p[:,2]-20.2)*.9],-1))-1.0,ell(p,(0,-3.9,19.4),(1.0,.7,1.0)),k=.5),(-5,-5.4,18),(5,5,22),'scarf',main)
    # --- spear
    m0=mark();top=29.6 if not level else HR[2]+13.8;foot=2.4 if not level else HR[2]-10.5;X=A(HR[0],HR[1]-.15,0)
    S(lambda p:cap(p,X+A(0,0,foot),X+A(0,0,top),.46,.46),X+A(-1,-1,foot-1),X+A(1,1,top+1),'shaft',wood)
    S(lambda p:np.maximum(np.maximum(np.abs((p-X)[:,0])-1.35*np.clip((top+5.6-p[:,2])/4.2,0,1)*np.clip((p[:,2]-top+.1)/1.2,.35,1),np.abs((p-X)[:,1])-.50*np.clip((top+5.6-p[:,2])/3,.15,1)+.20*np.abs((p-X)[:,0])),np.maximum(top-p[:,2],p[:,2]-top-5.6))*.75,X+A(-1.9,-1,top-1),X+A(1.9,1,top+6.4),'tip',steel,.025)
    S(lambda p:un(cap(p,X+A(0,0,top-1.7),X+A(0,0,top+.2),.62,.86),ell(p,X+A(0,0,top-1.8),(.9,.9,.5)),k=.1),X+A(-2,-2,top-3),X+A(2,2,top+1.4),'socket',gold);S(lambda p:cap(p,X+A(0,0,foot-.1),X+A(0,0,foot+1.4),.35,.68),X+A(-1.4,-1.4,foot-1),X+A(1.4,1.4,foot+2.6),'butt',steel)
    if level: turn(m0,HR,('X',90),('Z',90))
    # --- the great curved shield
    C=A(3.9,-6.3,11.7);Rm=rotm('Z',12)@rotm('X',-5)
    def sq(p): q=(p-C)@Rm;q=q.copy();q[:,1]-=.075*q[:,0]**2;return q
    out2=lambda q:rnd([np.abs(q[:,0])-4.15,np.abs(q[:,2])-6.7],.7);lo,hi=C-A(6.4,4,8.5),C+A(6.4,4.6,8.5)
    S(lambda p:(lambda q:np.maximum(out2(q),np.abs(q[:,1])-.42)*.8)(sq(p)),lo,hi,'shield',main);S(lambda p:(lambda q:L(np.stack([out2(q)+.12,q[:,1]],-1))-.55)(sq(p))*.8,lo,hi,'rim',gold)
    S(lambda p:wings(sq(p),-.35)*.85,lo,hi,'wings',cream,.025);S(lambda p:(lambda q:np.minimum(ell(q,(0,-.75,0),(1.35,.95,1.35)),np.maximum(np.abs(q[:,0])-.42*(1-np.abs(q[:,2])/6.6),np.maximum(np.abs(q[:,1]+.35)-.5,np.abs(q[:,2])-5.7))*.85))(sq(p)),lo,hi,'boss',gold)
    H=A(0,-.3,23.9);r=3.5;head(H,r,.75);mouth(H,r,-.02);helmet(H,r)
elif who=='cleopatre': # the queen of Egypt: pleated dress, broad gold collar, black hair under a diadem, and a tall sceptre
    H=A(0,-.4,25.2);r=3.75;rs=lambda z:3.75+2.35*np.clip((14.0-z)/11.8,0,1)**1.15
    rb=lambda p:(L(p[:,:2]*A(1,1.10))-rs(p[:,2])-folds(p,13,.24*np.clip((14-p[:,2])/8,0,1),0))*.78
    S(lambda p:band(rb(p),p[:,2],2.5,15),(-9,-9,2),(9,9,15.5),'dress',main);S(lambda p:band(shell(rb(p)-.05,.24),p[:,2],2.6,3.9),(-9,-9,2),(9,9,4.6),'hem',gold)
    for sg in(-1,1): S(lambda p:np.maximum(ell(p,(sg*1.7,-5.8,2.75),(1.25,1.9,.85)),2.15-p[:,2]),(sg*1.7-2,-9,1.8),(sg*1.7+2,-3,4),'shoes',gold)
    T=lambda p:un(ell(p,(0,0,17.4),(4.0,3.3,4.2)),ell(p,(0,0,14.0),(3.6,3.15,2.3)),k=1.4);S(T,(-6,-5,11.6),(6,5,22.6),'torso',main)
    S(lambda p:rnd([np.abs(L(p[:,:2]*A(1,1.13))-3.85)-.5,np.abs(p[:,2]-13.9+.10*p[:,1])-.75],.35),(-6,-6,12),(6,6,15.6),'belt',gold);S(lambda p:ell(p,(0,-4.15,14.3),(1.15,.6,1.15)),(-2,-5.6,12.6),(2,-3,16),'buckle',P_('ruby',(.50,.02,.035),.25))
    pw=lambda p:1.05+.06*(14-p[:,2]) # the long panel that hangs from the belt, striped
    S(lambda p:np.maximum(np.maximum(shell(rb(p)-.18,.26),np.abs(p[:,0])-pw(p)),np.maximum(np.maximum(4.6-p[:,2],p[:,2]-13.6),p[:,1])),(-4,-9,4),(4,0,14),'panel',cream)
    for z in(5.2,7.6,10.0,12.2): S(lambda p:np.maximum(np.maximum(shell(rb(p)-.30,.28),np.abs(p[:,0])-pw(p)-.04),np.maximum(np.abs(p[:,2]-z)-.34,p[:,1])),(-4,-9,4),(4,0,14),'stripe',gold if z in(5.2,10.0) else main)
    # a light cloak behind
    def cp(p):
        t=np.clip((20.0-p[:,2])/18,0,1);a=np.arctan2(p[:,0]-1.2*t**1.5,p[:,1]);R=3.9+3.4*t**1.1+.35*t*np.cos(a*8+.6);d=shell(L((p[:,:2]-np.stack([1.2*t**1.5,.7+.5*t],-1))*A(.92,1))-R,.38);return np.maximum(np.maximum(d,np.abs(p[:,2]-11.4)-8.7),(np.abs(a)-1.30-.10*t)*3)*.75
    S(cp,(-10,-4,2.3),(12,12,21.2),'cape',cream);S(lambda p:np.maximum(cp(p)-.14,np.abs(p[:,2]-3.45)-.5),(-10,-4,2.3),(12,12,4.8),'capehem',gold)
    HR,EL,HL,ELL=A(-7.4,-4.6,17.6),A(-7.3,-.9,14.6),A(5.0,-5.0,14.0),A(7.0,-1.0,14.6)
    for sh,el,ha in((A(-4.5,-.2,18.4),EL,HR),(A(4.5,-.2,18.4),ELL,HL)):
        lo=np.minimum(np.minimum(sh,el),ha)-3;hi=np.maximum(np.maximum(sh,el),ha)+3;d=(ha-el)/L(ha-el);S(lambda p:un(cap(p,sh,el,1.35,1.2),cap(p,el,ha,1.2,.95),k=.5),lo,hi,'arm',skin)
        u=(el-sh)/L(el-sh);m=(sh+el)/2;S(lambda p:np.maximum(cap(p,sh-u*.2,m-u*.5,2.0,1.75),(p-m)@u),lo,hi,'sleeve',main)
        for w in(.0,.75): S(lambda p:np.maximum(shell(cap(p,el,ha,1.2,.95)-.12,.26),np.abs((p-ha)@d+1.7+w)-.24),lo,hi,'bangle',gold)
        S(lambda p:np.maximum(shell(cap(p,sh,el,1.35,1.2)-.55,.3),np.abs((p-m)@u)-.34),lo,hi,'armlet',gold)
    fist(HR,1.25);fist(HL,1.25)
    # the broad collar: rings of gold and colour
    for k,m in((0,gold),(1,P_('lapis',(.02,.07,.34),.3)),(2,gold),(3,jade),(4,gold)):
        S(lambda p:np.maximum(shell(un(T(p),ell(p,(-4.3,-.1,18.7),(1.9,2.0,1.9)),ell(p,(4.3,-.1,18.7),(1.9,2.0,1.9)),k=.8)-.18-.03*(k%2==0),.36),np.abs(L((p-A(0,-.2,22.4))*A(.86,1,1.0))-2.5-.62*k)-.33),(-7,-6,14),(7,5,23),'collar',m,.028)
    S(lambda p:cap(p,(0,0,19.5),(0,-.2,23.4),2.0,1.85),(-4,-4,17),(4,4,26),'throat',skin)
    # the sceptre: a long staff, a lotus and a sun
    m0=mark();X=A(HR[0],HR[1]-.1,0);top=29.5;S(lambda p:cap(p,X+A(0,0,2.5),X+A(0,0,top),.42,.42),X+A(-1,-1,1.6),X+A(1,1,top+1),'staff',gold)
    S(lambda p:np.maximum(un(ell(p,X+A(0,0,top+1.4),(1.5,1.5,2.0)),cap(p,X+A(0,0,top-1),X+A(0,0,top),.5,.9),k=.3)+.16*np.cos(np.arctan2((p-X)[:,1],(p-X)[:,0])*6),p[:,2]-top-2.0),X+A(-3,-3,top-2),X+A(3,3,top+4),'lotus',main,.025);S(lambda p:ell(p,X+A(0,0,top+3.2),(1.45,1.45,1.45)),X+A(-3,-3,top),X+A(3,3,top+6),'sun',gold)
    for z in(21.0,26.6): S(lambda p:cap(p,X+A(0,0,z-.25),X+A(0,0,z+.25),.72),X+A(-2,-2,z-2),X+A(2,2,z+2),'ring',main)
    # a papyrus in the other hand
    m1=mark();S(lambda p:rnd([L((p-HL-A(0,-.2,0))[:,:2])-.85,np.abs((p-HL)[:,2])-3.0],.25),HL-A(2,2,4),HL+A(2,2,4),'scroll',white)
    for sg in(-1,1): S(lambda p:rnd([L((p-HL-A(0,-.2,0))[:,:2])-1.0,np.abs((p-HL)[:,2]-sg*2.6)-.3],.2),HL-A(2,2,4),HL+A(2,2,4),'scrollring',gold)
    turn(m1,HL,('Y',28))
    head(H,r,-2.1);mouth(H,r,.07);S(lambda p:ell(p,H+A(0,-1.0*r,-.52*r),(.24*r,.10*r,.085*r)),H-A(3,6,4),H+A(3,0,2),'lips',P_('lips',(.42,.05,.045),.35),.02)
    drawn(H,r,[[(sg*.22,.20),(sg*.38,.28),(sg*.56,.20),(sg*.78,.19)] for sg in(-1,1)],.034)
    def hair(p): # a smooth black cut: fringe on the forehead, straight locks down to the shoulders
        q=(p-H)/r;ax=np.abs(q[:,0]);a=np.arctan2(q[:,0],-q[:,1]);z=q[:,2];g=.018*np.cos(a*30)
        cap_=ell(q,(0,.06,.10),(1.13,1.10,1.10));side=L(np.stack([q[:,0]/(1.16+.16*np.clip(.3-z,0,2)),(q[:,1]-.08)/(1.08+.10*np.clip(.3-z,0,2))],-1))-1
        d=np.where(z>.10,cap_,np.maximum(side,cap_*0-9));d=np.maximum(d,-1.28-z)
        face_=np.maximum(np.maximum(z-.43,ax-.80-.06*np.clip(-z,0,1)),q[:,1]+.15);return np.maximum(d+g,-face_*.9)*r*.8
    S(hair,H-A(7,7,6),H+A(7,7,6),'hair',black,.028)
    for sg in(-1,1): S(lambda p:rnd([np.abs(ell(p-H,(0,.08*r,-.9*r),(1.36*r,1.24*r,3*r)))-.0-.25,np.abs(p[:,2]-H[2]+1.05*r)-.35],.2)+np.maximum(0,(1.1-sg*(p-H)[:,0]/r)*.5),H-A(7,7,6),H+A(7,7,0),'hairtip',gold)
    S(lambda p:np.maximum(shell(ell(p-H,(0,.06*r,.10*r),(1.16*r,1.13*r,1.13*r)),.28),np.abs((p-H)[:,2]-.66*r+.04*(p-H)[:,1])-.42),H-A(6,6,0),H+A(6,6,6),'diadem',gold)
    c=H+A(0,-1.10*r,.70*r);S(lambda p:un(cap(p,c,c+A(0,-.75,1.1),.42,.5),cap(p,c+A(0,-.75,1.1),c+A(0,-.35,2.3),.5,.62),ell(p,c+A(0,-.85,2.75),(.6,.95,.5)),k=.3),c-A(2,3,1.4),c+A(2,2,5),'cobra',gold,.022)
    S(lambda p:ell(p,c+A(0,-.55,.1),(.62,.4,.62)),c-1.6,c+1.6,'gem',main,.02)
elif TOY:
    gen=who!='crassus';H=A(0,-.4,25.6);r=3.75
    T=lambda p:un(ell(p,(0,0,17.3),(4.7,3.7,4.4)),ell(p,(0,0,14.2),(4.0,3.4,2.3)),k=1.4)
    if gen:
        plateM=gold if who=='cesar' else steel;trim=steel if who=='cesar' else gold
        legs(((-2.6,.5,-.6),(2.6,-1.0,.6)));rs=lambda z:4.35+.36*(13.4-z);tunic(rs,7.2,13.6);straps(rs,8.9,13.6,.40)
        def mus(p): # the moulded chest of a general
            x=np.abs(p[:,0]);q=np.stack([x,p[:,1],p[:,2]],-1);d=T(p)-.38;d=un(d,ell(q,(1.75,-2.75,18.3),(1.95,1.25,1.5)),k=.5)
            for z in(15.9,14.5): d=un(d,ell(q,(.85,-3.25,z),(.85,.75,.66)),k=.35)
            d+=.14*np.exp(-(p[:,0]/.2)**2)*(p[:,1]<0)*(p[:,2]<19.5);return np.maximum(d,np.maximum(12.7+.045*p[:,0]**2-p[:,2]-.5*np.clip(-p[:,1]/4,0,1),p[:,2]-20.9))
        S(mus,(-6.4,-6,11.6),(6.4,5.4,21.6),'cuirass',plateM);S(lambda p:np.maximum(shell(T(p)-.42,.34),np.abs(p[:,2]-12.95-.045*p[:,0]**2+.5*np.clip(-p[:,1]/4,0,1))-.42),(-6.4,-6,11),(6.4,5.4,15.4),'edge',trim)
        S(lambda p:np.maximum(shell(T(p)-.55,.25),np.abs(p[:,2]-16.95)-.40)+.0,(-6.4,-6,15.6),(6.4,5.4,18),'sash',main if who=='cesar' else leather)
        S(lambda p:un(ell(p,(0,-4.5,16.95),(.95,.55,.75)),*[cap(p,(0,-4.5,16.8),(sg*.9,-4.75,15.0),.36,.5) for sg in(-1,1)],k=.2),(-2.4,-5.9,13.8),(2.4,-3,18.4),'knot',main if who=='cesar' else gold)
        S(lambda p:ell(p,(0,-4.15,19.0),(.95,.6,.95)),(-2,-5.4,17.6),(2,-3,20.4),'medal',trim)
        for sg in(-1,1):
            c=A(sg*4.8,0,18.9) # leather strips at the shoulder, under a rounded plate
            def ss(p): q=p-c;a=np.arctan2(q[:,1],sg*q[:,0]+.001);u=a/.46-np.round(a/.46);e=ell(p,c+A(sg*.3,0,-1.2),(2.9,3.05,3.5))+.3*np.exp(-((np.abs(u)-.5)/.13)**2);return np.maximum(np.maximum(e,-(e+.7)),np.maximum(p[:,2]-c[2]+.2,c[2]-3.3+.7*(2*u)**2-p[:,2]))*.85
            S(ss,c-4.4,c+4.4,'sleevestraps',cream);S(lambda p:np.maximum(ell(p,c,(2.9,3.1,2.4)),-(p[:,2]-18.0-.30*np.abs(p[:,0]-c[0]))*.8),c-3.6,c+3.6,'pad',plateM);S(lambda p:np.maximum(shell(ell(p,c,(2.9,3.1,2.4)),.26),np.abs(p[:,2]-18.25-.30*np.abs(p[:,0]-c[0]))-.36),c-3.8,c+3.8,'padrim',trim)
        def cp(p):
            t=np.clip((20.6-p[:,2])/18,0,1);a=np.arctan2(p[:,0]-1.6*t**1.5,p[:,1]);R=3.9+3.3*t**1.1+.45*t*np.cos(a*6+.6);d=shell(L((p[:,:2]-np.stack([1.6*t**1.5,.7+.5*t],-1))*A(.92,1))-R,.42);return np.maximum(np.maximum(d,np.abs(p[:,2]-11.9)-8.9),(np.abs(a)-1.36-.12*t)*3)*.75
        S(cp,(-10,-4,2.6),(12,12,21.4),'cape',main);S(lambda p:np.maximum(cp(p)-.14,np.abs(p[:,2]-3.75)-.50),(-10,-4,2.6),(12,12,5),'capehem',gold)
        # the cloak gathered round the neck, pinned on the right shoulder
        S(lambda p:un(cap(p,(-3.6,-1.9,21.0),(.4,-3.5,20.3),.75,.95),cap(p,(.4,-3.5,20.3),(4.2,-1.5,21.3),.95,1.05),k=.5)+.10*np.cos((p[:,2]+.28*p[:,0])*6.5),(-5.4,-5.6,18.6),(6,.6,23),'gather',main)
        S(lambda p:L(np.stack([L((p-A(0,.3,0))[:,:2]*A(1,1.05))-3.1,(p[:,2]-21.5)*.85],-1))-.95,(-5,-5,20),(5,5,23.2),'roll',main);b=A(-3.5,-2.7,21.0);S(lambda p:ell(p,b,(1.05,.7,1.05)),b-1.8,b+1.8,'brooch',gold);S(lambda p:ell(p,b+A(-.1,-.6,.05),(.5,.38,.5)),b-1.6,b+1.6,'stone',jade,.02)
        HR,EL=(A(-8.9,-3.4,22.6),(-8.0,-.8,17.4)) if who=='cesar' else (A(-5.8,-5.6,16.4),(-7.1,-1.2,14.4));HL,ELL=(A(5.6,-4.6,13.6),(7.7,-1.0,14.6)) if who=='cesar' else (A(4.2,-6.9,14.6),(7.2,-2.4,14.9))
        for sh,el,ha in((A(-5.1,-.2,18.0),A(*EL),HR),(A(5.1,-.2,18.0),A(*ELL),HL)):
            lo=np.minimum(np.minimum(sh,el),ha)-3;hi=np.maximum(np.maximum(sh,el),ha)+3;d=(ha-el)/L(ha-el);S(lambda p:un(cap(p,sh,el,1.55,1.5),cap(p,el,ha,1.5,1.1),k=.5),lo,hi,'arm',skin)
            S(lambda p:np.maximum(cap(p,el,ha,1.80,1.50),np.abs((p-ha)@d+2.5)-1.15),lo,hi,'bracer',leather);S(lambda p:np.maximum(shell(cap(p,el,ha,1.82,1.52),.2),np.abs(np.abs((p-ha)@d+2.5)-1.1)-.26),lo,hi,'bracertrim',gold)
    else:
        rs=lambda z:4.1+2.1*np.clip((14.0-z)/11.8,0,1);rb=lambda p:(L(p[:,:2]*A(1,1.10))-rs(p[:,2])-folds(p,6,.50*np.clip((13-p[:,2])/10.5,0,1)**1.1,0))*.78
        S(lambda p:band(rb(p),p[:,2],3.2,14.6),(-9,-9,2),(9,9,15),'robe',cream);S(T,(-6,-5,11.6),(6,5,22.6),'torso',cream)
        for sg in(-1,1): S(lambda p:np.maximum(ell(p,(sg*2.0,-5.3,2.7),(1.45,2.4,1.1)),2.15-p[:,2]),(sg*2-3,-9,1.8),(sg*2+3,-2,4.4),'shoes',leather)
        # the toga: over the left shoulder, under the right arm, in long slanting folds, with a purple border
        tb=lambda p:un(rb(p)-.55,T(p)-.75,k=1.2)
        slant=lambda p:p[:,2]-.95*p[:,0]*np.where(p[:,1]<1.5,1,.9);fold=lambda p:.20*np.sin((p[:,2]+.9*p[:,0])*1.0*1.9+.5*np.sin(p[:,0]*.7)) if 0 else .24*np.cos((p[:,2]-.95*p[:,0])*2.3)
        edge=lambda p:np.maximum((slant(p)-17.2)*.7,0*p[:,0]-9)
        low_=lambda p:3.1+.32*np.clip(-p[:,0]+1.0,0,9)-p[:,2]
        S(lambda p:np.maximum(np.maximum(tb(p)+fold(p),edge(p)),low_(p))*.85,(-9,-9,2.6),(9,9,23.5),'toga',main)
        S(lambda p:np.maximum(np.maximum(tb(p)+fold(p)-.16,-(tb(p)+1.)),np.abs(slant(p)-16.7)*.7-.52)*.85,(-9,-9,2.6),(9,9,23.5),'border',wine)
        S(lambda p:np.maximum(np.maximum(tb(p)+fold(p)-.16,-(tb(p)+1.)),np.abs(low_(p)+.55)-.5)*.85,(-9,-9,2.6),(9,9,7.5),'border2',wine)
        S(lambda p:un(ell(p,(4.7,0,18.9),(2.9,3.2,2.9)),cap(p,(4.9,-.2,18.0),(6.9,-1.4,13.4),2.4,2.6),k=.8)+.20*np.cos((p[:,1]*.6+p[:,0])*2.6),(1,-5,9.6),(11,4.4,23),'sleeve',main)
        S(lambda p:un(cap(p,(3.0,-3.0,20.8),(5.4,-4.0,12.5),1.0,1.3),cap(p,(5.4,-4.0,12.5),(5.6,-5.0,6.2),1.3,1.5),k=.8)+.18*np.cos(p[:,0]*3.6),(0,-8,4),(9,-1,23),'fall',main);S(lambda p:np.maximum(un(cap(p,(5.4,-4.0,12.5),(5.6,-5.0,6.2),1.3,1.5),k=1)-.14+.18*np.cos(p[:,0]*3.6),np.abs(p[:,2]-5.6)-.5),(0,-8,4),(9,-1,8),'fallhem',wine)
        HR,EL=A(-6.6,-5.8,17.4),(-7.4,-1.0,14.6);HL=A(6.4,-5.2,13.0);S(lambda p:un(ell(p,(-4.7,0,18.7),(2.3,2.6,2.3)),cap(p,(-4.9,-.2,18.0),EL,1.9,2.1),k=.8),(-11,-5,11),(-1,4,22),'sleeve2',cream)
        S(lambda p:cap(p,EL,HR,1.45,1.1),(-10,-9,11),(-3,2,20),'arm',skin);S(lambda p:cap(p,(6.9,-1.4,13.2),HL,1.45,1.15),(3,-9,9),(10,2,16),'arm',skin)
        d=(HR-A(*EL))/L(HR-A(*EL));S(lambda p:np.maximum(shell(cap(p,EL,HR,1.45,1.1),.3),np.abs((p-HR)@d+1.7)-.4),(-10,-9,11),(-3,2,20),'bangle',gold)
        S(lambda p:L(np.stack([L((p-A(0,.2,0))[:,:2]*A(1,1.05))-3.0,(p[:,2]-21.3)*.9],-1))-.6,(-5,-5,20),(5,5,23),'neckline',wine)
        # the purse of the richest man in Rome
        c=HL+A(.1,-.5,-3.3);S(lambda p:un(ell(p,c,(2.2,2.0,2.1)),cap(p,c+A(0,0,1.6),c+A(0,0,2.9),.8,1.1),k=.5)+.12*np.cos(np.arctan2(p[:,0]-c[0],p[:,1]-c[1])*8)*np.clip((p[:,2]-c[2])/2,0,1),c-3.2,c+A(3,3,4.4),'purse',leather);S(lambda p:L(np.stack([L((p-c)[:,:2])-.95,p[:,2]-c[2]-1.95],-1))-.32,c-3,c+3,'string',gold);S(lambda p:np.maximum(L((p-c-A(0,-1.9,0))[:,[0,2]])-1.0,np.abs((p-c)[:,1]+1.9)-.35),c-3,c+3,'coin',gold)
    fist(HR,1.4);fist(HL,1.4)
    def sword(H,n,*rots):
        m=mark();D=A(H[0],H[1]-.1,0);z=H[2]
        S(lambda p:np.maximum(np.maximum(np.abs((p-D)[:,0])-np.minimum(1.12-.16*np.cos(np.clip((p[:,2]-z-2)/(n-4),0,1)*2*math.pi)*-1,(z+n-p[:,2])*.60+.1),np.abs((p-D)[:,1])-.50+.28*np.abs((p-D)[:,0])),np.maximum(p[:,2]-z-n,z+1.8-p[:,2]))*.8,D+A(-2,-1.4,z+1.2),D+A(2,1.4,z+n+.6),'blade',steel,.025)
        S(lambda p:un(rnd([np.abs((p-D)[:,0])-1.9,np.abs(p[:,2]-z-1.9)-.55,np.abs((p-D)[:,1])-.8],.4),ell(p,D+A(0,0,z-2.6),(1.15,1.15,1.1)),k=.1),D+A(-3,-1.8,z-4.2),D+A(3,1.8,z+3.2),'guard',gold);S(lambda p:cap(p,D+A(0,0,z+1.8),D+A(0,0,z-2),.6,.55),D+A(-1.4,-1.4,z-3),D+A(1.4,1.4,z+2.8),'grip',cream);turn(m,H,*rots)
    if who=='cesar': sword(HR,12.6,('Y',-12),('X',8))
    if who=='pompee': sword(HL,12.2,('X',180))
    if who!='cesar': # a scroll
        S(lambda p:rnd([L((p-HR-A(0,-.2,0))[:,1:])-.95,np.abs((p-HR)[:,0])-3.0],.25),HR-A(4,2,2),HR+A(4,2,2),'scroll',cream if who=='pompee' else white)
        for sg in(-1,1): S(lambda p:rnd([L((p-HR-A(0,-.2,0))[:,1:])-.62,np.abs((p-HR)[:,0]-sg*3.3)-.45],.2),HR-A(4.6,2,2),HR+A(4.6,2,2),'scrollend',wood)
    S(lambda p:cap(p,(0,0,20),(0,-.2,23.5),2.3,2.2),(-4,-4,17),(4,4,26),'throat',skin)
    head(H,r,{'cesar':.55,'pompee':.80,'crassus':.35}[who],P_('greybrow',(.27,.25,.24),.45) if who=='crassus' else None);mouth(H,r,{'cesar':.03,'pompee':-.02,'crassus':-.03}[who])
    if who=='pompee': helmet(H,r,'long',1.25)
    else:
        bald=who=='crassus';hm=brown if not bald else P_('grey',(.36,.34,.32),.45,e=.1)
        def hair(p):
            q=(p-H)/r;ax=np.abs(q[:,0]);a=np.arctan2(q[:,0],-q[:,1])
            # short locks that leave the crown of the head and end in points on the forehead
            u=a*(13 if not bald else 11)/(2*math.pi)*1.6+.35*np.sin(q[:,2]*5);f=np.abs(u-np.round(u))*2
            d=ell(q,(0,.09,.10) if not bald else (0,.05,.03),(1.10,1.07,1.10) if not bald else (1.055,1.04,1.10))+.045*f**2
            if not bald: k=np.where(q[:,1]<-.02,(.50+.13*f**1.5+.10*np.clip(ax-.3,0,1))-q[:,2],-3);k=np.where((ax>.72)&(q[:,1]>-.55),np.minimum(k,np.maximum(-.25-q[:,2],-.12-q[:,1]-.25*np.clip(q[:,2],0,1))),k);k=np.maximum(k,-.80-q[:,2])
            else: k=np.maximum(np.maximum(q[:,2]-.48-.05*np.sin(a*9),-.42-q[:,1]+.25*np.clip(.2-q[:,2],0,1)),-.80-q[:,2])
            k=np.where(q[:,1]>-.2,np.maximum(k,-.80-q[:,2]),k);return np.maximum(d,k*.7)*r*.8
        S(hair,H-A(6,6,5),H+A(6,7,6),'hair',hm,.028)
        for sg in(-1,1): S(lambda p:cap(p,H+A(sg*.95*r,-.30*r,.30*r),H+A(sg*.95*r,-.34*r,-.22*r),.15*r,.07*r),H-A(6,6,4),H+A(6,2,4),'burn',hm)
        if bald: # lines of age
            drawn(H,r,[[(sg*.33,-.22),(sg*.42,-.34),(sg*.45,-.50)] for sg in(-1,1)],.022)
        else: # the laurel crown: pairs of leaves from the nape to the forehead
            lv=[]
            for sg in(-1,1):
                for i in range(9):
                    a=.16+i*.30;t=sg*a;z=.78-.24*(i/8);R=1.11
                    for up in(1,-1):
                        pos=H+A(math.sin(t)*R*r,-math.cos(t)*R*r+.08*r,(z+up*.085)*r);tan=A(-math.cos(t)*sg,-math.sin(t)*sg,.55*up);nrm=A(math.sin(t),-math.cos(t),.35);lv.append((pos+nrm*.12,axes(tan,nrm),(1.12,.24,.50)))
            S(lambda p:np.min([lozenge(p,c,ax,rr) for c,ax,rr in lv],0),H-A(6.5,6.5,2),H+A(6.5,6.5,6),'laurel',gold,.028)
            S(lambda p:L(np.stack([L(((p-H)[:,:2]-A(0,.08*r)))-1.11*r,(p-H)[:,2]-.66*r+.05*(p-H)[:,1]],-1))-.20,H-6,H+6,'stem',gold);S(lambda p:ell(p,H+A(0,-1.08*r,.78*r),(.6,.45,.6)),H-A(2,6,0),H+A(2,0,5),'gem',main,.02)
# ---------- ships and the stone thrower: heading +x here
def glow(n,c,k): m=P_(n,c,.4);b=m.node_tree.nodes['Principled BSDF'];b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=k;return m
def solid(f,lo,hi,res=.15): # f(p) gives [(distance, paint)]; one mesh per paint, worked out only near the surfaces
    if fast: res*=1.5
    B=8;s_=res*B;lo,hi=A(*lo),A(*hi);nb=np.ceil((hi-lo)/s_).astype(int);n=nb*B+1
    bc=np.stack(np.meshgrid(*[np.arange(k) for k in nb],indexing='ij'),-1).reshape(-1,3);C=lo+(bc+.5)*s_
    def by(p):
        D={}
        for d,m in f(p): D[m]=np.minimum(D[m],d) if m in D else d
        return D
    c=by(C);reach=s_*.87+.2;off=np.stack(np.meshgrid(*[np.arange(B+1)]*3,indexing='ij'),-1).reshape(-1,3)
    G={m:np.repeat(np.repeat(np.repeat(np.where(v<0,-1.,1.).reshape(nb),B,0),B,1),B,2).astype(np.float32) for m,v in c.items()};G={m:np.pad(g,((0,1),)*3,constant_values=1.) for m,g in G.items()}
    act=np.where(np.min([np.abs(v) for v in c.values()],0)<reach)[0]
    for i in range(0,len(act),300):
        b=bc[act[i:i+300]];ix=(b[:,None,:]*B+off[None]).reshape(-1,3);D=by(lo+ix*res)
        for m,v in D.items(): G[m][ix[:,0],ix[:,1],ix[:,2]]=v
    MAT={2:P_('rope',(.62,.50,.32),.6),9:glow('flame',(1.,.16,.0),.16),11:glow('core',(1.,.58,.0),.30),12:P_('clay',(.42,.11,.04),.5),0:main,1:gold,3:wood,4:steel,5:cream,6:P_('pole',(.06,.022,.012),.5),7:black,8:P_('stone',(.22,.21,.21),.7),10:P_('lacquer',(.30,.018,.025),.35)}
    for m,g in G.items():
        if g.min()<0<g.max():
            v,q,_,_=marching_cubes(g,0);mesh((v*res+lo)*U,q[:,::-1] if False else q,f'part{m}',MAT[m])
mn=lambda *a:np.minimum.reduce(a)

def near_(p): s=p.copy();s[:,1]=-np.abs(p[:,1]);return s
def hull(p,oar,n=3,sp=3.9,high=6.0,oy=3.6):
    out=[];x,y,z=p[:,0],p[:,1],p[:,2];s=near_(p);u=np.clip(np.abs(x)/17.5,0,1);w=5.1*np.sqrt(np.clip(1-u**2.7*.93,0,1));keel=6.2*u**4.5;top=high+.014*x*x
    hw=w*np.clip((z+1.8)/6.5,.02,1)**.45;outer=np.maximum(np.maximum((np.abs(y)-hw)*.62,z-top),np.maximum((keel-z)*.7,np.abs(x)-17.3));inn=np.maximum(np.abs(y)-(hw-.9),-(z-top+1.2))
    out.append((np.maximum(np.maximum(outer,-inn),.0-z)+.13*np.exp(-((((z-keel*.3)/1.5)%1-.5)/.10)**2),3))
    out.append((L(np.stack([np.maximum((np.abs(np.abs(y)-hw)-.25)*.62,0),z-top+.1],-1))-.58+np.maximum(np.abs(x)-17,0),10));out.append((np.maximum((np.abs(np.abs(y)-hw)-.42)*.62,np.maximum(np.abs(z-top+1.75)-.42,np.abs(x)-16.9))*.9,1))
    # stern post that curls inwards, in three feathers of gold; stem post with a gold knob; bronze ram
    out.append((un(cap(p,(-16.4,0,5.5),(-19.6,0,11.6),1.8,1.45),cap(p,(-19.6,0,11.6),(-19.5,0,15.0),1.45,1.15),k=.9),3));P=[(-19.5,15.0),(-18.6,17.4),(-16.6,18.5),(-14.6,17.9),(-13.9,16.2)];out.append((un(*[cap(p,(P[i][0],0,P[i][1]),(P[i+1][0],0,P[i+1][1]),1.15-.14*i,1.01-.14*i) for i in range(4)],ell(p,(-14.3,0,15.6),(1.05,1.05,1.05)),k=.35),1))
    out.append((rnd([np.abs((p-A(-18.9,0,10.4))@A(.90,0,.44))-1.75,np.abs((p-A(-18.9,0,10.4))@A(-.44,0,.90))-.5,np.abs(y)-1.75],.45),1))
    out.append((cap(p,(16.4,0,5.5),(18.9,0,11.6),1.65,1.1),3));out.append((ell(p,(19.2,0,12.4),(1.35,1.2,1.35)),1))
    out.append((un(*[cap(p,(16.2,0,2.0+h),(l,0,1.7+h*.9),1.0,.42) for h,l in((0,23.2),(1.35,21.8),(-1.05,21.8))],k=.25),1));out.append((rnd([np.abs(x-16.5)-.55,L(p[:,1:]-A(0,2.1))-2.3],.3),1))
    out.append((lozenge(s,(13.2,-3.45,5.3),axes((.93,.36,.12),(.36,-.93,0)),(1.55,.55,1.15)),5));out.append((lozenge(s,(13.4,-3.9,5.3),axes((.93,.36,0),(.36,-.93,0)),(.7,.5,.7)),7))
    nr=np.round((x+.2-oar[0]*.5)/sp);q=[np.concatenate([(x+.2-np.clip(nr+k,-n,n)*sp)[:,None],s[:,1:]],-1) for k in(-1,0,1)];out.append((mn(*[cap(t,(0,-4.3,oy),(oar[0],-9.6,oar[1]),.40,.55) for t in q]+[ell(t,(oar[0],-9.6,oar[1]),(.85,1.5,.55)) for t in q]),3));out.append((mn(*[L(t-A(0,-4.75,oy))-.72 for t in q]),1))
    return out,top,hw
def pennant(p,c,l=7.5,h=1.7): f=p-A(*c);wv=f[:,1]-.6*np.sin(f[:,0]*.8);return np.maximum(np.abs(wv)-.34,np.maximum(np.abs(f[:,2])-h*(1-f[:,0]/(l*1.25)),np.maximum(-f[:,0],f[:,0]-l))*.7)
def sail(p,wind,cx=1.5,cz=18.8,hh=8.3,wb=8.0):
    out=[];x,y,z=p[:,0]-cx,p[:,1],p[:,2];v=(z-cz)/hh;half=wb-.6*v;bill=np.clip(1-(y/wb)**2,0,1)*np.clip(1-v**2,0,1)**.8;sx=.9+3.3*wind*bill;d=np.maximum((np.abs(x-sx)-.42)*.7,rnd([np.abs(y)-half,np.abs(z-cz)-hh],.8)*.9);yy=y/half*wb;st=np.abs((yy+50*wb/2.5)%(wb*.8)-wb*.4)
    # broad stripes, a seam between them
    out.append((np.maximum(d,(wb*.2-st)*.8)*1.,0));out.append((np.maximum(d+.10,(st-wb*.2)*.8),5))
    for sg in(1,-1):
        e=x-sx-sg*.40;R=L(np.stack([y,z-cz-.3],-1));a=np.arctan2(y,z-cz-.3);out.append((np.maximum(np.abs(R-2.85)-.48-.20*np.cos(a*14),np.abs(e)-.42)*.7,1));out.append((ell(np.stack([y,e,z-cz-.3],-1),(0,0,0),(1.45,.85,1.45)),1))
    return out,sx
def rship(p,oar,wind):
    out,top,hw=hull(p,oar);x,y,z=p[:,0],p[:,1],p[:,2];P0=p;p=(p-A(1,0,0))@rotm('Z',-38).T+A(1,0,0) if 0 else (p-A(1,0,0))@rotm('Z',BR)+A(1,0,0);y=p[:,1];out.append((cap(p,(1.0,0,2),(1.0,0,31.5),.78,.58),6));out.append((ell(p,(1.0,0,32.0),(.95,.95,.95)),1));o,sx=sail(p,wind);out+=o
    out.append((un(cap(p,(1.9,-9.0,27.5),(1.9,9.0,27.5),.68,.68),k=.1),3));out.append((mn(L(p-A(1.9,-9.2,27.5)),L(p-A(1.9,9.2,27.5)))-.95,1));out.append((np.min([L(np.stack([L((p-A(1.9,0,27.5))[:,[0,2]])-.72,y-k],-1))-.25 for k in(-7.2,-4.8,-2.4,0,2.4,4.8,7.2)],0),2))
    p=P0;y=p[:,1];s=near_(p);out.append((mn(cap(s,(1.0,0,30.6),(-12.5,-3.6,8.2),.20),cap(s,(1.0,0,30.6),(13.5,-2.6,8.2),.20)),2));out.append((pennant(p,(1.2,0,30.0),6.5,1.5),0))
    # a low cabin at the stern, under a striped awning
    a=L(np.stack([p[:,1]/1.0,(z-8.2)*1.0],-1));out.append((np.maximum(np.maximum(np.abs(a-4.0)-.38,np.abs(x+11.0)-3.1),7.2-z)*.9,0));out.append((np.maximum(np.maximum(np.abs(a-4.1)-.5,np.abs(np.abs(x+11.0)-3.0)-.42),7.0-z)*.9,1));out.append((np.maximum(np.maximum(a-3.7,np.abs(x+11.0)-2.5),6.0-z),7))
    return out
def arm_(p,ang,load,deck=False):
    out=[]
    t=math.radians(ang);u=A(math.cos(t),0,math.sin(t));c=A(-1.5,0,7);tip=c+u*15.6;out.append((cap(p,c-u*1.5,tip,1.45,1.0),3));al=(p-c)@u;rad=L(p-c-al[:,None]*u);out.append((np.min([rnd([np.abs(al-k)-.55,rad-1.62+.02*k],.2)*.9 for k in(5.2,9.2,12.6)],0),1))
    nrm=A(u[2],0,-u[0]);b=tip+u*2.3+nrm*.3;d=L(p-b);out.append((np.maximum(np.maximum(d-3.7,2.9-d),(p-b)@nrm-.5)*.9,3));out.append((np.maximum(np.abs(d-3.35)-.62,np.abs((p-b)@nrm-.45)-.34)*.85,1));e=b+nrm*.9
    if load and not deck: q=p-e;out.append((L(q)-2.75-.18*np.sin(q[:,0]*1.7)*np.sin(q[:,1]*1.9+1)*np.sin(q[:,2]*1.8),8))
    if load and deck:
        q=p-e;out.append((ell(q,(0,0,0),(3.0,3.0,2.8)),12));out.append((L(np.stack([L(q[:,:2])-2.0,q[:,2]-2.0],-1))-.42,1));f=q.copy();f[:,0]-=.9*np.sin(f[:,2]*.9+.6)*np.clip(f[:,2]/5,0,1)
        out.append((mn(un(ell(f,(0,0,3.0),(2.5,2.4,3)),cap(f,(0,0,4),(.5,0,10.2),1.9,.3),k=1),cap(f,(-1.5,.2,3),(-2.9,0,7.4),1.1,.25),cap(f,(1.5,-.2,3),(2.7,0,6.6),1.1,.25)),9));out.append((ell(f,(.1,-1.75,3.0),(1.3,1.1,2.5)),11))
    return out
def engine(p,ang,load,wheels=True,deck=False): # the catapult: a strong frame, a twisted skein, an arm with a bowl
    out=[];x,y,z=p[:,0],p[:,1],p[:,2];s=near_(p)
    out.append((rnd([np.abs(x)-12,np.abs(np.abs(y)-4.4)-1.05,np.abs(z-6.6)-1.55],.4)+.0,0));out.append((rnd([np.abs(np.abs(x)-11.2)-1.05,np.abs(y)-5.9,np.abs(z-6.6)-1.85],.4),1));out.append((rnd([np.abs(x-6.5)-.8,np.abs(y)-4.4,np.abs(z-6.4)-.9],.25),3))
    out.append((np.min([L(s-A(k,-5.45,6.6))-.55 for k in(-8.4,-4.2,0,4.2,8.4)],0),1))
    if wheels:
        q=np.stack([np.abs(x)-7.6,np.abs(y)-6.9,z-5.6],-1);R=L(q[:,[0,2]]);h=np.abs(q[:,1]);a=np.arctan2(q[:,2],q[:,0]);w=np.abs(np.sin(a*3))*R*.34;out.append((rnd([np.abs(R-3.2)-.62,h-.85],.25),3));out.append((np.maximum(np.maximum(w-.42,R-3.1),h-.5)*.8,3));out.append((rnd([np.abs(R-3.85)-.22,h-.78],.15),4));out.append((ell(q,(0,0,0),(1.15,1.45,1.15)),1))
    out.append((mn(cap(s,(4.8,-4.2,7),(3.0,-4.2,19.4),1.25,1.1),cap(s,(10.8,-4.2,7.4),(3.4,-4.2,17),.95,.85),cap(s,(5.5,-4.2,12.2),(5.5,4.2,12.2),.01)+9),3));out.append((np.maximum(mn(cap(s,(4.8,-4.2,7),(3.0,-4.2,19.4),1.45,1.3)),np.abs(z-13.3)-.55),1))
    out.append((cap(p,(2.4,-5.0,19.8),(2.4,5.0,19.8),1.7),0));out.append((mn(ell(s,(2.4,-5.9,19.8),(1.55,1.0,1.55)),L(np.stack([L((p-A(2.4,0,19.8))[:,[0,2]])-1.72,np.abs(y)-1.9],-1))-.28),1))
    R=L((p-A(-1.5,0,7))[:,[0,2]]);out.append((np.maximum(R-2.35-.20*np.cos(y*5.2),np.abs(y)-3.3)*.8,2));out.append((rnd([np.abs(R-1.4)-1.4,np.abs(np.abs(y)-5.9)-.5],.25),1))
    return out+arm_(p,ang,load,deck)
def rcat(p,ang,load):
    q=p*A(1,1.2,1);return [(rnd([L(q[:,:2])-13.4,np.abs(p[:,2]-1.1)-1.1],.55)*.8,0),(L(np.stack([L(q[:,:2])-12.1,p[:,2]-2.2],-1))*.8-.22,1)]+engine(p,ang,load)
def rgal(p,ang,load):
    out,top,hw=hull(p,(-1.7,.3),3,3.9,6.6,2.9);x,y,z=p[:,0],p[:,1],p[:,2];s=near_(p)
    out.append((np.maximum(np.maximum(np.abs(y)-hw+.3,np.abs(x)-15),np.abs(z-6.3)-.5)*.7,3))
    k=np.clip(np.round((x-.8)/3.9),-3,3)*3.9+.8;sw=5.1*np.sqrt(np.clip(1-(np.abs(k)/17.5)**2.7*.93,0,1));q=np.stack([x-k,np.abs(y)-sw-.15,z-5.6-.012*k*k],-1) # round shields along the side
    R=L(q[:,[0,2]]);out.append((rnd([R-1.6,np.abs(q[:,1])-.35],.2)*.85,0));out.append((L(np.stack([R-1.62,q[:,1]-.1],-1))*.85-.30,1));out.append((ell(q,(0,.45,0),(.6,.5,.6)),1))
    cx=-8.6;X=np.abs(x-cx);Y=np.abs(y);gro=.13*np.exp(-((((z)/1.5)%1-.5)/.10)**2)
    out.append((rnd([X-4.1,Y-3.7,np.abs(z-11.4)-6.0],.3)+gro,3));out.append((mn(*[rnd([np.abs(X-3.9)-.55,np.abs(Y-3.5)-.55,np.abs(z-11.2)-5.8],.2)]),10));out.append((rnd([X-4.6,Y-4.2,np.abs(z-16.2)-2.1],.3),0))
    out.append((mn(rnd([X-4.95,Y-4.55,np.abs(z-13.9)-.5],.25),rnd([X-5.15,Y-4.75,np.abs(z-18.5)-.55],.25)),1))
    cr=mn(rnd([np.abs(X-3.9)-1.0,np.abs(Y-4.2)-.55,np.abs(z-20.0)-1.25],.25),rnd([X-.95,np.abs(Y-4.2)-.55,np.abs(z-20.0)-1.25],.25),rnd([np.abs(X-4.6)-.55,np.abs(Y-3.5)-1.0,np.abs(z-20.0)-1.25],.25),rnd([np.abs(X-4.6)-.55,Y-.95,np.abs(z-20.0)-1.25],.25));out.append((cr,3))
    out.append((mn(rnd([np.abs(np.abs(x-cx)-2.0)-.5,np.abs(Y-4.15)-.35,np.abs(z-16.2)-1.15],.15),rnd([np.abs(np.abs(y)-1.8)-.5,np.abs(X-4.55)-.35,np.abs(z-16.2)-1.15],.15)),7))
    dr=np.stack([x-cx,Y-3.75,z-9.2],-1);lowd=6.4-z;da=np.maximum(np.maximum(np.abs(dr[:,0]),L(np.stack([dr[:,0],np.maximum(dr[:,2]-1.3,0)],-1)))-1.35,np.abs(dr[:,1])-.3);da=np.maximum(da,lowd);out.append((da,7));out.append((np.maximum(np.maximum(np.abs(np.maximum(np.abs(dr[:,0]),L(np.stack([dr[:,0],np.maximum(dr[:,2]-1.3,0)],-1)))-1.5)-.28,np.abs(dr[:,1]-.05)-.4),6.8-z),1))
    out.append((cap(p,(cx,0,18),(cx,0,30),.5),6));out.append((ell(p,(cx,0,30.3),(.85,.85,.85)),1));out.append((pennant(p,(cx,0,27.8),8,2.0),0))
    k=.66;out+=[(d*k,m) for d,m in engine((p-A(7.0,0,2.9))/k,ang,load,False,True)];return out
BR=-42
def small(name): # loose parts: they fly about when a machine hits or breaks
    if name=='pierre': return lambda p:[(L(p)-2.9-.20*np.sin(p[:,0]*1.7)*np.sin(p[:,1]*1.9+1)*np.sin(p[:,2]*1.8),8)]
    if name=='planche': return lambda p:[(np.maximum(rnd([np.abs(p[:,0])-5.6,np.abs(p[:,1])-1,np.abs(p[:,2])-1.35],.25),np.abs(p[:,0]+p[:,2]*.9+.35*np.sin(p[:,2]*4))-4.7)+.10*np.exp(-(p[:,2]/.12)**2),3)]
    if name=='bras': return lambda p:arm_(p+A(-6.8,0,14.3),126,False)
    if name=='roue':
        def f(p): R=L(p[:,[0,2]]);h=np.abs(p[:,1]);a=np.arctan2(p[:,2],p[:,0]);w=np.abs(np.sin(a*3))*R*.34;return [(rnd([np.abs(R-3.2)-.62,h-.85],.25),3),(np.maximum(np.maximum(w-.42,R-3.1),h-.5)*.8,3),(rnd([np.abs(R-3.85)-.22,h-.78],.15),4),(ell(p,(0,0,0),(1.15,1.45,1.15)),1)]
        return f
    def f(p): # the pot is the last but four, then its rim, the flames and their heart
        t=math.radians(126);u=A(math.cos(t),0,math.sin(t));nrm=A(u[2],0,-u[0]);e=A(-1.5,0,7)+u*17.9+nrm*1.2;o=arm_(p+e+A(0,0,0 if name=='pot' else 3.0),126,True,True)[-4:];return o if name=='pot' else o[2:]
    return f
SMALL={'pierre':(72,72,7.2,0),'roue':(90,90,9.6,0),'planche':(120,60,12.6,0),'bras':(170,170,23,0),'pot':(96,139,9.4,4.0),'flamme':(96,144,7.6,2.8)}
if kind in SMALL: solid(small(kind),(-12,-5,-12),(12,5,14),.07)
OARS=(((-1.7,.6),1),((3.4,1.0),1.15),((0,.2),1.3),((-3.8,.9),1.15),((-.4,3.4),1))
if kind=='bateau': solid(lambda p:rship(p,*OARS[pose]),(-22,-12,-.3),(25,12,34))
if kind=='catapulte': solid(lambda p:rcat(p,*((126,1),(150,1),(104,1),(82,0))[pose]),(-21,-12,-.2),(15,12,32))
if kind=='galere': solid(lambda p:rgal(p,*((116,1),(140,1),(98,1),(82,0))[pose]),(-22,-12,-.3),(25,12,34))

# ---------- pictures: name, width, height, centre (x, z), span, height of the camera
VIEW={'sol':(360,264,1.6,16.5,61.2,24),'bateau':(280,272,1,13.5,52,24),'galere':(320,300,1,14,54,24),'catapulte':(260,236,-1,13,46,24)}.get(kind,(340,340,0,17.6,43,22) if 'close' not in sys.argv else (340,340,0,28,21,14))
if kind in SMALL: w,h,span,cz=SMALL[kind];VIEW=(w,h,0,cz,span,24)
w,h,cx,cz,span,tilt=VIEW;SS=float(os.environ.get('SS','1'));objs=[o for o in bpy.data.objects];studio(int(w*SS),int(h*SS),max(span,span*h/w)*U,cz*U,samples=int(os.environ.get('SA','40')),elev=tilt,turn=0,ground=kind not in SMALL)
s.camera.location.x+=cx*U;s.render.use_persistent_data=True;s.render.threads_mode='FIXED';s.render.threads=int(os.environ.get('TH','4'))
if kind not in('bateau','galere'): pass
MAIN=[m for m in bpy.data.materials if m.name in('main','dark')]
def recolour(c):
    for name,k in(('main',1),('dark',.38)):
        n=bpy.data.materials[name];q=P_('tmp',tuple(k*v for v in COLS[c]));a=[x for x in n.node_tree.nodes if x.type=='VALTORGB'];b=[x for x in q.node_tree.nodes if x.type=='VALTORGB']
        for x,y in zip(a,b):
            for e,g in zip(x.color_ramp.elements,y.color_ramp.elements): e.color=g.color
        bpy.data.materials.remove(q)
base={o.name:o.matrix_world.copy() for o in objs};os.makedirs(out,exist_ok=True)
if kind in SMALL: shoot(f'{out}/{kind}.png')
elif kind in KINGS:
    M=Matrix.Rotation(math.radians(-18),4,'Z')
    for o in objs: o.matrix_world=M@base[o.name]
    shoot(f'{out}/{kind}{"-close" if "close" in sys.argv else ""}.png')
else:
    import time
    for way in (list(map(int,os.environ['WAYS'].split(','))) if 'WAYS' in os.environ else range(8)):
        a=45*way;cos=math.cos(math.radians(a))
        if kind=='sol': a+=-15 if way==0 else 15 if way==4 else 0;M=Matrix.Rotation(math.radians(a+90),4,'Z')@(Matrix.Scale(-1,4,(1,0,0)) if cos>.1 else Matrix.Identity(4))
        else: M=Matrix.Rotation(math.radians(a),4,'Z')@(Matrix.Scale(-1,4,(0,1,0)) if cos<-.1 else Matrix.Identity(4))
        if kind in('bateau','galere'): M=M@Matrix.Translation((-1.6*U,0,0)) # its middle lies on the point
        for o in objs: o.matrix_world=M@base[o.name]
        for c in (list(map(int,os.environ['CC'].split(','))) if 'CC' in os.environ else range(4)): recolour(c);t0=time.time();shoot(f'{out}/{kind}-{c}-{pose}-{way}.png');print('FRAME',round(time.time()-t0,1),flush=True)
