# Block-S sounds, from real glass recordings (see README). Needs the recordings of npm @glassware/sounds-glass in S.
import numpy as np,subprocess,wave
R=44100;S='/tmp/snd/src/';OUT='/mnt/project-files/coin-a-coin/sons/';GAME='/home/user/board-game/block-s/sounds/'
def load(f):
    d=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',S+f,'-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True).stdout,'<f4').astype(float);e=np.abs(d);i=np.argmax(e>.08*e.max());return d[max(0,i-60):]/e.max()
deep,glass,loop,ting=load('0-TAP_DEEP.bin'),load('1-TAP_GLASS.bin'),load('2-DRAG_LOOP.bin'),load('3-TAP_TING.bin')
def at(d,rate): return np.interp(np.arange(0,len(d)-1,rate),np.arange(len(d)),d)
def mix(sec,parts,fade):
    o=np.zeros(int(R*sec))
    for d,t,g in parts: i=int(t*R);x=d[:len(o)-i];o[i:i+len(x)]+=x*g
    k=int(fade*R);o[-k:]*=np.linspace(1,0,k)**1.5;return o
def low(x,f): 
    F=np.fft.rfft(x);h=np.fft.rfftfreq(len(x),1/R);return np.fft.irfft(F/(1+(h/f)**4)**.5,len(x))
# 1: glass sliding, faster and louder until it lands
t=np.arange(int(.4*R))/R;rate=.75*(2.0**(t/.4*1.0));pos=np.cumsum(rate)%(len(loop)-2);slide=np.interp(pos,np.arange(len(loop)),loop)
slide=low(slide,5200)*(t/.4)**1.3*np.minimum(1,t/.03);slide=np.r_[slide,slide[-int(.03*R):][::-1]*np.linspace(1,0,int(.03*R))]
# 2: four light touches of glass going up (do ré mi sol), then the landing
steps=[2**(n/12) for n in (0,2,4,7)];touch=low(ting,7000)
rise=mix(.5,[(at(touch,.85*k)*np.exp(-np.arange(len(at(touch,.85*k)))/R/.11),.02+.095*i,.35+.15*i) for i,k in enumerate(steps)],.08)
clac1=mix(.6,[(at(deep,.95),0,1),(low(at(glass,1.0),6000),.004,.45)],.25)
clac2=mix(.65,[(at(deep,1.05),0,1),(low(at(ting,.85*2),9000),.004,.4),(low(at(glass,1.0),5000),.006,.3)],.3)
norm=lambda x,p:x/np.abs(x).max()*p
def save(f,x):
    w=wave.open(f,'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(R);w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes());w.close()
for n,h,c,hp in((1,slide,clac1,.3),(2,rise,clac2,.34)):
    h,c=norm(h,hp),norm(c,.8);o=np.zeros(int(3.6*R))
    for s in(.2,1.8): i=int(s*R);o[i:i+len(h)]+=h;j=i+int(.4*R);o[j:j+len(c)]+=c
    save('/tmp/coin/demo.wav',o);subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/coin/demo.wav','-b:a','128k',OUT+('option-1-verre-qui-glisse.mp3' if n==1 else 'option-2-notes-de-verre.mp3')])
    if n==2: save(GAME+'hold.wav',h);save(GAME+'place.wav',c)
    F=np.abs(np.fft.rfft(h));f=np.fft.rfftfreq(len(h),1/R);print(n,'hold centroid',int((F*f).sum()/F.sum()),'rms',[round(float(np.sqrt(np.mean(x**2))),3) for x in np.array_split(h,6)],'clac',[round(float(np.sqrt(np.mean(x**2))),3) for x in np.array_split(c,6)])
