# Compacta o cenário para o celular: posições em 16 bits, luz em 8 bits, dividido em setores.
import numpy as np,cv2,json,sys; from PIL import Image
c=dict(np.load('/tmp/assada.npz')); K='ext/tilakverse-assets/quaternius/stylized-nature-megakit/glTF/'; ESC=80/32767; NS=10
blobs=[];off=0;man={'grupos':[],'escala':ESC}
def push(a):
    global off
    b=a.tobytes(); b+=b'\0'*(-len(b)%4); o=off; blobs.append(b); off+=len(b); return o
from cena_h import H,AGUA
for g,us in(('folha',1.0),('casca',20.0),('rocha',1.0),('longe',1.0),('capim',1.0),('menu',1.0)):
    V,U,F,T,S,L=[c[g+k] for k in 'VUFTSL']; ce=V[F].mean(1); keep=np.ones(len(F),bool)
    if g in('casca','rocha'): keep&=(V[F][...,1]-H(V[F][...,0],V[F][...,2])).max(1)>-.12      # enterrados não aparecem
    r=np.hypot(ce[:,0],ce[:,2]); keep&=r<82; F=F[keep]; ce=ce[keep]; a=((np.arctan2(ce[:,0],ce[:,2])/(2*np.pi)+1)%1*(5 if g=='capim' else 1 if g=='menu' else NS)).astype(int)
    lt=np.sqrt(np.clip(L*T/8,0,1))
    for s in range(NS):
        f=F[a==s]
        if not len(f): continue
        ix,inv=np.unique(f,return_inverse=True); f=inv.reshape(-1,3); n=len(ix); v=V[ix]
        # reordena os triângulos do campo para fora: quem está na frente tapa o resto e sobra menos para pintar
        d=np.hypot(v[f][...,0].mean(1),v[f][...,2].mean(1)); f=f[np.argsort(d)]
        buf=np.zeros(n,dtype=[('p','<i2',3),('s','u1'),('x','u1'),('u','<u2',2),('l','u1',3),('y','u1')]); buf['p']=np.round(v/ESC).clip(-32767,32767); buf['s']=(S[ix].clip(0,1)*255); u=U[ix].copy()
        if g=='casca': u-=np.floor(u.min(0))
        buf['u']=(u/us).clip(0,1)*65535; buf['l']=np.round(lt[ix]*255)
        idx=f.astype('<u2' if n<65536 else '<u4'); man['grupos'].append(dict(g=g,n=n,v=push(buf),i=push(idx),t=int(idx.size),w=idx.itemsize,us=us,lo=v.min(0).tolist(),hi=v.max(0).tolist()))
    print(g,'triângulos',len(F))
V,N,F=c['tV'],c['tN'],c['tF']; man['terreno']=dict(n=len(V),v=push(V.astype('<f4')),nn=push(N.astype('<f4')),l=push(np.round(np.sqrt(np.clip(c['tL']/4,0,1))*255).astype('u1')),i=push(F.astype('<u2')),t=int(F.size),mapa=46.0)
# água: profundidade por ponto
xs=np.linspace(-31,34,100);zs=np.linspace(-63.5,-20,76); X,Z=np.meshgrid(xs,zs); D=(AGUA-H(X,Z)); man['agua']=dict(nx=100,nz=76,x=[-31,34],z=[-63.5,-20],y=AGUA,d=push(D.astype('<f4')))
open('dados/mundo.bin','wb').write(b''.join(blobs)); json.dump(man,open('dados/mundo.json','w')); print('mundo.bin',off/1e6,'MB',len(man['grupos']),'grupos')
# mapa do chão: luz + quanto tem de relva
R=1024; g=(np.arange(R)+.5)/R*92-46; X,Z=np.meshgrid(g,g); r=np.hypot(X,Z); from cena_h import noise,E
n=noise(X,Z,2.3,5)*.5+noise(X,Z,.9,6)*.3+noise(X,Z,.35,7)*.2; big=noise(X,Z,7.5,8)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
A=ss(20.6,23.2,r+(n-.5)*4.5); A=np.maximum(A,ss(.545,.70,big*.62+n*.42)*.92*ss(4,10,r)); A*=ss(1.015,1.07,E(X,Z)+(n-.5)*.05)*(1-ss(-60,-62,Z)*0)
m=np.dstack([np.sqrt(np.clip(c['chaoL']/4,0,1))*255,40+A*215]).astype('u1'); Image.fromarray(m,'RGBA').save('dados/chao.webp',quality=90,exact=True,method=6)
q=dict(quality=84,method=6)
at=cv2.imread('tex/longe.png',-1); Image.fromarray(cv2.cvtColor(at,cv2.COLOR_BGRA2RGBA)).save('dados/longe.webp',exact=True,alpha_quality=88,**q)
at=cv2.imread('tex/atlas.png',-1); Image.fromarray(cv2.cvtColor(at,cv2.COLOR_BGRA2RGBA)).save('dados/folhas.webp',exact=True,alpha_quality=90,**q)
for a,b,s in(('tex/terra.png','terra',1024),('tex/relva.png','relva',1024),(K+'Rocks_Diffuse.png','rochas',1024),('tex/parede.png','parede',1024),(K+'Bark_TwistedTree.png','casca',512)): Image.open(a).convert('RGB').resize((s,s),Image.LANCZOS).save(f'dados/{b}.webp',**q)
# água: relevo das ondas que se repete; e fios da cachoeira
def per(n,b,lo,hi,seed,ax=1,ay=1):
    rg=np.random.RandomState(seed); fx=np.fft.fftfreq(n)[None]*n*ax; fy=np.fft.fftfreq(n)[:,None]*n*ay; f=np.hypot(fx,fy); f[0,0]=1; a=np.real(np.fft.ifft2(np.fft.fft2(rg.randn(n,n))*f**-b*np.exp(-(f/hi)**2)*(1-np.exp(-(f/lo)**2)))); return a/a.std()
h=per(512,1.25,3,60,1); dx=(np.roll(h,-1,1)-np.roll(h,1,1)); dy=(np.roll(h,-1,0)-np.roll(h,1,0)); k=.42/dx.std(); nn=np.dstack([-dx*k,-dy*k,np.ones_like(h)]); nn/=np.linalg.norm(nn,axis=2)[...,None]; Image.fromarray(((nn*.5+.5)*255).astype('u1')).save('dados/ondas.webp',quality=92,method=6)
f1=per(512,1.0,2,200,2,1,7); f2=per(512,1.0,4,240,3,1,3.2); sp=per(512,.8,6,200,4); foam=np.clip(.5+.23*f1+.12*f2,0,1); Image.fromarray(np.dstack([foam*255,np.clip(.5+.25*sp,0,1)*255,np.clip(.5+.27*per(512,1.5,1.5,90,5),0,1)*255]).astype('u1')).save('dados/espuma.webp',quality=88,method=6)
