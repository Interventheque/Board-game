# The leaders (wu, wei, shu, jin) : python3 kings.py wu 0 folder, then sheets.py folder game_folder chefs
# The Dynastie pieces in the style Jay chose. python pieces.py kind pose outdir [test]   needs bpy and scikit-image
#   kind: sol (poses 0..5), wei|shu|wu, bateau (0..4), galere (0..3), catapulte (0..3)
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
kind,pose,out=sys.argv[1],int(sys.argv[2]),sys.argv[3];test='test' in sys.argv;fast=test;more=False
who='sol' if kind=='sol' else kind;COLS=[(.50,.02,.035),(.03,.10,.38),(.70,.64,.52),eval(os.environ.get('COL4','(.015,.20,.075)'))];TOY=kind in('sol','wei','shu','wu','jin')
s=reset();U=1/3.
COL=COLS[{'wei':1,'shu':2,'jin':3}.get(who,0)]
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
if who=='sol':
    # --- legs and boots, feet apart, one forward
    for x,y,t in[((-2.5,.7,-.5),(2.5,-1.3,.5)),((-2.2,-3.0,-.2),(2.2,3.6,.2)),((-2.2,3.6,-.2),(2.2,-3.0,.2)),((-2.7,2.8,-.4),(2.5,-2.4,.4)),((-2.7,3.0,-.4),(2.5,-2.8,.4)),((-2.8,3.9,-.4),(2.5,-3.6,.4))][pose]:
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
    HR,EL=[(A(-7.4,-4.4,15.6),(-7.3,-.9,13.8)),(A(-6.4,4.2,19.4),(-7.6,5.6,15.8)),(A(-6.3,-3.6,19.2),(-7.6,1.6,16.2)),(A(-4.6,-8.6,19.0),(-6.8,-4.0,17.2))][max(0,pose-2)];level=pose>2;arm((-4.9,-.3,17.2),EL,HR,1.65,1.6,1.55,main,gold);fist(HR,1.35)
    arm((4.9,-.3,17.2),(6.6,-2.2,14.0),(4.4,-5.2,14.4),1.65,1.6,1.5,main,gold)
    S(lambda p:L(np.stack([L((p-A(0,-.1,0))[:,:2]*A(1,1.05))-2.9,(p[:,2]-20.3)*.9],-1))-1.05,(-5,-5,18.6),(5,5,22),'scarf',main if not more else dark)
    # --- the ji
    m0=mark()
    top=29.8 if not level else HR[2]+13.8;foot=2.4 if not level else HR[2]-10.5
    X=A(HR[0],HR[1]-.15,0);S(lambda p:cap(p,X+A(0,0,foot),X+A(0,0,top),.44,.44),X+A(-1,-1,foot-1),X+A(1,1,top+1),'shaft',wood)
    S(lambda p:np.maximum(np.abs((p-X)[:,0])*1.0-1.05*np.clip((top+5.2-p[:,2])/3.6,0,1)*np.clip((p[:,2]-top+.2)/1.0,.35,1),np.maximum(np.abs((p-X)[:,1])-.36*np.clip((top+5.4-p[:,2])/3,.2,1),np.maximum(top-p[:,2],p[:,2]-top-5.2)))*.75,X+A(-1.8,-1,top-1),X+A(1.8,1,top+6),'tip',steel,.025)
    def moon(p): q=p-X-A(-1.6,0,top+.4);return np.maximum(np.maximum(L(q[:,[0,2]]-A(0,0))-2.7,2.55-L(q[:,[0,2]]-A(1.55,0))),np.abs(q[:,1])-.32)*.85
    S(moon,X+A(-5,-1,top-3),X+A(1.8,1,top+4),'moon',steel,.025);S(lambda p:cap(p,X+A(-2.2,0,top+.4),X+A(.4,0,top+.4),.34,.34),X+A(-3.4,-1,top-.6),X+A(1.4,1,top+1.4),'bar',gold)
    S(lambda p:un(ell(p,X+A(0,0,top-1),(.95,.95,.8)),cap(p,X+A(0,0,top-1.6),X+A(0,0,top-3.2),.75,1.15)+.10*np.cos(np.arctan2((p-X)[:,1],(p-X)[:,0])*7),k=.2),X+A(-2,-2,top-5),X+A(2,2,top+.4),'tassel',main,.025)
    if level: turn(m0,HR,('X',90),('Z',90))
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
elif TOY:
    # --- robe: broad folds that open towards the ground
    rs=lambda z:4.1+2.35*np.clip((14.0-z)/11.8,0,1)**(1.0 if not more else 1.15)
    nf,amp=(5,.62) if not more else (6,.85)
    rb=lambda p:(L(p[:,:2]*A(1,1.10))-rs(p[:,2])-folds(p,nf,amp*np.clip((13-p[:,2])/10.5,0,1)**1.1,math.pi if nf%2 else 0))*.78
    S(lambda p:band(rb(p),p[:,2],2.5,14.6),(-9,-9,2),(9,9,15),'robe',main);S(lambda p:band(shell(rb(p)-.04,.22),p[:,2],2.6,3.9),(-9,-9,2),(9,9,4.6),'hem',gold)
    S(lambda p:np.maximum(ell(p,(0,-5.6 if not more else -6.0,2.7),(3.2,2.2,1.0)),2.15-p[:,2])-0+np.maximum(0,.55-np.abs(p[:,0]))*.8,(-4,-9,1.8),(4,-3,4.4),'shoes',black)
    S(lambda p:np.maximum(np.maximum(shell(rb(p)-.12,.26),np.abs(p[:,0])-1.35-.06*(14-p[:,2])),np.maximum(np.maximum(4.7-p[:,2],p[:,2]-13),p[:,1])),(-4,-9,4),(4,0,14),'panel',{'wei':dark,'shu':wine,'wu':cream,'jin':wine}[who])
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
    S(cp,(-10,-4,2.3),(12,12,21.2),'cape',{'wei':wine,'shu':wine,'wu':dark,'jin':dark}[who]);S(lambda p:np.maximum(cp(p)-.14,np.abs(p[:,2]-3.55)-.55),(-10,-4,2.3),(12,12,4.8),'capehem',gold)
    S(lambda p:un(cap(p,(-4,-1.6,20.6),(0,-3.9,19.6),.5,.5),cap(p,(0,-3.9,19.6),(4,-1.6,20.6),.5,.5),k=.3),(-5.4,-5.4,18.6),(5.4,.4,21.6),'cord',gold)
    # --- right arm: an order given, or a scroll; left hand on the sword that stands before him
    if more: HR=A(-8.6,-6.6,18.6);EL=(-7.6,-1.2,15.6)
    else: HR,EL=(A(-5.8,-5.6,16.4),(-7.1,-1.2,14.4)) if who=='wei' else (A(-8.9,-3.4,22.6),(-8.0,-.8,17.4))
    arm((-4.9,-.2,18.0),EL,HR,1.8,2.0,2.35 if not more else 2.6,main,gold)
    if more:
        S(lambda p:un(ell(p,HR,(1.2,1.35,.95)),*[cap(p,HR+A(x,-.9,.0),HR+A(x*1.15,-2.7+abs(x)*.5,.25-.1*abs(x)),.36,.30) for x in(-.8,-.27,.27,.8)],cap(p,HR+A(.9,-.2,.1),HR+A(1.7,-1.2,.9),.38,.3),k=.18),HR-A(3,4,2),HR+A(3,2,2.4),'hand',skin,.022)
    else:
        fist(HR,1.4)
        if who=='wei': S(lambda p:un(rnd([L((p-HR-A(0,-.2,0))[:,1:])-.95,np.abs((p-HR)[:,0])-3.0],.25),k=.1),HR-A(4,2,2),HR+A(4,2,2),'scroll',cream);
        for sg in(-1,1) if who=='wei' else (): S(lambda p:rnd([L((p-HR-A(0,-.2,0))[:,1:])-.62,np.abs((p-HR)[:,0]-sg*3.3)-.45],.2),HR-A(4.6,2,2),HR+A(4.6,2,2),'scrollend',wood)
    HL,ELL=(A(4.2,-6.9,14.6),(7.2,-2.4,14.9)) if who=='wei' else (A(8.6,-4.4,15.0),(7.9,-.8,14.2)) if who=='shu' else (A(5.6,-5.0,13.8),(7.6,-1.2,14.6))
    arm((4.9,-.2,18.0),ELL,HL+A(.3,.2,.3)*(who=='wei'),1.8,2.0,2.3,main,gold);fist(HL,1.4)
    def sword(H,n,*rots): # hilt in the hand, blade upwards, then turned
        m=mark();D=A(H[0],H[1]-.1,0);z=H[2]
        S(lambda p:np.maximum(np.maximum(np.abs((p-D)[:,0])-np.minimum(.95,(z+n-p[:,2])*.55+.1),np.abs((p-D)[:,1])-.42+.22*np.abs((p-D)[:,0])),np.maximum(p[:,2]-z-n,z+1.8-p[:,2]))*.8,D+A(-2,-1.4,z+1.2),D+A(2,1.4,z+n+.6),'blade',steel,.025)
        S(lambda p:un(rnd([np.abs((p-D)[:,0])-2.0,np.abs(p[:,2]-z-1.9)-.5,np.abs((p-D)[:,1])-.7],.3),ell(p,D+A(0,0,z-2.5),(1,1,1)),k=.1),D+A(-3,-1.8,z-4),D+A(3,1.8,z+3.2),'guard',gold);S(lambda p:cap(p,D+A(0,0,z+1.8),D+A(0,0,z-2),.6,.55),D+A(-1.4,-1.4,z-3),D+A(1.4,1.4,z+2.8),'grip',wine)
        turn(m,H,*rots)
    if who=='wei': sword(HL,12.4,('X',180))
    elif who=='jin': # a command banner instead of a sword
        m=mark();X=A(HR[0],HR[1]-.1,0);top=34.5;S(lambda p:cap(p,X+A(0,0,12.5),X+A(0,0,top),.42,.42),X+A(-1,-1,11),X+A(1,1,top+1),'pole',wood);S(lambda p:un(ell(p,X+A(0,0,top+.6),(.8,.8,1.5)),ell(p,X+A(0,0,top-.9),(1.0,1.0,.5)),k=.2),X+A(-2,-2,top-2),X+A(2,2,top+3),'tip',gold)
        def flag(p,t=.26): q=p-X;u=-q[:,0];wave=.55*np.sin(u*.75+.4)*np.clip(u/3,0,1);return np.maximum(np.abs(q[:,1]-wave)-t,rnd([np.abs(u-3.5)-3.5,np.abs(q[:,2]-top+4.9+.10*u)-3.2-.0*u],.3))*.75
        S(flag,X+A(-8,-2,top-10),X+A(1,2,top),'flag',main,.025);S(lambda p:np.maximum(flag(p,.36),-np.maximum(np.abs(-(p-X)[:,0]-3.5)-2.95,np.abs((p-X)[:,2]-top+4.9-.10*(p-X)[:,0])-2.65)),X+A(-8,-2,top-10),X+A(1,2,top),'flagrim',gold,.025)
        S(lambda p:np.maximum(flag(p,.40),(np.abs((p-X)[:,0]+3.5)+np.abs((p-X)[:,2]-top+4.9+.35)*.8-1.75)*.7),X+A(-8,-2,top-10),X+A(1,2,top),'flagmark',gold,.025);turn(m,HR,('Y',-7),('X',6))
    else: sword(HR,13.5,('Y',-12),('X',8))
    if who=='shu': sword(HL,13.5,('Y',28),('X',14))
    # --- collar and head
    S(lambda p:un(cap(p,(-2.6,-1.6,22.0),(.4,-3.75,19.6),.62,.62),cap(p,(2.6,-1.6,22.0),(-.4,-3.75,19.6),.62,.62),k=.12),(-4,-5,18.4),(4,0,23.2),'collar',cream)
    m0=mark();H=A(0,-.4,25.6);r=3.75;head(H,r,{'wei':.85,'shu':-1.15,'wu':.55,'jin':.95}[who]);hairy=P_('auburn',(.16,.035,.015),.42,e=.06) if who=='wu' else P_('silver',(.30,.29,.28),.45,e=.1) if who=='jin' else black;tash(H,r,{'wei':.55,'shu':.34,'wu':.30,'jin':.75}[who],{'wei':.52,'shu':.50,'wu':.60,'jin':.58}[who],hairy)
    # beard: one block, three locks
    BL,BW={'wei':(1.30,.50),'shu':(.70,.34),'wu':(.95,.64),'jin':(1.75,.56)}[who]
    def beard(p): q=p-H;t=np.clip((-.62*r-q[:,2])/(BL*r),0,1);w=BW*r*(1-t)**.75+.05*r;return un(np.maximum(L(np.stack([q[:,0]/w,(q[:,1]+(.70+.12*t)*r)/(.36*r*(1-.55*t))],-1))-1,np.maximum(-.62*r-0*t+q[:,2]*1+.0,-(q[:,2]+(.7+BL)*r))/(.3*r))*.3*r*.8+.10*np.cos(q[:,0]*(3.0 if not more else 4.3)),k=.1)
    S(beard,H-A(1.2*r,1.7*r,2.7*r),H+A(1.2*r,.2*r,-.4*r),'beard',hairy,.025)
    # hair: combed back from a clean line, ending in a point before each ear
    HA=lambda z:z*r
    def hair(p):
        q=(p-H)/r;ax=np.abs(q[:,0]);d=ell(q,(0,.10,.10),(1.09,1.06,1.10));back=q[:,1]-(-.16+.0*ax)
        line=.50+.10*np.cos(np.clip(ax/.62,0,1)*math.pi)*-1+.16*np.clip(ax-.55,0,1) # forehead
        front=np.maximum(line-q[:,2],-1-q[:,1]-1);side=np.maximum(.02-q[:,1]-.34*np.clip(q[:,2]+.55,0,2),0)
        keep=np.minimum(np.maximum(line-q[:,2],-3),np.where(ax>.55,(-.30-.16*np.clip(-q[:,2],0,1)*-1)-q[:,1],9)) # over the forehead, or behind the temples
        keep=np.maximum(keep,-.80-q[:,2])
        return np.maximum(d+.012*np.cos(np.arctan2(q[:,0],q[:,2]+1.2)*26)*(q[:,2]>.3),keep*.8)*r
    S(hair,H-A(6,6,5),H+A(6,7,6),'hair',black,.03)
    for sg in(-1,1): S(lambda p:cap(p*A(1,1,1),H+A(sg*.92*r,-.33*r,.30*r),H+A(sg*.90*r,-.42*r,-.36*r),.13*r,.05*r),H-A(6,6,4),H+A(6,2,4),'burn',black)
    def knot(z,k,m=black): S(lambda p:un(ell(p,H+A(0,.18*r,z*r),(k*r,k*r,.86*k*r)),ell(p,H+A(0,.18*r,(z-.32*k/.4)*r),(.72*k*r,.72*k*r,.6*k*r)),k=.5)-.05*np.cos(np.arctan2(p[:,0]-H[0],p[:,1]-H[1]-.18*r)*9),H-A(6,6,0),H+A(6,6,11),'knot',m)
    if who=='shu': # a small gold crown around the topknot, a hairpin, long hair on the back
        knot(1.62,.44)
        def crown(p): q=p-H-A(0,.18*r,0);a=np.arctan2(q[:,0],-q[:,1]);z=q[:,2]-1.02*r;f=np.clip(np.cos(a),0,1);return np.maximum(shell(L(q[:,:2])-(.50*r+.10*z),.30),np.maximum(-z,z-1.15-1.7*f**3))*.8
        S(crown,H-A(6,6,0),H+A(6,6,10),'crown',gold,.025);S(lambda p:rnd([np.abs(L((p-H-A(0,.18*r,0))[:,:2])-.52*r)-.42,np.abs(p[:,2]-H[2]-1.05*r)-.34],.25),H-A(6,6,0),H+A(6,6,8),'crownrim',gold)
        S(lambda p:un(cap(p,H+A(-1.02*r,.18*r,1.42*r),H+A(1.02*r,.18*r,1.42*r),.30,.24),ell(p,H+A(-1.08*r,.18*r,1.42*r),(.62,.62,.62)),k=.2),H-A(7,3,0),H+A(7,4,9),'pin',gold);S(lambda p:ell(p,H+A(0,-.42*r,1.32*r),(.55,.42,.68)),H-A(2,5,0),H+A(2,3,8),'gem',jade,.02)
        def long(p): q=(p-H)/r;t=np.clip((.2-q[:,2])/2.3,0,1);return np.maximum(L(np.stack([q[:,0]/(.98-.34*t),(q[:,1]-.62-.55*t)/(.52-.18*t)],-1))-1,np.maximum(q[:,2]-.3,-2.05-q[:,2]-.12*np.cos(q[:,0]*9)))*.42*r+.10*np.cos(q[:,0]*r*3.2)
        S(long,H-A(6,3,9),H+A(6,9,3),'long',black)
        S(lambda p:rnd([L(np.stack([(p-H)[:,0]/(.80*r),((p-H)[:,1]-1.0*r)/(.50*r)],-1))*2-2,np.abs(p[:,2]-H[2]+1.12*r)-.42],.2)*.8,H-A(6,3,7),H+A(6,9,0),'tie',gold)
    elif who=='wei': # the black hat of an official: low in front, a rounded back that stands higher
        def low(p): q=p-H-A(0,.10*r,0);z=q[:,2]-.60*r;return rnd([L(q[:,:2]*A(1,1.0))-1.10*r+.05*z,np.abs(z-.42*r)-.42*r],1.0)
        def high(p): q=p-H-A(0,.62*r,0);z=q[:,2]-.60*r;return rnd([np.abs(q[:,0])-(.66*r+.13*z),np.abs(q[:,1]-.05*z)-.40*r,np.abs(z-.74*r)-1.02*r+.035*q[:,0]**2],1.05)*.85
        S(low,H-A(6,6,0),H+A(6,6,8),'hat',black);S(high,H-A(6,6,0),H+A(6,7,10),'hatback',black)
        S(lambda p:rnd([np.abs(L((p-H-A(0,.10*r,0))[:,:2])-1.09*r)-.34,np.abs(p[:,2]-H[2]-.68*r)-.55],.28),H-A(6,6,0),H+A(6,6,5),'band',gold)
        S(lambda p:un(rnd([np.abs((p-H)[:,0])-.26*r,np.abs((p-H)[:,1]+1.02*r)-.34,np.abs(p[:,2]-H[2]-.98*r)-.36*r],.4),k=.1),H-A(2,6,0),H+A(2,0,8),'badge',gold);S(lambda p:ell(p,H+A(0,-1.14*r,.98*r),(.62,.38,.78)),H-A(2,6,0),H+A(2,0,8),'gem',main,.02)
        S(lambda p:un(cap(p,H+A(-1.36*r,.62*r,1.30*r),H+A(1.36*r,.62*r,1.30*r),.32,.32),ell(p,H+A(-1.42*r,.62*r,1.30*r),(.62,.62,.62)),ell(p,H+A(1.42*r,.62*r,1.30*r),(.62,.62,.62)),k=.2),H-A(8,3,0),H+A(8,5,9),'pin',gold)
    elif who=='jin': # a strategist: a dark cap in ridges over a gold band, and two long ribbons
        def capo(p): q=p-H-A(0,.20*r,0);z=q[:,2]-.55*r;d=ell(q,(0,0,.55*r),(1.04*r,1.10*r,1.45*r));return np.maximum(d+.16*np.cos(np.clip(q[:,0]/r,-1,1)*math.pi*3.5),-z)*.8
        S(capo,H-A(6,6,0),H+A(6,7,10),'hat',dark)
        S(lambda p:rnd([np.abs(L((p-H-A(0,.10*r,0))[:,:2])-1.09*r)-.34,np.abs(p[:,2]-H[2]-.62*r)-.60],.28),H-A(6,6,0),H+A(6,6,5),'band',gold)
        S(lambda p:np.maximum(np.abs((p-H)[:,0])-.30,shell(ell(p-H-A(0,.20*r,0),(0,0,.55*r),(1.04*r,1.10*r,1.45*r))-.12,.34)+np.maximum(0,.6*r-(p-H)[:,2])),H-A(6,6,0),H+A(6,7,10),'crest',gold)
        def plate(p): q=p-H-A(0,-1.04*r,.98*r);w=1.5*np.sqrt(np.clip(1-(np.abs(q[:,2])/2.0)**2,0,1));return np.maximum(np.maximum(np.abs(q[:,0])-w,np.abs(q[:,1])-.42),np.abs(q[:,2])-2.0)*.7
        S(plate,H-A(3,6,2),H+A(3,0,8),'plate',gold,.025);S(lambda p:ell(p,H+A(0,-1.17*r,.98*r),(.68,.38,.9)),H-A(2,6,0),H+A(2,0,6),'gem',main,.02)
        for sg in(-1,1): S(lambda p:un(cap(p,H+A(sg*.35*r,1.15*r,.55*r),H+A(sg*.95*r,1.45*r,-.35*r),.42,.55),cap(p,H+A(sg*.95*r,1.45*r,-.35*r),H+A(sg*1.15*r,1.75*r,-1.65*r),.55,.3),k=.5),H-A(7,0,8),H+A(7,9,4),'ribbon',main)
    else: # a warrior: a red band with a gold plate, a high topknot and a red plume
        S(lambda p:rnd([np.abs(ell(p-H,(0,.08*r,.10*r),(1.10*r,1.09*r,1.12*r)))-.30,np.abs((p-H)[:,2]-.56*r+.10*(p-H)[:,1])-.62],.25),H-A(6,6,0),H+A(6,6,5),'band',main)
        for dz in(-.68,.68): S(lambda p:L(np.stack([ell(p-H,(0,.08*r,.10*r),(1.13*r,1.12*r,1.14*r)),(p-H)[:,2]-.56*r+.10*(p-H)[:,1]-dz],-1))-.17,H-A(6,6,0),H+A(6,6,5),'piping',gold,.025)
        def plate(p): q=p-H-A(0,-1.06*r,.72*r);w=1.25*np.clip(1-np.abs(q[:,2]-.1)/2.1,0,1)**.7;return np.maximum(np.maximum(np.abs(q[:,0])-w,np.abs(q[:,1]+.10*q[:,0]**2*-1)-.42),np.abs(q[:,2]-.1)-2.0)*.7
        S(plate,H-A(3,6,2),H+A(3,0,6),'plate',gold,.025);S(lambda p:ell(p,H+A(0,-1.20*r,.74*r),(.55,.36,.7)),H-A(2,6,0),H+A(2,0,5),'gem',jade,.02)
        knot(1.56,.42);S(lambda p:rnd([L((p-H-A(0,.18*r,0))[:,:2])-.40*r,np.abs(p[:,2]-H[2]-1.20*r)-.42],.3),H-A(6,6,0),H+A(6,6,8),'ring',gold)
        a,b,c,d=[H+A(*v) for v in((0,.2*r,1.85*r),(0,.30*r,2.45*r),(0,1.05*r,2.60*r),(0,1.75*r,1.75*r))]
        S(lambda p:un(cap(p,a,b,.45,1.0),cap(p,b,c,1.0,1.25),cap(p,c,d,1.25,.3),k=1.0)+.14*np.cos((p[:,0]-H[0])*4.4),H+A(-3,-2,4.8),H+A(3,9,12),'plume',main)
        for sg in(-1,1): S(lambda p:un(cap(p,H+A(sg*.25*r,1.18*r,.45*r),H+A(sg*.75*r,1.55*r,-.35*r),.42,.55),cap(p,H+A(sg*.75*r,1.55*r,-.35*r),H+A(sg*.95*r,1.85*r,-1.35*r),.55,.25),k=.5),H-A(7,0,7),H+A(7,9,4),'ribbon',main)

