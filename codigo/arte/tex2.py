# Texturas das ruínas: blocos de pedra, pedra lisa, piso redondo da arena, terra e capim seco. Tudo calculado.
import numpy as np,cv2; from PIL import Image
def per(n,b,lo,hi,seed,ax=1,ay=1):
    rg=np.random.RandomState(seed); fx=np.fft.rfftfreq(n)[None]*n*ax; fy=np.fft.fftfreq(n)[:,None]*n*ay; f=np.hypot(fx,fy); f[0,0]=1; a=np.fft.irfft2(np.fft.rfft2(rg.randn(n,n).astype('f4'))*f**-b*np.exp(-(f/hi)**2)*(1-np.exp(-(f/lo)**2)),s=(n,n)); return (a/a.std()).astype('f4')
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def luzrel(h,k,wrap=True):   # sombreado do relevo: claro em cima, escuro embaixo
    m='wrap'; gx=(np.roll(h,-1,1)-np.roll(h,1,1)); gy=(np.roll(h,-1,0)-np.roll(h,1,0)); return np.clip(1+k*(gy*.85-gx*.5),.35,1.7)
def grava(n,c,s=None): c=np.clip(c,0,1); im=Image.fromarray((c**(1/2.2)*255).astype('u1')); (im.resize((s,s),Image.LANCZOS) if s else im).save(n)
cor=lambda *p:np.array(p,'f4')
# ---- blocos aparelhados: 4 m x 4 m
def blocos():
    n=1024; rg=np.random.RandomState(3); rows=8; hh=n//rows; D=np.full((n,n),1e3,'f4'); T=np.zeros((n,n),'f4'); W2=np.zeros((n,n),'f4'); wx=(per(n,1.7,2,50,1)*3.2+per(n,1.0,10,200,2)*1.0); wy=(per(n,1.7,2,50,3)*2.6+per(n,1.0,10,200,4)*1.0)
    Y,X=np.mgrid[0:n,0:n].astype('f4'); Xw=(X+wx)%n; Yw=(Y+wy)%n; r=np.floor(Yw/hh).astype(int)%rows; dy=np.minimum(Yw%hh,hh-Yw%hh)
    for i in range(rows):
        m=r==i; k=rg.randint(4,6); w=rg.uniform(.75,1.3,k); e=np.concatenate([[0],np.cumsum(w/w.sum())*n]); o=rg.rand()*n; xx=(Xw+o)%n; q=np.clip(np.searchsorted(e,xx.ravel(),'right').reshape(n,n)-1,0,k-1); dx=np.minimum(xx-e[q],e[q+1]-xx); tt=rg.uniform(.74,1.2,k)[q]; d=np.minimum(dx,dy); D[m]=d[m]; T[m]=tt[m]; W2[m]=rg.uniform(-1,1,k)[q][m]
    g1=per(n,1.6,3,300,5); g2=per(n,.7,40,400,6); lasca=per(n,1.5,8,90,7); e=D+lasca*2.6; h=ss(.5,13,e)*1.0+g1*.10+g2*.035-ss(1.3,2.2,lasca)*.35*ss(30,4,D); sh=luzrel(cv2.GaussianBlur(h,(0,0),.8),2.6)
    junta=ss(.2,6.5,e); base=cor(.34,.315,.27)*(T*(1+.13*g1+.05*g2))[...,None]; est=per(n,1.7,1,40,8); musgo=ss(.5,1.8,est+.3*g1)*.55; liq=ss(1.25,1.8,per(n,1.4,6,80,9))*.5; esc=ss(.2,1.8,per(n,1.6,2,60,10,1,.16))*.45
    c=base*(.20+.80*junta)[...,None]*sh[...,None]; c=c*(1-musgo[...,None])+c*cor(.80,.86,.52)*musgo[...,None]; c=c*(1-liq[...,None])+cor(.46,.41,.27)*sh[...,None]*liq[...,None]*(.3+.7*junta)[...,None]+0; c*=1-esc[...,None]*cor(.42,.45,.5); grava('tex/blocos.png',c)
def lisa():
    n=512; a=per(n,1.7,2,200,21); b=per(n,.8,20,256,22); c0=per(n,1.5,6,60,23); r=np.abs(per(n,1.9,2,60,24)); tri=ss(.045,.0,r)*.55; h=a*.12+b*.03-ss(1.2,2.,c0)*.3-tri*.6; sh=luzrel(h,3.0); c=cor(.40,.37,.32)*(1+.13*a+.06*b)[...,None]*sh[...,None]*(1-tri*.5)[...,None]; m=ss(.6,1.7,per(n,1.6,2,30,25))*.45; c=c*(1-m[...,None]*(1-cor(.80,.86,.55))); grava('tex/lisa.png',c)
