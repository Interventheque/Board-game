# Board-game pieces: round, plain shapes. toy.py cao|sol out.png 1|2 [fast|save] [col=0]   1: close to the first figurines, 2: a step further
import sys;sys.path.insert(0,'/home/user/sculpt')
from kit import *
who,out,lv=sys.argv[1],sys.argv[2],int(sys.argv[3]);fast='fast' in sys.argv;more=lv==2
s=reset();U=1/3.
COL={'0':(.50,.02,.035),'1':(.03,.10,.38),'2':(.70,.64,.52)}[next((a[4:] for a in sys.argv if a.startswith('col=')),'1' if who=='cao' else '0')]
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
S(lambda p:rnd([L(p[:,:2])-7.4,np.abs(p[:,2]-1.1)-1.1],.55),(-8,-8,-.4),(8,8,2.8),'base',main)
if more: S(lambda p:L(np.stack([L(p[:,:2])-6.35,p[:,2]-2.18],-1))-.2,(-7,-7,1.7),(7,7,2.6),'lip',gold)
def head(H,r,brow=1.):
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
        a,b=A(x0+sg*.16*r,y0-1.02*r,z0+(.31-.05*brow)*r),A(x0+sg*.66*r,y0-.82*r,z0+(.42+.09*brow)*r);S(lambda p:un(cap(p,a,(a+b)/2+A(0,-.05*r,.07*r),.085*r,.10*r),cap(p,(a+b)/2+A(0,-.05*r,.07*r),b,.10*r,.045*r),k=.05*r),np.minimum(a,b)-.4*r,np.maximum(a,b)+.4*r,'brow',black,.02)