# ---------- ships and the stone thrower: heading +x here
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
    MAT={0:main,1:gold,3:wood,4:steel,5:cream,6:P_('pole',(.06,.022,.012),.5),7:black,8:P_('stone',(.22,.21,.21),.7),10:P_('lacquer',(.30,.018,.025),.35)}
    for m,g in G.items():
        if g.min()<0<g.max():
            v,q,_,_=marching_cubes(g,0);mesh((v*res+lo)*U,q[:,::-1] if False else q,f'part{m}',MAT[m])
mn=lambda *a:np.minimum.reduce(a)
def plum2(q,s,depth): return np.min([np.maximum(L(q[:,[0,2]]-A(np.sin(a),np.cos(a))*s)-s*.82,np.abs(q[:,1])-depth)*.8 for a in np.arange(5)*2*np.pi/5],0)
def roof(p,c,a,b,h): # curved roof, corners raised, broad tiles
    q=p-A(*c);k=np.clip(1-q[:,2]/h,0,1);ra=np.abs(q[:,0])-(a*.35+a*.65*k**1.7);rb=np.abs(q[:,1])-(b*.1+b*.9*k**1.7);lift=.6*(np.abs(q[:,0])/a)**4+.5*(np.abs(q[:,1])/b)**4
    return np.maximum(un(ra,rb,k=.01)*0+np.maximum(ra,rb)*.55,np.maximum(q[:,2]-h,lift-q[:,2]-.7)*.7)+.10*np.cos(q[:,0]*2.6)