def arena():   # 48 m de lado
    n=2048; L=48.0; Y,X=np.mgrid[0:n,0:n].astype('f4'); x=(X+.5)/n*L-L/2; z=(Y+.5)/n*L-L/2; wx=per(n,1.7,4,120,31)*.045+per(n,1.0,60,700,32)*.014; wz=per(n,1.7,4,120,33)*.045+per(n,1.0,60,700,34)*.014; r=np.hypot(x+wx,z+wz); a=(np.arctan2(x+wx,z+wz)/(2*np.pi))%1
    rb=np.array([0,1.15,2.55,3.9,5.3,5.95,7.4,8.9,10.4,11.9,12.55,14.1,15.7,17.3,18.0,19.6,21.2,22.6,24.5]); ct=[1,8,16,20,56,30,36,40,46,80,52,58,64,112,70,76,60,64]; esc=np.array([4,9,13,16]); rg=np.random.RandomState(8); i=np.clip(np.searchsorted(rb,r.ravel(),'right').reshape(n,n)-1,0,len(rb)-2); nc=np.array(ct)[i]; off=rg.rand(len(ct))[i]; t=(a*nc+off); j=np.floor(t).astype(int)%nc; ft=t%1; D=np.minimum(np.minimum(r-rb[i],rb[i+1]-r),np.minimum(ft,1-ft)*(2*np.pi*np.maximum(r,.1))/nc); D=np.where(i==0,rb[1]-r,D)
    tab=rg.uniform(.78,1.2,(len(ct),130)); tab[rg.rand(*tab.shape)<.10]*=.72; T=tab[i,j]; band=np.isin(i,esc)
    g1=per(n,1.6,6,500,35); g2=per(n,.6,150,900,36); la=per(n,1.5,30,260,37); e=D+la*.013; h=ss(.0,.085,e)+g1*.07+g2*.03-ss(1.4,2.3,la)*.3*ss(.4,.05,D)
    # rosa de oito lâminas no meio e entalhes nas faixas
    a8=np.abs((a*8+.5)%1-.5)*2*np.pi/8*r; lam=np.minimum(.42*(1-np.clip((r-1.4)/3.6,0,1))-a8,np.minimum(r-1.35,4.9-r)); ent=ss(.05,-.02,np.abs(lam)-.035)+0; dentro=ss(-.01,.03,lam)
    a16=np.abs((a*16)%1-.5)*2*np.pi/16*r; l2=np.minimum(.30*(1-np.clip((r-6.1)/5.2,0,1))-a16,np.minimum(r-6.2,11.2-r)); ent=np.maximum(ent,ss(.05,-.02,np.abs(l2)-.022)*.8)
    fx=np.where(band,ss(.035,.0,np.abs(np.abs(ft-.5)-.22)*(2*np.pi*r/nc))*.8,0); h=h-ent*.45-fx*.4; sh=luzrel(cv2.GaussianBlur(h,(0,0),.7),2.2)
    j_=ss(-.005,.055,e); c=cor(.335,.31,.265)*(T*(1+.10*g1+.05*g2))[...,None]; c*=np.where(band,.62,1.)[...,None]; c=c*(1-dentro[...,None]*cor(.30,.36,.42)); c*=(.22+.78*j_)[...,None]*sh[...,None]*(1-.45*ent-.35*fx)[...,None]
    big=per(n,1.8,2,18,38); c*=(1+.13*big)[...,None]; m=ss(.7,1.7,per(n,1.6,6,90,39)+.25*big)*.5; c=c*(1-m[...,None]*(1-cor(.86,.88,.58))); p=ss(1.0,2.0,per(n,1.7,4,50,40))*.35; c=c*(1-p[...,None])+cor(.24,.19,.12)*p[...,None]*sh[...,None]
    gast=ss(1.2,2.2,per(n,1.8,3,40,41)); c*=(1-.35*gast)[...,None]; grava('tex/arena.png',c); cv2.imwrite('tex/arena_junta.png',(np.clip((1-j_)*1.0+ss(.9,1.9,per(n,1.7,4,60,42)+.2*la)*.75*(1-.5*j_)+0,0,1)*255).astype('u1'))
def chaos():
    t=np.asarray(Image.open('tex/terra.png').convert('RGB'),'f4')/255; l=(t**2.2)@cor(.3,.5,.2); l=l/l.mean(); grava('tex/terra2.png',cor(.235,.185,.125)*(.35+.65*l)[...,None]*(1+.0*l)[...,None],1024)
    t=np.asarray(Image.open('tex/relva.png').convert('RGB'),'f4')/255; l=(t**2.2)@cor(.3,.6,.1); l=np.clip(l/l.mean(),0,3); k=np.clip(l-.9,0,1)[...,None]; grava('tex/relva2.png',(cor(.24,.185,.085)*(1-k*.4)+cor(.42,.36,.17)*k*.4)*(.25+.75*l)[...,None],1024)
if __name__=='__main__': blocos(); lisa(); arena(); chaos()