def tash(H,r,drop=.55,w=.62):
    def f(p):
        q=p-A(*H);ax=np.stack([np.abs(q[:,0]),q[:,1],q[:,2]],-1);return un(cap(ax,(.08*r,-1.10*r,-.36*r),(.40*r,-1.02*r,-.43*r),.10*r,.115*r),cap(ax,(.40*r,-1.02*r,-.43*r),(w*r,-.86*r,-(.43+drop)*r),.115*r,.035*r),k=.08*r)
    S(f,A(*H)-1.6*r,A(*H)+A(1.6*r,.2*r,.2*r),'tash',black,.022)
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
if who=='sol':
    # --- legs and boots, feet apart, one forward
    for x,y,t in((-2.5,.7,-.5),(2.5,-1.3,.5)):
        S(lambda p:np.maximum(un(cap(p,(x,y,3.4),(x*.72,y*.4,6.8),1.35,1.65),ell(p,(x+t*.6,y-1.2,2.75),(1.5,2.3,1.05)),k=.7),2.15-p[:,2]),(x-3,y-4.2,1.8),(x+3,y+2.6,7.5),'boot',black)
        S(lambda p:cap(p,(x*.80,y*.55,6),(x*.5,y*.2,9),1.75,1.9),(x-3,y-3,4.6),(x+3,y+3,10),'leg',cream)
    n=7 if not more else 6
    rs=lambda z:4.35+.42*(12.6-z)
    sk=lambda p:(L(p[:,:2]*A(1,1.12))-rs(p[:,2])-folds(p,n,.16+.05*(12.6-p[:,2]) if not more else .12+.085*(12.6-p[:,2]),.4))*.8
    S(lambda p:np.maximum(band(sk(p),p[:,2],6.6,12.8),-np.maximum(sk(p)+.75,p[:,2]-9)),(-8,-8,6),(8,8,13.4),'skirt',main)
    S(lambda p:band(shell(sk(p)-.05,.2),p[:,2],6.75,7.75),(-8,-8,6),(8,8,8.2),'hem',gold)
    # armour skirt: broad plates, all of a piece
    def tas(p): a=an(p);u=a/.62-np.round(a/.62);d=(L(p[:,:2]*A(1,1.12))-rs(p[:,2])-.45)*.8+.32*np.exp(-((np.abs(u)-.5)/.10)**2);return np.maximum(np.maximum(d,np.abs(p[:,2]-10.7)-1.75-.35*np.cos(u*2*np.pi)*.5),-(d+1.0))
    S(tas,(-7,-7,8),(7,7,13.2),'tasset',steel)
    T=lambda p:un(ell(p,(0,0,16.3),(4.5,3.7,4.3)),ell(p,(0,0,13.1),(4.0,3.45,2.2)),k=1.4)
    def cu(p):
        z=(p[:,2]-12.2)/1.55;d=T(p)-.12+.20*np.exp(-((z-np.round(z))/.09)**2)
        if more: u=an(p)*4.2/1.75+.5*(np.floor(z-.5)%2);d+=.13*np.exp(-((u-np.round(u))/.08)**2)-.0
        return d
    S(cu,(-6,-5.2,11.6),(6,5.2,21.4),'cuirass',steel)
    S(lambda p:rnd([L(p[:,:2]*A(1,1.13))-4.55,np.abs(p[:,2]-12.7)-.75],.35),(-6,-6,11.4),(6,6,14),'belt',wood)
    S(lambda p:ell(p,(0,-4.15,12.7),(1.15,.6,1.15)),(-2,-5.4,11),(2,-3,14.4),'buckle',gold)
    for sg in(-1,1):
        c=A(sg*4.6,0,18.3);S(lambda p:np.maximum(ell(p,c,(2.7,2.9,2.7)),-(p[:,2]-16.9-.35*np.abs(p[:,0]-c[0]))*.8),c-3.4,c+3.4,'pad',steel);S(lambda p:np.maximum(shell(ell(p,c,(2.75,2.95,2.75)),.24),np.abs(p[:,2]-17.2-.35*np.abs(p[:,0]-c[0]))-.42),c-3.6,c+3.6,'padrim',gold)
        if more: S(lambda p:np.maximum(ell(p,c+A(0,0,.45),(2.35,2.55,2.7)),-(p[:,2]-18.4-.3*np.abs(p[:,0]-c[0]))*.8),c-3.4,c+3.8,'pad2',steel)
    HR=A(-7.4,-4.4,15.6);arm((-4.9,-.3,17.2),(-7.3,-.9,13.8),HR,1.65,1.6,1.55,main,gold);fist(HR,1.35)
    arm((4.9,-.3,17.2),(6.6,-2.2,14.0),(4.4,-5.2,14.4),1.65,1.6,1.5,main,gold)
    S(lambda p:L(np.stack([L((p-A(0,-.1,0))[:,:2]*A(1,1.05))-2.9,(p[:,2]-20.3)*.9],-1))-1.05,(-5,-5,18.6),(5,5,22),'scarf',main if not more else dark)
    # --- the ji
    m0=mark()
    top=29.8;X=A(HR[0],HR[1]-.15,0);S(lambda p:cap(p,X+A(0,0,2.4),X+A(0,0,top),.44,.44),X+A(-1,-1,1.6),X+A(1,1,top+1),'shaft',wood)
    S(lambda p:np.maximum(np.abs((p-X)[:,0])*1.0-1.05*np.clip((top+5.2-p[:,2])/3.6,0,1)*np.clip((p[:,2]-top+.2)/1.0,.35,1),np.maximum(np.abs((p-X)[:,1])-.36*np.clip((top+5.4-p[:,2])/3,.2,1),np.maximum(top-p[:,2],p[:,2]-top-5.2)))*.75,X+A(-1.8,-1,top-1),X+A(1.8,1,top+6),'tip',steel,.025)
    def moon(p): q=p-X-A(-1.6,0,top+.4);return np.maximum(np.maximum(L(q[:,[0,2]]-A(0,0))-2.7,2.55-L(q[:,[0,2]]-A(1.55,0))),np.abs(q[:,1])-.32)*.85
    S(moon,X+A(-5,-1,top-3),X+A(1.8,1,top+4),'moon',steel,.025);S(lambda p:cap(p,X+A(-2.2,0,top+.4),X+A(.4,0,top+.4),.34,.34),X+A(-3.4,-1,top-.6),X+A(1.4,1,top+1.4),'bar',gold)
    S(lambda p:un(ell(p,X+A(0,0,top-1),(.95,.95,.8)),cap(p,X+A(0,0,top-1.6),X+A(0,0,top-3.2),.75,1.15)+.10*np.cos(np.arctan2((p-X)[:,1],(p-X)[:,0])*7),k=.2),X+A(-2,-2,top-5),X+A(2,2,top+.4),'tassel',main,.025)
    if more: turn(m0,HR,('Y',-9),('X',4))
    # --- shield
    C=A(3.7,-6.4,11.6) if not more else A(4.9,-6.0,11.0);Rm=rotm('Z',10 if not more else 20)@rotm('X',-5)
    def sq(p): q=(p-C)@Rm;q=q.copy();q[:,1]+=-.045*q[:,0]**2;return q
    out2=lambda q:rnd([np.abs(q[:,0])-(4.1 if not more else 4.0-.5*np.cos(np.clip(q[:,2]/6.6,-1,1)*np.pi)),np.abs(q[:,2])-6.5+(.0 if not more else .045*q[:,0]**2)],1.3)
    lo,hi=C-A(6,4,8.5),C+A(6,4,8.5)
    S(lambda p:(lambda q:np.maximum(out2(q),np.abs(q[:,1])-.42)*.8)(sq(p)),lo,hi,'shield',main);S(lambda p:(lambda q:L(np.stack([out2(q)+.12,q[:,1]],-1))-.55)(sq(p))*.8,lo,hi,'rim',gold)
    def plum(q): return np.min([L((q[:,[0,2]]-A(math.sin(a),math.cos(a))*1.35))-1.12 for a in np.arange(5)*2*math.pi/5],0)
    S(lambda p:(lambda q:np.maximum(plum(q),np.abs(q[:,1]+.35)-.36)*.85)(sq(p)),lo,hi,'plum',cream);S(lambda p:ell(sq(p),(0,-.75,0),(.85,.5,.85)),lo,hi,'boss',gold)
    # --- head and helmet
    m0=mark();H=A(0,-.3,24.2);r=3.5;head(H,r,.75);tash(H,r,.42,.60)
    e=lambda p,k=0:ell(p,H+A(0,.15,.55),(r*1.17+k,r*1.17+k,r*1.22+k))
    S(lambda p:np.maximum(e(p)-.05*np.cos(np.arctan2((p-H)[:,0],(p-H)[:,1])*8),H[2]+1.75-p[:,2]),H-6,H+7,'helm',steel)
    S(lambda p:np.maximum(shell(e(p),.36),np.abs(p[:,2]-H[2]-1.95)-.5),H-6,H+6,'helmband',gold)
    def neck(p): q=p-H;z=q[:,2];return np.maximum(np.maximum(np.maximum(shell(L(q[:,:2]-A(0,.15))-r*1.13-.18*np.clip(1-z,0,9)**1.15*.55,.36),np.abs(z+1.0)-2.6),(1.02-np.abs(an(q)))*3.2)+0,-99)*.8+(.14*np.exp(-(((z+.9)/1.35-np.round((z+.9)/1.35))/.10)**2) if 1 else 0)
    S(neck,H-A(8,8,5),H+A(8,8,3),'neck',steel)
    S(lambda p:un(cap(p,H+A(0,.1,4.6),H+A(0,.1,5.7),.95,.5),k=.1),H+A(-2,-2,3),H+A(2,2,7),'knob',gold)
    a,b,c,d=[H+A(*v) for v in((0,.1,5.6),(0,.5,7.9),(0,3.3,8.3),(0,5.6,5.4))]
    S(lambda p:un(cap(p,a,b,.55,1.15),cap(p,b,c,1.15,1.35),cap(p,c,d,1.35,.35),k=1.0)+(.13 if not more else .2)*np.cos((p[:,0]-H[0])*4.4),H+A(-3,-2,4.4),H+A(3,8,11),'plume',main)
    if more:
        turn(m0,(0,0,21),('Z',-20),('Y',3))
        # scarf knotted at the side, its end in the wind
        S(lambda p:un(ell(p,(3.0,-2.6,20.4),(1.0,.9,.9)),cap(p,(3.2,-2.2,20.2),(5.6,1.8,21.0),.5,.9),cap(p,(5.6,1.8,21.0),(8.4,4.6,19.4),.9,1.0),cap(p,(8.4,4.6,19.4),(10.6,5.6,20.6),1.0,.45),k=.9),(1,-5,17),(13,8,23),'tail',main)
    studio(*((420,520) if fast else (900,1100)),15.2,5.5,samples=20 if fast else 40)
