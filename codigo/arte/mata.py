# Moldes em 3D para quem saiu da rodada e explora o mapa: árvores e moitas que de longe são retratos, e plantas, pedras e flores para o chão da mata.
# Saída: dados/<tema>/mata.bin (igual nos dois temas; o jogo escolhe o que usar em cada um). O jogo planta tudo em volta de quem anda (src/mata.js).
import sys; sys.path.insert(0,'/home/claude/arte'); _s=open('/home/claude/arte/cena.py').read(); exec(_s[:_s.index('# ---- distribuição')])
from pacote import Cano; import shutil
W=Cano(); X={}; rng=random.Random(77)
def solda(V,N,U,F,S,O):
    k=np.round(np.concatenate([V*1200,N*20,U*3000],1)).astype('i8'); _,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); G=inv[F]; seen={}; Q=np.empty(G.size,int)
    for i,v in enumerate(G.reshape(-1)): Q[i]=seen.setdefault(int(v),len(seen))
    o=np.empty(len(seen),int)
    for v,i in seen.items(): o[i]=ix[v]
    return V[o],N[o],U[o],Q,S[o],O[o]
def guarda(nome,partes,copa=None,extra=None):
    """partes: (grupo,V,N,U,F,balanço). O: quanto da luz do céu chega (0 dentro da copa, 1 fora)."""
    L=[]; T=np.concatenate([p[1] for p in partes]); alto=float(T[:,1].max()); raio=float(np.hypot(T[:,0],T[:,2]).max()); fo=[p[1] for p in partes if p[0]=='folha']; c=(np.concatenate(fo).min(0)+np.concatenate(fo).max(0))/2 if fo else np.array([0,alto/2,0]); r=np.ptp(np.concatenate(fo),axis=0)/2+.01 if fo else np.ones(3)
    for g,V,N,U,F,S in partes:
        V=np.asarray(V,float); N=np.asarray(N,float); U=np.asarray(U,float); F=np.asarray(F,int); S=np.broadcast_to(np.asarray(S,float),(len(V),)).copy()
        if g=='folha': d=(V-c)/r; q=np.linalg.norm(d,axis=1); O=np.clip(q,0,1)**1.6*(.62+.38*np.clip(d[:,1]*.5+.5,0,1)); n=d/np.maximum(q,1e-3)[:,None]; N=n*.75+N*.25; N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
        elif g=='casca': O=np.clip(1-.65*np.clip((V[:,1]-alto*.22)/(alto*.3),0,1),0,1)*(.55+.45*np.clip(V[:,1]/1.5,0,1)); U=U-np.floor(U.min(0))
        else: O=.45+.55*np.clip(V[:,1]/max(alto*.6,.05),0,1)
        V,N,U,F,S,O=solda(V,N,U,F,S,O); us=20.0 if g=='casca' else 1.0; n=dict(g=g,n=len(V),t=len(F)); n['p']=W.f(V,2e-3 if alto>3 else 6e-4); n['nn']=W.b(np.round(np.c_[N,np.zeros(len(N))]*127).astype(int),1,6); n['u']=W.f(U/us if g!='rocha' else U,1/4096 if us==1 else 1/8192); n['so']=W.b(np.round(np.c_[S.clip(0,1),O.clip(0,1)]*255).astype(int),0,6); n['i']=W.i(F); L.append(n)
    X[nome]=dict(L=L,alto=round(alto,3),raio=round(raio,3),**(extra or {})); print(nome,'alto %.1f raio %.1f'%(alto,raio),[(p['g'],p['n'],p['t']//3) for p in L])
sw=lambda V,g,s=1.0:(np.clip(V[:,1]/9,0,1)**1.4*.5+.35)*s if g=='folha' else np.clip(V[:,1]/12,0,1)**2*.25*s if g=='casca' else np.zeros(len(V))
def do_kit(nome,arq,**k):
    P=kit(arq,**k); s=k.get('sway',1); extra={}
    tr=[p for p in P if p[0]=='casca']
    if tr: V=tr[0][1]; b=V[(V[:,1]>.8)&(V[:,1]<2.2)]; b=b if len(b) else V; extra=dict(tr=round(float(np.percentile(np.hypot(b[:,0]-b[:,0].mean(),b[:,2]-b[:,2].mean()),70)),3),tc=[round(float(b[:,0].mean()),3),round(float(b[:,2].mean()),3)])
    guarda(nome,[(g,V,N,U,F,sw(V,g)) for g,V,N,U,F in P],extra=extra)
for i,(n,l,kp,g) in enumerate([('TwistedTree_1','ramo1',.40,1.45),('TallThick_1','ramo3',.40,1.46),('GiantPine_1','ramo2',.72,1.2),('TwistedTree_3','ramo1',.40,1.45)]): do_kit(f'arv{i}',n,bark=.13,keep=kp,grow=g,leaf=l)
do_kit('seca0','DeadTree_2',bark=.22); do_kit('seca1','DeadTree_4',bark=.22)
do_kit('moita0','Bush_Large',leaf='ramo1',keep=.62,grow=1.25); do_kit('moita1','Bush_Large',leaf='ramo3',keep=.62,grow=1.25,seed=2); do_kit('moita2','Bush_Long_1',leaf='ramo1',keep=.8,grow=1.2)
def moldes_de(f,nome):
    for g in G: G[g].clear()
    f(); L=G['folha']+G['capim']; b=0; V=[];N=[];U=[];F=[];S=[]
    for p in L: V.append(p[0]);N.append(p[1]);U.append(p[2]);F.append(p[3]+b);S.append(p[5]); b+=len(p[0])
    guarda(nome,[('folha',np.concatenate(V),np.concatenate(N),np.concatenate(U),np.concatenate(F),np.concatenate(S))])
for i in range(2): moldes_de(lambda:clump('banana',(0,0,0),1.0,(1,1,1)),f'banana{i}'); moldes_de(lambda:clump('filo',(0,0,0),1.0,(1,1,1)),f'filo{i}'); moldes_de(lambda:clump('feto',(0,0,0),1.0,(1,1,1)),f'feto{i}')
moldes_de(lambda:flowers((0,0,0),1,7,.10),'flor0'); moldes_de(lambda:flowers((0,0,0),3,7,.09),'flor1')
for i in(1,2,3,4): do_kit(f'pedra{i-1}','Rock_Medium_%d'%i,rock=.8)
for i in(1,2): do_kit(f'rochedo{i-1}','Rock_Big_%d'%i,rock=.42)
W.fecha(X,'dados/selva/mata.bin'); shutil.copy('dados/selva/mata.bin','dados/ruinas/mata.bin')
