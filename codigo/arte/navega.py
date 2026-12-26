# Mapa de onde dá para andar fora da arena: altura do chão e o que é sólido, tirados do próprio cenário já pronto.
# Saída: dados/<tema>/anda.bin (altura em 16 bits + 1 byte de passagem, grade de 0,5 m) e um desenho em /tmp para conferir.
import numpy as np,json,sys
from scipy import ndimage as nd
from scipy.interpolate import LinearNDInterpolator
P=.5; L=60.0; N=int(2*L/P); RI,RE=24.2,43.0   # passo, meio lado, raio de dentro (borda da arena) e de fora
def tema(t):
    man=json.load(open(f'dados/{t}/mundo.json')); B=open(f'dados/{t}/mundo.bin','rb').read(); T=man['terreno']; E=man['escala']
    tv=np.frombuffer(B,'<f4',T['n']*3,T['v']).reshape(-1,3); g=(np.arange(N)+.5)*P-L; X,Z=np.meshgrid(g,g); h=LinearNDInterpolator(tv[:,[0,2]],tv[:,1])(X,Z); fora=np.isnan(h); h=np.nan_to_num(h)
    piso=h.copy(); solido=np.zeros((N,N),bool); alto=np.zeros((N,N),bool); degrau=np.full((N,N),-9.); rg=np.random.RandomState(1)
    for q in man['grupos']:
        if q['g'] not in('casca','rocha','pedra','lisa'): continue
        v=np.frombuffer(B,'<i2',q['n']*8,q['v']).reshape(-1,8)[:,:3]*E; f=np.frombuffer(B,'<u2' if q['w']==2 else '<u4',q['t'],q['i']).reshape(-1,3).astype(int); A,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]]
        ar=np.linalg.norm(np.cross(b-A,c-A),axis=1)/2; n=np.ceil(ar*90).astype(int).clip(1,4000); k=np.repeat(np.arange(len(f)),n); r1=np.sqrt(rg.rand(len(k)))[:,None]; r2=rg.rand(len(k))[:,None]; p=A[k]*(1-r1)+b[k]*r1*(1-r2)+c[k]*r1*r2
        i=np.floor((p[:,0]+L)/P).astype(int); j=np.floor((p[:,2]+L)/P).astype(int); ok=(i>=0)&(i<N)&(j>=0)&(j<N); i,j,y=i[ok],j[ok],p[ok,1]; d=y-h[j,i]
        solido[j[(d>.42)&(d<1.75)],i[(d>.42)&(d<1.75)]]=True; alto[j[(d>1.2)&(d<3.4)],i[(d>1.2)&(d<3.4)]]=True; m=(d>-.05)&(d<=.42); np.maximum.at(degrau,(j[m],i[m]),d[m])
    piso=np.where((degrau>0)&~solido,h+degrau.clip(0,.42),h); piso=nd.median_filter(piso,3)*.6+h*.4   # pedra baixa: pisa por cima
    r=np.hypot(X,Z); gx=np.abs(np.gradient(h,P,axis=1)); gz=np.abs(np.gradient(h,P,axis=0)); ing=np.hypot(gx,gz)>1.15
    livre=~nd.binary_dilation(solido|alto,np.ones((3,3)))&~ing&~fora&(r<RE)&(r>RI-1.2); 
    if t=='selva': livre&=h>-1.25     # na lagoa dá para entrar até a cintura
    lab,_=nd.label(livre); anel=lab[(r>RI)&(r<RI+2)&livre]; c=np.bincount(anel); c[0]=0; livre=lab==c.argmax(); livre=nd.binary_opening(livre,iterations=1)|(livre&(r<RI+3)); lab,_=nd.label(livre); anel=lab[(r>RI)&(r<RI+2)&livre]; c=np.bincount(anel); c[0]=0; livre=lab==c.argmax()
    print(t,'dá para andar em %.0f m², raio até %.0f m'%(livre.sum()*P*P,r[livre].max()),'altura',piso[livre].min().round(2),piso[livre].max().round(2))
    H=np.round(piso*100).clip(-3000,3000).astype('<i2'); open(f'dados/{t}/anda.bin','wb').write(H.tobytes()+np.packbits(livre.astype('u1').reshape(-1),bitorder='little').tobytes()+np.packbits(alto.astype('u1').reshape(-1),bitorder='little').tobytes()); json.dump(dict(n=N,p=P,l=L,ri=RI,re=RE),open(f'dados/{t}/anda.json','w'))
    im=np.zeros((N,N,3),'u1'); im[...]=(np.clip((h+3)/12,0,1)*120+30)[...,None]; im[solido]=(200,80,40); im[alto]=(120,60,200); im[livre]=im[livre]*.5+np.array([20,120,40]); im[(r>21.8)&(r<22.3)]=(255,220,80); return im,livre,piso
if __name__=='__main__':
    import cv2
    I=[tema(t)[0] for t in('selva','ruinas')]; cv2.imwrite('/tmp/c.jpg',cv2.resize(np.concatenate(I,1)[...,::-1],None,fx=3.2,fy=3.2,interpolation=cv2.INTER_NEAREST))
