# Junta a mão do céu (3 poses) e o bicho da névoa num pacote só, igual nos dois temas: dados/<tema>/gigante.bin
import sys; sys.path.insert(0,'/home/claude/arte'); import numpy as np, math; from pacote import Cano, ordem
import bpy
from mathutils.bvhtree import BVHTree; from mathutils import Vector
m=np.load('/tmp/mao.npz'); f=np.load('/tmp/fera.npz'); W=Cano(); X={}
def raios(n):
    i=np.arange(n)+.5; ph=np.arccos(1-2*i/n); th=math.pi*(1+5**.5)*i; return np.stack([np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)],1)
def ao(V,N,T,d):
    b=BVHTree.FromPolygons(V.tolist(),T.tolist()); R=raios(64); o=np.empty(len(V))
    for i,(v,n) in enumerate(zip(V,N)):
        r=R[(R@n)>.1]; k=(r@n); h=np.array([b.ray_cast(Vector(v+n*d*.004),Vector(q),d)[0] is not None for q in r]); o[i]=(k*(~h)).sum()/k.sum()
    return o
def normais(V,T):
    n=np.zeros_like(V); c=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); [np.add.at(n,T[:,i],c) for i in range(3)]; return n/(np.linalg.norm(n,axis=1)[:,None]+1e-12)
def poe(nome,V,N,a,T,o=None,F=None,passo=3e-4):
    if o is None: o,(F,)=ordem(T.reshape(-1))
    q=np.concatenate([N*127,(a*127)[:,None]],1); X[nome]=dict(n=len(o),t=len(F),p=W.f(V[o],passo),nn=W.b(np.round(q[o]),1,7),i=W.i(F)); return o,F
h=m['H_hand_r']; T=m['T']; o=F=None
for k in('aponta','aberta','fecha'):
    V=m[k]-h; V=np.stack([-V[:,1],-V[:,0],-V[:,2]],1)/.2275; T2=T
    N=normais(V,T2)
    if k=='aponta' and (N*(V-V.mean(0))).sum()<0: T=T2=T[:,::-1]; N=-N
    o,F=poe('mao_'+k,V,N,ao(V,N,T2,.35),T2,o,F); print(k,V.min(0).round(2),V.max(0).round(2),'ponta do indicador',V[np.argmax(V[:,1])].round(3))
for k,n in(('c','fera_cima'),('b','fera_baixo')): poe(n,f[k+'0'],f[k+'1'],np.clip(f[k+'3'],0,1),f[k+'2'])
X['olhos']=[[round(float(v),3) for v in e] for e in f['olhos']]
for t in('selva','ruinas'): W.fecha(X,f'dados/{t}/gigante.bin')