else:
    # --- robe: broad folds that open towards the ground
    rs=lambda z:4.1+2.35*np.clip((14.0-z)/11.8,0,1)**(1.0 if not more else 1.15)
    nf,amp=(5,.62) if not more else (6,.85)
    rb=lambda p:(L(p[:,:2]*A(1,1.10))-rs(p[:,2])-folds(p,nf,amp*np.clip((13-p[:,2])/10.5,0,1)**1.1,math.pi if nf%2 else 0))*.78
    S(lambda p:band(rb(p),p[:,2],2.5,14.6),(-9,-9,2),(9,9,15),'robe',main);S(lambda p:band(shell(rb(p)-.04,.22),p[:,2],2.6,3.9),(-9,-9,2),(9,9,4.6),'hem',gold)
    S(lambda p:np.maximum(ell(p,(0,-5.6 if not more else -6.0,2.7),(3.2,2.2,1.0)),2.15-p[:,2])-0+np.maximum(0,.55-np.abs(p[:,0]))*.8,(-4,-9,1.8),(4,-3,4.4),'shoes',black)
    S(lambda p:np.maximum(np.maximum(shell(rb(p)-.12,.26),np.abs(p[:,0])-1.35-.06*(14-p[:,2])),np.maximum(np.maximum(4.7-p[:,2],p[:,2]-13),p[:,1])),(-4,-9,4),(4,0,14),'panel',dark if not more else wine)
    if more: S(lambda p:np.maximum(np.maximum(shell(rb(p)-.2,.26),np.abs(np.abs(p[:,0])-1.35-.06*(14-p[:,2]))-.2),np.maximum(np.maximum(4.6-p[:,2],p[:,2]-13),p[:,1])),(-4,-9,4),(4,0,14),'piping',gold)
    T=lambda p:un(ell(p,(0,0,17.3),(4.7,3.7,4.4)),ell(p,(0,0,14.2),(4.0,3.4,2.3)),k=1.4)
    S(T,(-6,-5,11.6),(6,5,22.6),'torso',main)
    def cu(p):
        z=(p[:,2]-13.6)/1.6;d=T(p)-.42+.20*np.exp(-((z-np.round(z))/.09)**2)
        if more: u=an(p)*4.2/1.8+.5*(np.floor(z-.5)%2);d+=.13*np.exp(-((u-np.round(u))/.08)**2)
        return np.maximum(d,rnd([np.abs(an(p))*4-4.6,np.abs(p[:,2]-17.0)-3.0],1.2)*.8)
    S(cu,(-6,-6,12.6),(6,2,21.4),'cuirass',steel);S(lambda p:ell(p,(0,-4.35,17.7),(1.35,.55,1.35)),(-2,-5.6,16),(2,-3,19.6),'mirror',gold)
    S(lambda p:rnd([L(p[:,:2]*A(1,1.13))-4.55,np.abs(p[:,2]-13.4)-.85],.35),(-6,-6,12),(6,6,15),'belt',gold if not more else black)
    S(lambda p:ell(p,(0,-4.2,13.4),(1.2,.65,1.2)),(-2,-5.6,11.6),(2,-3,15.2),'buckle',jade if not more else gold)
    if more: S(lambda p:ell(p,(0,-4.7,13.4),(.62,.4,.62)),(-1.2,-5.6,12.4),(1.2,-4,14.4),'stone',jade,.02)
    for sg in(-1,1):
        c=A(sg*4.8,0,19.0);S(lambda p:np.maximum(ell(p,c,(2.9,3.1,2.4)),-(p[:,2]-17.5-.30*np.abs(p[:,0]-c[0]))*.8),c-3.6,c+3.6,'pad',gold)
        if more: S(lambda p:np.maximum(ell(p,c+A(-sg*.2,0,.5),(2.4,2.6,2.35)),-(p[:,2]-19.0-.25*np.abs(p[:,0]-c[0]))*.8),c-3.6,c+3.6,'pad2',gold)
    # --- cape, thrown to one side
    def cp(p):
        t=np.clip((20.6-p[:,2])/18,0,1);a=np.arctan2(p[:,0]-1.6*t**1.5,p[:,1]);R=3.9+3.6*t**1.1+(.45 if not more else .62)*t*np.cos(a*(6 if not more else 7)+.6);d=shell(L((p[:,:2]-np.stack([1.6*t**1.5,.7+.5*t],-1))*A(.92,1))-R,.42)
        return np.maximum(np.maximum(d,np.abs(p[:,2]-11.6)-8.9),(np.abs(a)-1.36-.12*t)*3)*.75
    S(cp,(-10,-4,2.3),(12,12,21.2),'cape',wine);S(lambda p:np.maximum(cp(p)-.14,np.abs(p[:,2]-3.55)-.55),(-10,-4,2.3),(12,12,4.8),'capehem',gold)
    S(lambda p:un(cap(p,(-4,-1.6,20.6),(0,-3.9,19.6),.5,.5),cap(p,(0,-3.9,19.6),(4,-1.6,20.6),.5,.5),k=.3),(-5.4,-5.4,18.6),(5.4,.4,21.6),'cord',gold)
    # --- right arm: an order given, or a scroll; left hand on the sword that stands before him
    if more: HR=A(-8.6,-6.6,18.6);EL=(-7.6,-1.2,15.6)
    else: HR=A(-5.8,-5.6,16.4);EL=(-7.1,-1.2,14.4)
    arm((-4.9,-.2,18.0),EL,HR,1.8,2.0,2.35 if not more else 2.6,main,gold)
    if more:
        S(lambda p:un(ell(p,HR,(1.2,1.35,.95)),*[cap(p,HR+A(x,-.9,.0),HR+A(x*1.15,-2.7+abs(x)*.5,.25-.1*abs(x)),.36,.30) for x in(-.8,-.27,.27,.8)],cap(p,HR+A(.9,-.2,.1),HR+A(1.7,-1.2,.9),.38,.3),k=.18),HR-A(3,4,2),HR+A(3,2,2.4),'hand',skin,.022)
    else:
        fist(HR,1.4);S(lambda p:un(rnd([L((p-HR-A(0,-.2,0))[:,1:])-.95,np.abs((p-HR)[:,0])-3.0],.25),k=.1),HR-A(4,2,2),HR+A(4,2,2),'scroll',cream);
        for sg in(-1,1): S(lambda p:rnd([L((p-HR-A(0,-.2,0))[:,1:])-.62,np.abs((p-HR)[:,0]-sg*3.3)-.45],.2),HR-A(4.6,2,2),HR+A(4.6,2,2),'scrollend',wood)
    HL=A(4.2,-6.9,14.6);arm((4.9,-.2,18.0),(7.2,-2.4,14.9),HL+A(.3,.2,.3),1.8,2.0,2.3,main,gold);fist(HL,1.4)
    D=A(4.2,-7.1,0);zb=2.4;S(lambda p:np.maximum(np.maximum(np.abs((p-D)[:,0])-np.minimum(.95,(p[:,2]-zb)*.55+.1),np.abs((p-D)[:,1])-.42+.22*np.abs((p-D)[:,0])),np.maximum(zb-p[:,2],p[:,2]-12))*.8,D+A(-2,-1.4,1.6),D+A(2,1.4,12.6),'blade',steel,.025)
    S(lambda p:un(rnd([np.abs((p-D)[:,0])-2.0,np.abs(p[:,2]-12.3)-.5,np.abs((p-D)[:,1])-.7],.3),ell(p,D+A(0,0,16.9),(1.0,1.0,1.0)),k=.1),D+A(-3,-1.8,11.2),D+A(3,1.8,18.4),'guard',gold);S(lambda p:cap(p,D+A(0,0,12.4),D+A(0,0,16.4),.6,.55),D+A(-1.4,-1.4,11.6),D+A(1.4,1.4,17.4),'grip',wine)
    # --- collar and head
    S(lambda p:un(cap(p,(-2.6,-1.6,22.0),(.4,-3.75,19.6),.62,.62),cap(p,(2.6,-1.6,22.0),(-.4,-3.75,19.6),.62,.62),k=.12),(-4,-5,18.4),(4,0,23.2),'collar',cream)
    m0=mark();H=A(0,-.4,25.6);r=3.75;head(H,r,.85);tash(H,r,.55,.52)
    # beard: one block, three locks
    def beard(p): q=p-H;t=np.clip((-.62*r-q[:,2])/(1.25*r),0,1);w=.62*r*(1-t)**.75+.05*r;return un(np.maximum(L(np.stack([q[:,0]/w,(q[:,1]+(.70+.12*t)*r)/(.36*r*(1-.55*t))],-1))-1,np.maximum(-.62*r-0*t+q[:,2]*1+.0,-(q[:,2]+1.95*r))/(.3*r))*.3*r*.8+.10*np.cos(q[:,0]*(3.0 if not more else 4.3)),k=.1)
    S(beard,H-A(1.2*r,1.7*r,2.2*r),H+A(1.2*r,.2*r,-.4*r),'beard',black,.025)
    S(lambda p:np.maximum(un(ell(p-H,(0,.16*r,.12*r),(1.07*r,1.0*r,1.06*r)),k=.1),np.maximum((-(p-H)[:,1]-.18*r+.35*np.clip((p-H)[:,2],0,9)),-(p-H)[:,2]-.55*r)),H-A(6,6,4),H+A(6,6,6),'hair',black)
    for sg in(-1,1): S(lambda p:cap(p,H+A(sg*.95*r,-.38*r,.45*r),H+A(sg*.80*r,-.55*r,-.55*r),.13*r,.06*r),H-A(6,6,4),H+A(6,2,4),'side',black)
    bandz=H[2]+.62*r;S(lambda p:rnd([L((p-H)[:,:2]*A(1,1.0)-A(0,.12*r))-1.10*r,np.abs(p[:,2]-bandz)-.62],.3),H-A(6,6,0),H+A(6,6,5),'band',gold)
    # hat of a minister: a high block, taller behind
    def hat(p):
        q=p-H-A(0,.22*r,0);z=q[:,2]-.62*r;t=np.clip(z/(1.9*r),0,1);top_=(1.15+.62*q[:,1]/r)*r if not more else (1.20+.55*q[:,1]/r)*r
        d=rnd([L(np.stack([q[:,0]/(1-.10*t),q[:,1]],-1))-1.0*r,z-top_],.9);d=np.maximum(d,-z)
        return d*.8
    S(hat,H-A(6,6,0),H+A(6,6.5,10),'hat',black)
    S(lambda p:un(cap(p,H+A(-1.65*r,.25*r,1.25*r),H+A(1.65*r,.25*r,1.25*r),.13*r*.9,.13*r*.9),ell(p,H+A(-1.65*r,.25*r,1.25*r),(.24*r,.24*r,.24*r)),ell(p,H+A(1.65*r,.25*r,1.25*r),(.24*r,.24*r,.24*r)),k=.1),H-A(8,3,0),H+A(8,4,7),'pin',gold)
    S(lambda p:ell(p,H+A(0,-1.0*r,.72*r),(.34*r,.2*r,.38*r)),H-A(3,6,0),H+A(3,0,5),'badge',main if not more else gold)
    if more: S(lambda p:ell(p,H+A(0,-1.17*r,.72*r),(.16*r,.1*r,.2*r)),H-A(2,6,0),H+A(2,0,5),'gem',jade,.02);turn(m0,(0,0,22),('Z',-14),('X',2))
    studio(*((420,520) if fast else (900,1100)),15.2,5.7,samples=20 if fast else 40)
if 'save' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=out.replace('.png','.blend'))
shoot(out)
