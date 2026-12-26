# Texturas de perto das armas: nove materiais que se repetem, com cor (perto de 1), aspereza e relevo. Tudo calculado.
import numpy as np,sys; from PIL import Image
N=256
def per(b,lo,hi,seed,ax=1,ay=1,n=N):
    rg=np.random.RandomState(seed); fx=np.fft.rfftfreq(n)[None]*n*ax; fy=np.fft.fftfreq(n)[:,None]*n*ay; f=np.hypot(fx,fy); f[0,0]=1; a=np.fft.irfft2(np.fft.rfft2(rg.randn(n,n))*f**-b*np.exp(-(f/hi)**2)*(1-np.exp(-(f/lo)**2)),s=(n,n)); return a/a.std()
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); Y,X=np.mgrid[0:N,0:N]/N
def riscos(n,seed,comp=(20,90),ang=.25,larg=.6):   # arranhões finos que atravessam a borda
    rg=np.random.RandomState(seed); m=np.zeros((N,N))
    for _ in range(n):
        x,y=rg.rand(2)*N; a=np.pi/2+rg.randn()*ang if rg.rand()<.7 else rg.rand()*np.pi; L=rg.uniform(*comp); k=np.arange(0,L,.5); f=np.sin(np.pi*k/L)*rg.uniform(.3,1)
        for d in(0,) if larg<1 else(0,1): np.maximum.at(m,((y+np.sin(a)*k).astype(int)%N,(x+np.cos(a)*k+d).astype(int)%N),f)
    return m
M=[]   # cor, aspereza, altura
def mat(c,r,h,k=1.0): M.append((np.clip(c,0,2),np.clip(r,.04,1),h*k))
fino=per(.3,20,200,1,.06,1.0); man=per(1.6,1,14,2); r1=riscos(150,3); r2=riscos(60,4,(8,40),1.5)
mat(1+.035*fino+.05*man-.10*r1+.10*r2,.27+.035*fino+.06*man+.22*r1+.12*r2,.10*fino-.55*r1-.4*r2,.5)                     # 0 aço polido
pit=ss(.9,2.0,per(1.1,8,70,5)); fer=ss(.4,1.8,per(1.5,2,30,6)); g=per(.8,6,120,7)
mat(1+.10*g-.42*pit+.07*man-.10*fer,.46+.07*g+.30*pit+.12*fer,-1.6*pit+.25*g-.3*r1,1.0)                                  # 1 ferro antigo, com furinhos
mat(1+.05*g+.07*man-.10*r1+.12*r2,.24+.05*g+.07*man+.20*r1,.22*g-.5*r1-.3*r2+.3*per(1.2,3,20,8),.5)                      # 2 latão, bronze, ouro
w=per(1.3,2,60,9,.09,1.0); an=np.sin((X*7+.55*per(1.7,1,6,10,.25,1)*.35)*2*np.pi)*.5+.5; por=ss(1.2,2.2,per(.5,30,220,11,.05,1))
mat(1+.13*w+.20*(an-.5)-.30*por,.52+.05*w-.08*(an-.5)+.15*por,.35*w+.3*an-1.1*por,.55)                                   # 3 madeira (fibra na vertical)
cel=per(1.0,10,60,12); ru=np.abs(per(1.5,4,40,13)); vin=ss(.22,.02,ru)
mat(1+.10*cel-.32*vin+.09*man,.62+.06*cel+.14*vin,.6*cel-1.3*vin,.8)                                                      # 4 couro
u=(X*4)%1; v=(Y*4)%1; lo=np.abs(((X*4+Y*4)%2)-1); lo2=np.abs(((X*4-Y*4)%2)-1); tr=np.maximum(ss(.30,.62,lo),ss(.30,.62,lo2)); fio=.5+.5*np.sin((X*4+Y*4)*2*np.pi*7)*ss(.3,.6,lo)-.0
mat(.28+.86*tr+.10*per(.4,30,200,14)*tr,.80-.05*tr,2.2*tr+.35*fio,1.0)                                                   # 5 fita trançada em losangos
ma=per(1.8,1,30,15); ve=ss(.16,.0,np.abs(per(1.9,2,40,16))); 
mat(1+.12*ma+.22*ve+.04*g,.55+.08*g-.10*ve,.5*g+.3*ma-.6*pit,.7)                                                          # 6 pedra, osso, jade
mat(1+.05*per(.3,40,240,17)+.05*man+.55*r2,.34+.05*man+.05*fino-.08*r2,.10*per(.3,40,240,18)-.3*r2,.4)                    # 7 aço oxidado de arma (quase preto)
la=ss(-.6,1.2,per(1.4,3,50,19)); mat(1+.10*man-.38*ss(1.1,1.9,per(1.4,4,60,20))+.05*g,.50+.10*la,.5*ss(1.1,1.9,per(1.4,4,60,20))*-1+.12*g,.8)   # 8 tinta gasta
cor=[];rel=[]
for c,r,h in M:
    gx=(np.roll(h,-1,1)-np.roll(h,1,1)); gy=(np.roll(h,-1,0)-np.roll(h,1,0)); k=.55; n=np.dstack([-gx*k,gy*k,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2)[...,None]; cor.append(np.dstack([np.clip(c*.5,0,1),np.clip(r,0,1),np.zeros_like(c)])*255); rel.append((n*.5+.5)*255)
a=np.concatenate([np.dstack([q[...,0],q[...,1],np.full((N,N),128.)]) for q in cor]).astype('u1'); b=np.concatenate(rel).astype('u1')
for t in('selva','ruinas'): Image.fromarray(a).save(f'dados/{t}/matcor.webp',quality=92,method=6); Image.fromarray(b).save(f'dados/{t}/matrel.webp',quality=90,method=6)
print('materiais',len(M))
if len(sys.argv)>1: Image.fromarray(np.concatenate([np.concatenate([np.repeat(a[i*N:i*N+N,:,:1],3,2),b[i*N:i*N+N]]) for i in range(len(M))],1)).save('/tmp/c.jpg')
