# Turns the renders of sea.py into the pictures of the game: python3 prep.py <renders> <img folder>
import sys
from PIL import Image,ImageFilter,ImageEnhance,ImageChops,ImageOps
R,O=sys.argv[1],sys.argv[2];L=dict(porte=5,croiseur=4,contre=3,sous=3,torpilleur=2);C=144
sv=lambda i,n,q=86:i.save(f'{O}/{n}.webp',quality=q,method=6)
for n,l in L.items():
    for d in 'hv':
        i=Image.open(f'{R}/{n}-{d}.png').convert('RGBA');s=(l*C,round(1.2*C));i=i.resize(s if d=='h' else s[::-1],Image.LANCZOS);sv(i,f'{n}-{d}')
        a=i.getchannel('A');hull=a.point(lambda v:255 if v>250 else 0).filter(ImageFilter.MedianFilter(5))
        g=Image.merge('RGB',[ImageOps.grayscale(i.convert('RGB'))]*3)
        # burnt: dark and brown, with its shadow
        b=Image.blend(Image.new('RGB',i.size,(38,27,20)),ImageChops.multiply(g,Image.new('RGB',i.size,(150,118,92))),.75);b.putalpha(a);sv(b,f'{n}-brule-{d}')
        if d=='h':
            # seen through the water
            w=Image.blend(Image.new('RGB',i.size,(4,58,88)),ImageChops.multiply(g,Image.new('RGB',i.size,(120,205,225))),.62).filter(ImageFilter.GaussianBlur(1.2));w.putalpha(hull.filter(ImageFilter.GaussianBlur(3)).point(lambda v:int(v*.95)));sv(w,f'{n}-fond')
            e=ImageChops.subtract(hull.filter(ImageFilter.MaxFilter(9)),hull.filter(ImageFilter.MinFilter(3))).filter(ImageFilter.GaussianBlur(.8));o=Image.new('RGBA',i.size,(255,255,255,0));o.putalpha(e.point(lambda v:int(v*.8)));sv(o,f'{n}-contour')
def fx(n,f=None,s=256):
    i=Image.open(f'{R}/{n}.png').convert('RGBA');a=i.getchannel('A')
    if f: i=f(i.convert('RGB'));i.putalpha(a)
    return i.crop(a.getbbox()).resize((s,s),Image.LANCZOS)
hot=lambda i:ImageEnhance.Color(ImageEnhance.Brightness(i).enhance(1.6)).enhance(1.3)
for k in range(3): sv(fx(f'feu{k}',hot),f'feu{k}')
sv(fx('fumee'),'fumee');sv(fx('fumee',lambda i:Image.new('RGB',i.size,(238,250,255))),'embrun');sv(fx('avion',None,300),'avion')
m=Image.open(f'{R}/mer.png').convert('RGB');m=Image.blend(m,Image.new('RGB',m.size,(2,36,60)),.4);m.save(f'{O}/mer.webp',quality=72,method=6)