def ship(p,oar,wind,tower=None):
    out=[];x,y,z=p[:,0],p[:,1],p[:,2];u=np.clip(np.abs(x)/17.5,0,1);w=5.5*np.sqrt(np.clip(1-u**3.4*.70,0,1));keel=5.4*u**2.8;top=6.0+4.4*np.clip(-x/17.5,0,1)**2+3.2*np.clip(x/17.5,0,1)**2
    hw=w*np.clip((z+2.2)/6.5,.02,1)**.45;outer=np.maximum(np.maximum((np.abs(y)-hw)*.62,z-top),np.maximum((keel-z)*.7,np.abs(x)-17.2));inn=np.maximum(np.abs(y)-(hw-.9),-(z-top+1.2));out.append((np.maximum(np.maximum(outer,-inn),.0-z)+.13*np.exp(-((((z-keel*.3)/1.5)%1-.5)/.10)**2),3))
    out.append((L(np.stack([np.maximum((np.abs(np.abs(y)-hw)-.25)*.62,0),z-top+.1],-1))*1.-.55+np.maximum(np.abs(x)-17,0),10));out.append((np.maximum((np.abs(np.abs(y)-hw)-.42)*.62,np.maximum(np.abs(z-top+1.7)-.38,np.abs(x)-16.8))*.9,1))
    for sx,zz in((-17,9.8),(17,8.6)): out.append((rnd([np.abs(x-sx)-.75,np.abs(y)-3.4,np.abs(z-zz+1.7)-2.5],.6),10))
    q=p.copy();q[:,1]=-np.abs(y);out.append((ell(q,(13.6,-4.35,6.4),(1.6,.8,1.4)),5));out.append((ell(q,(13.9,-4.95,6.4),(.8,.5,.75)),7))
    near=np.round((x+.4-oar[0]*.5)/4.6);out.append((mn(*[cap(np.concatenate([(x+.4-np.clip(near+k,-2,2)*4.6)[:,None],q[:,1:]],-1),(0,-4.6,3.6),(oar[0],-9.6,oar[1]),.42,.62) for k in(-1,0,1)]+[ell(np.concatenate([(x+.4-np.clip(near+k,-2,2)*4.6)[:,None],q[:,1:]],-1),(oar[0],-9.6,oar[1]),(1.0,1.5,.6)) for k in(-1,0,1)]),3))
    if tower is None:
        out.append((un(cap(p,(1.5,0,3),(1.5,0,32),.75,.55),k=.1),6));out.append((ell(p,(1.5,0,32.4),(.95,.95,.95)),1))
        # one plain square sail, full of wind
        k,v=x-1.9,(z-18.4)/8.6;bill=np.clip(1-(y/7.6)**2,0,1)*np.clip(1-v**2,0,1);sx=1.0+3.0*wind*bill;d=np.maximum((np.abs(k-sx)-.42)*.7,rnd([np.abs(y)-7.4+.5*v,np.abs(z-18.4)-8.4],1.2)*.9);out.append((d,0))
        for zz in(27.2,9.8): out.append((cap(p,(2.8,-8.4,zz),(2.8,8.4,zz),.62),3));out.append((mn(L(p-A(2.8,-8.6,zz)),L(p-A(2.8,8.6,zz)))-.9,1))
        for sg in(1,-1): f=np.stack([y,k-sx-sg*.35,z-18.6],-1);out.append((plum2(f,1.9,.42),5));out.append((ell(f,(0,sg*.3,0),(1.1,.6,1.1)),1))
        out.append((rnd([np.abs(x+10.6)-4.2,np.abs(y)-3.3,np.abs(z-9.6)-2.6],.4),10));out.append((np.maximum(np.maximum(np.abs(np.abs(y)-3.3)-.25,np.abs(np.abs(x+10.6)-1.9)-.9),np.abs(z-10)-1.2),7));out.append((roof(p,(-10.6,0,12.6),6.2,5.4,3.0),0));out.append((un(cap(p,(-13,0,15.8),(-8.2,0,15.8),.55),ell(p,(-13.2,0,16.2),(.9,.8,.9)),ell(p,(-8,0,16.2),(.9,.8,.9)),k=.1),1));px,pz=-10.6,0
        f=p-A(-15.4,0,20.2);out.append((cap(p,(-15.4,0,9),(-15.4,0,22),.4),6))
    else:
        for cx_,a,b,zc,h in((-4,7.4,4.0,9.6,3.2),(-4.2,5.4,3.1,16.6,2.7)):
            out.append((rnd([np.abs(x-cx_)-a,np.abs(y)-b,np.abs(z-zc)-h],.35),10));c=np.abs((x-cx_+1.6)%3.2-1.6);out.append((np.maximum(np.maximum(c-.85,np.abs(np.abs(y)-b)-.28),np.maximum(np.abs(z-zc+.1)-h*.5,np.abs(x-cx_)-a+1.1)),7));out.append((roof(p,(cx_,0,zc+h+.3),a+2.7,b+2.7,3.0),0))
        out.append((un(cap(p,(-7.2,0,23.0),(-1.2,0,23.0),.6),ell(p,(-7.4,0,23.6),(1,.9,1.3)),ell(p,(-1,0,23.6),(1,.9,1.3)),k=.1),1));out.append((cap(p,(-4.2,0,22),(-4.2,0,32),.5),6));out.append((ell(p,(-4.2,0,32.2),(.8,.8,.8)),1));f=p-A(-4.2,0,30.2)
        t=(p-A(10.4,0,6))/.56;out+=[(d*.56,m) for d,m in thrower(t,*tower,False)]
    wv=f[:,1]-.7*np.sin(f[:,0]*.7);out.append((np.maximum(np.abs(wv)-.32,np.maximum(np.abs(f[:,2])-1.9*(1-f[:,0]/11),np.maximum(-f[:,0],f[:,0]-8.5))*.7),0));return out
