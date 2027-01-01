# Composes the four pictures of the home page from screenshots and renders: python3 compose.py
# /tmp/h: blocks.png and corridor.png are the boards of the two games photographed at 3x, r/ the leaders from
# tools/rome/pieces.py cesar 0 and tools/dynastie/kings.py wei 0 with SS=2.4. Then saved as webp, quality 84.
import os
from PIL import Image, ImageFilter, ImageDraw
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../');W,H=1200,900
b=Image.open('/tmp/h/blocks.png').convert('RGB');c=114;o=(2460-20*c)/2
x,y=int(o+5*c),int(o+6.05*c);b.crop((x,y,x+W,y+H)).save('/tmp/h/p/block-s.png')
k=Image.open('/tmp/h/corridor.png').convert('RGB');k=k.crop((560,640,560+1500,640+1125)).resize((W,H),Image.LANCZOS);k.save('/tmp/h/p/corridor.png')
# Conquête: both maps, cut on the slant, a leader on each
def sprite(f,h):
    i=Image.open(f).convert('RGBA');a=i.getchannel('A').point(lambda v:255 if v>140 else 0);bb=a.getbbox();s=h/(bb[3]-bb[1]);i=i.resize((round(i.width*s),round(i.height*s)),Image.LANCZOS);return i,[round(v*s) for v in bb]
def put(im,f,h,cx,foot):
    i,bb=sprite(f,h);im.paste(i,(cx-(bb[0]+bb[2])//2,foot-bb[3]),i)
def crop(f,x,y,w):
    i=Image.open(R+f).convert('RGB');return i.crop((x,y,x+w,y+w*3//4)).resize((W,H),Image.LANCZOS)
A=crop('img/relief.jpg',560,420,1400);B=crop('img/china/relief.jpg',1050,560,1500)
m=Image.new('L',(W*2,H*2),0);ImageDraw.Draw(m).polygon([(2*680,0),(2*W,0),(2*W,2*H),(2*520,2*H)],fill=255);m=m.resize((W,H),Image.LANCZOS);A.paste(B,(0,0),m)
l=Image.new('L',(W*2,H*2),0);ImageDraw.Draw(l).line([(2*680,0),(2*520,2*H)],fill=255,width=18);l=l.resize((W,H),Image.LANCZOS);A.paste(Image.new('RGB',(W,H),'#e9c25f'),(0,0),l)
g=lambda n,o:'/tmp/h/r/'+n if os.path.exists('/tmp/h/r/'+n) else R+o
put(A,g('cesar.png','img/chef-0.webp'),640,350,770);put(A,g('wei.png','img/china/chef-0.webp'),690,880,770);A.save('/tmp/h/p/conquete.png')
# Trains
t=Image.open(R+'trains/img/fond.webp').convert('RGB').crop((1000,330,1000+1500,330+1125)).resize((W,H),Image.LANCZOS)
t=t.convert('RGBA')
for n,x in(('vert',-330),('jaune',45),('bleu',420),('locomotive',795)):
    i=Image.open(R+f'trains/img/wagon-{n}.webp').convert('RGBA').resize((468,351),Image.LANCZOS);t.alpha_composite(i,(max(0,x-90),round(345-(x-90)*.118)),(max(0,90-x),0))
t.convert('RGB').save('/tmp/h/p/trains.png')
def sheet():
    s=Image.new('RGB',(1210,910));[s.paste(Image.open(f'/tmp/h/p/{n}.png').resize((600,450)),(605*(i%2),455*(i//2))) for i,n in enumerate(['block-s','corridor','conquete','trains'])];s.save('/tmp/h/sheet.png')
sheet()
