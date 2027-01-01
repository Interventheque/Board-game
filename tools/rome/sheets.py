# The rendered pictures into the sheets of the game: python3 sheets.py pictures ../../img sol bateau galere catapulte chefs parts
import sys,os,numpy as np
from PIL import Image
src,dst=sys.argv[1:3];N={'sol':('soldat',6,360,264,1.6,16.5,61.2),'bateau':('bateau',5,280,272,1,13.5,52),'galere':('galere',4,320,300,1,14,54),'catapulte':('catapulte',4,260,236,-1,13,46)}
def soft(f,w,h,cx,cz,span,r): # the shadow stays near the foot and fades; the piece itself is untouched
    a=np.array(Image.open(f).convert('RGBA')).astype(float);y,x=np.mgrid[:h,:w];u=w/span;X=w/2-cx*u;Y=h/2+cz*.9135*u
    d=np.hypot((x-X-r*.35*u)/(r*1.5*u),(y-Y+r*.12*u)/(r*.95*u));k=np.clip((1-d)/.55,0,1);dark=(a[...,:3].max(-1)<45)&(a[...,3]<225);a[...,3]=np.where(dark,a[...,3]*k*.9,a[...,3]);a[a[...,3]<2]=0;return Image.fromarray(a.round().astype('uint8'))
def lift(a): # a little lighter and richer in colour than the Dynastie pieces, because the Roman map is brighter than the scroll
    b=np.array(a.convert('RGBA')).astype(float);c=b[...,:3]/255;g=(c@np.array([.3,.59,.11]))[...,None];c=np.clip(g+(c-g)*1.32,0,1)*1.14;c=np.where(c>.85,.85+(c-.85)*.5,c);b[...,:3]=255*np.clip(c,0,1);return Image.fromarray(b.round().astype('uint8'))
for kind in sys.argv[3:]:
    if kind=='chefs': # rendered with SS=2
        for i,n in enumerate(('cesar','pompee','crassus','cleopatre')): lift(soft(f'{src}/{n}.png',680,680,0,17.6,43,9)).resize((340,340),Image.LANCZOS).save(f'{dst}/chef-{i}.webp',quality=88,method=6)
        continue
    if kind=='parts': # rendered with SS=2
        for n in('pierre','roue','planche','bras','pot','flamme'): a=lift(Image.open(f'{src}/{n}.png'));a.resize((a.width//2,a.height//2),Image.LANCZOS).save(f'{dst}/{n}.webp',quality=88,method=6)
        continue
    n,rows,w,h,cx,cz,span=N[kind]
    for c in ([int(os.environ['CC'])] if 'CC' in os.environ else range(4)):
        S=Image.new('RGBA',(w*8,h*rows))
        for p in range(rows):
            for d in range(8): S.paste(lift(soft(f'{src}/{kind}-{c}-{p}-{d}.png',w,h,cx,cz,span,{'sol':9,'catapulte':14}.get(kind,17))),(d*w,p*h))
        S.save(f'{dst}/{n}-{c}.webp',quality=84,method=6)