def thrower(p,ang,load,ground=True): # the tall frame, the very long arm, the ropes that men pull
    out=[];Z,LONG,SHORT=(20,18.5,6.5) if ground else (18,14.5,7.5)
    if ground:
        q=p*A(1,1.25,1);out.append((rnd([L(q[:,:2])-12.6,np.abs(p[:,2]-1.1)-1.1],.55)*.78,0));out.append((L(np.stack([L(q[:,:2])-11.2,p[:,2]-2.2],-1))*.78-.22,1))
    s=p.copy();s[:,1]=-np.abs(p[:,1]);z0=3.4 if ground else 4.6
    out.append((mn(rnd([np.abs(s[:,0])-9.4,np.abs(s[:,1]+4.8)-1.0,np.abs(p[:,2]-z0)-1.1],.4),rnd([np.abs(np.abs(p[:,0])-7.2)-.95,np.abs(p[:,1])-5.6,np.abs(p[:,2]-z0)-.95],.4)),3))
    out.append((mn(cap(s,(-6.8,-4.8,z0),(0,-3.6,Z),1.15,.95),cap(s,(6.8,-4.8,z0),(0,-3.6,Z),1.15,.95),cap(s,(-3.6,-4.2,Z*.6),(3.6,-4.2,Z*.6),.75)),3))
    out.append((cap(p,(0,-5.0,Z),(0,5.0,Z),1.2),0));out.append((ell(s,(0,-5.2,Z),(1.6,1.0,1.6)),1));out.append((mn(*[ell(s,(e*7.2,-5.9,z0),(.8,.5,.8)) for e in(-1,1)]),1))
    t=np.radians(ang);u=A(np.cos(t),0,np.sin(t));c=A(0,0,Z);tip,end=c+u*LONG,c-u*SHORT
    out.append((cap(p,tip,end,.7,1.35),3));al=(p-c)@u;rad=L(p-c-al[:,None]*u)
    out.append((np.min([rnd([np.abs(al-k)-.6,rad-(1.42-.02*(k+5))],.2)*.9 for k in(LONG-2.2,LONG*.58,LONG*.27,-SHORT+2.4)],0),0 if ground else 10));out.append((cap(p,end-A(0,3.0,0),end+A(0,3.0,0),.85),1))
    low=max(3.0,end[2]-11.5);out.append((np.min([cap(p,end+A(0,y,0),(end[0]+k,y*1.25,low),.34,.34) for y,k in((-2.6,1.0),(-.9,2.0),(.9,1.4),(2.6,2.4))]+[ell(p,(end[0]+k,y*1.25,low),(.6,.6,.8)) for y,k in((-2.6,1.0),(-.9,2.0),(.9,1.4),(2.6,2.4))],0),5))
    lag=A(.28,0,-1.) if ang>195 else A(np.cos(t+1.9),0,np.sin(t+1.9)) if load else A(.75,0,.55);lag/=L(lag);b=tip+lag*5.2;b[2]=max(b[2],5.0 if ground else 3.4);sd=A(lag[2],0,-lag[0])
    out.append((mn(cap(p,tip,b+sd*1.9-lag,.32),cap(p,tip,b-sd*1.9-lag,.32)),5));out.append((np.maximum(ell(p,b,(2.9,2.7,2.6) if load else (1.6,1.7,1.6)),(p-b)@(-lag)-.4),7))
    if load: q=p-b+lag*.8;out.append((L(q)-2.35-.16*np.sin(q[:,0]*1.7)*np.sin(q[:,1]*1.9+1)*np.sin(q[:,2]*1.8),8))
    return out
OARS=(((-1.7,.6),1),((3.4,1.0),1.15),((0,.2),1.3),((-3.8,.9),1.15),((-.4,3.4),1));SHOTS=((207,1),(218,1),(135,1),(74,0));SEA=((215,1),(224,1),(135,1),(74,0))
if kind=='bateau': solid(lambda p:ship(p,*OARS[pose]),(-20,-12,-.3),(20,12,34))
if kind=='galere': solid(lambda p:ship(p,(-1.7,.6),0,SEA[pose]),(-20,-12,-.3),(22,12,34))
if kind=='catapulte': solid(lambda p:thrower(p,*SHOTS[pose]),(-22,-11,-.2),(14,11,45))

# ---------- pictures: name, width, height, centre (x, z), span, height of the camera
VIEW={'sol':(360,264,1.6,16.5,61.2,24),'bateau':(280,272,1,13.5,52,24),'galere':(320,300,1,14,54,24),'catapulte':(260,290,-1,19.8,46,24)}.get(kind,(340,340,0,17.6,43,22) if 'close' not in sys.argv else (340,340,0,28,21,14))
w,h,cx,cz,span,tilt=VIEW;SS=float(os.environ.get('SS','1'));objs=[o for o in bpy.data.objects];studio(int(w*SS),int(h*SS),max(span,span*h/w)*U,cz*U,samples=int(os.environ.get('SA','40')),elev=tilt,turn=0)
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
if kind in('wei','shu','wu','jin'):
    M=Matrix.Rotation(math.radians(-18 if kind!='shu' else -14),4,'Z')
    for o in objs: o.matrix_world=M@base[o.name]
    shoot(f'{out}/{kind}{"-close" if "close" in sys.argv else ""}.png')
else:
    import time
    for way in ([0,3,6] if test else range(8)):
        a=45*way;cos=math.cos(math.radians(a))
        if kind=='sol': a+=-15 if way==0 else 15 if way==4 else 0;M=Matrix.Rotation(math.radians(a+90),4,'Z')@(Matrix.Scale(-1,4,(1,0,0)) if cos>.1 else Matrix.Identity(4))
        else: M=Matrix.Rotation(math.radians(a),4,'Z')@(Matrix.Scale(-1,4,(0,1,0)) if cos<-.1 else Matrix.Identity(4))
        for o in objs: o.matrix_world=M@base[o.name]
        for c in ([pose%3] if test else range(3)): recolour(c);t0=time.time();shoot(f'{out}/{kind}-{c}-{pose}-{way}.png');print('FRAME',round(time.time()-t0,1),flush=True)
