# Monta as ruínas realistas, calcula a luz do céu e do rebatimento em cada ponto e grava /home/claude/real/www/real.bin + texturas.
import sys,os,json,subprocess,time,numpy as np,cv2; from PIL import Image; from scipy.spatial import cKDTree
R='/home/claude/arte/real/'; PH='/home/claude/arte/ph/'; OUT='/home/claude/real/www/real/'; os.makedirs(OUT,exist_ok=True); rng=np.random.RandomState(11)
Z=np.load(R+'pecas.npz',allow_pickle=True); PC={n:tuple(Z[f'{i}{c}'] for c in 'PNUF')+(str(Z['mats'][i]),) for i,n in enumerate(Z['nomes'])}
def ruido(x,z,s=1.,seed=0):
    v=0; a=1
    for o in range(4): f=.05*s*2**o; v+=a*np.sin(x*f*1.7+seed+np.sin(z*f*1.3+o*2.1+seed)*1.4)*np.cos(z*f*1.9+o+np.sin(x*f*1.1+seed*1.7)*1.2); a*=.5
    return v
def alt(x,z):
    r=np.hypot(x,z); k=np.clip((r-24)/10,0,1); k=k*k*(3-2*k); m=np.clip((r-48)/45,0,1)**1.5; return k*(ruido(x,z)*.55+.25)+m*(9+5*ruido(x,z,.5,3))-.05*k
G={}
def poe(mat,P,N,U,F,extra=None): G.setdefault(mat,[]).append((P,N,U,F,extra))
def divide(P,N,U,F,L):
    for _ in range(9):
        E=np.stack([np.linalg.norm(P[F[:,(k+1)%3]]-P[F[:,k]],axis=1) for k in range(3)],1); m=E.max(1)>L
        if not m.any(): break
        k=E[m].argmax(1); f=F[m]; i=np.arange(len(f)); a,b,c=f[i,k],f[i,(k+1)%3],f[i,(k+2)%3]; key=np.sort(np.stack([a,b],1),1); u,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.reshape(-1); n0=len(P); P=np.concatenate([P,(P[u[:,0]]+P[u[:,1]])/2]); q=N[u[:,0]]+N[u[:,1]]; N=np.concatenate([N,q/(np.linalg.norm(q,axis=1)[:,None]+1e-9)]); U=np.concatenate([U,(U[u[:,0]]+U[u[:,1]])/2]); d=n0+inv; F=np.concatenate([F[~m],np.stack([a,d,c],1),np.stack([d,b,c],1)])
    return P,N,U,F
def rot(yaw,tx=0,tz=0):
    c,s=np.cos(yaw),np.sin(yaw); Y=np.array([[c,0,s],[0,1,0],[-s,0,c]]); a,b=np.cos(tx),np.sin(tx); X=np.array([[1,0,0],[0,a,-b],[0,b,a]]); a,b=np.cos(tz),np.sin(tz); Zz=np.array([[a,-b,0],[b,a,0],[0,0,1]]); return Y@X@Zz
def peca(nome,x,z,yaw=0,e=1.,y=None,tx=0,tz=0,centro=False,quebra=None,L=1.1,chao=True):
    for n in [k for k in PC if k==nome or k.startswith(nome+'#') or k.startswith(nome+':')]:
        P,N,U,F,m=PC[n]; P=P.astype(float)
        if centro: P=P-[ (P[:,0].min()+P[:,0].max())/2,0,(P[:,2].min()+P[:,2].max())/2 ]
        P,N,U,F=divide(P,N,U,F,L/e) if L else (P,N,U,F); M=rot(yaw,tx,tz); Q=P*e@M.T; y0=(alt(x,z) if chao else 0) if y is None else y; Q=Q+[x,y0,z]; Nn=N@M.T
        if quebra is not None:
            h=quebra(Q[:,0],Q[:,2]); fora=Q[:,1]>h; Q[:,1]=np.where(fora,h+(Q[:,1]-h)*.03,Q[:,1]); f=fora[F].all(1); Nn=np.where((fora)[:,None],[0,1,0],Nn)
        poe(m,Q,Nn,U,F)
def polar(a,r): return np.sin(a)*r,np.cos(a)*r
# ---- piso da arena e chão
def disco(R0,R1,nr,na,mat,h,uvs):
    rr=np.linspace(R0,R1,nr) if R0>0 or nr<40 else np.linspace(R0,R1,nr); A=np.linspace(0,2*np.pi,na,endpoint=False); X=np.sin(A)[None]*rr[:,None]; Zz=np.cos(A)[None]*rr[:,None]; Y=h(X,Zz); P=np.stack([X,Y,Zz],-1).reshape(-1,3); e=.15; N=np.stack([-(h(X+e,Zz)-h(X-e,Zz))/(2*e),np.ones_like(X),-(h(X,Zz+e)-h(X,Zz-e))/(2*e)],-1).reshape(-1,3); N/=np.linalg.norm(N,axis=1)[:,None]; U=P[:,[0,2]]/uvs; i,j=np.meshgrid(np.arange(nr-1),np.arange(na),indexing='ij'); a=i*na+j; b=i*na+(j+1)%na; c=a+na; d=b+na; poe(mat,P,N,U,np.concatenate([np.stack([a,c,b],-1).reshape(-1,3),np.stack([b,c,d],-1).reshape(-1,3)]))
disco(0.01,22.4,30,110,'piso',lambda x,z:.012*ruido(x,z,6,1),3.2)
rr=np.concatenate([np.linspace(22.2,34,16),np.linspace(35.5,66,20),np.linspace(70,150,14)]); A=np.linspace(0,2*np.pi,190,endpoint=False); X=np.sin(A)[None]*rr[:,None]; Zz=np.cos(A)[None]*rr[:,None]; Y=alt(X,Zz)-.03; e=.3; N=np.stack([-(alt(X+e,Zz)-alt(X-e,Zz))/(2*e),np.ones_like(X),-(alt(X,Zz+e)-alt(X,Zz-e))/(2*e)],-1).reshape(-1,3); N/=np.linalg.norm(N,axis=1)[:,None]; P=np.stack([X,Y,Zz],-1).reshape(-1,3); na=190; i,j=np.meshgrid(np.arange(len(rr)-1),np.arange(na),indexing='ij'); a=i*na+j; b=i*na+(j+1)%na; c=a+na; d=b+na; poe('chao',P,N,P[:,[0,2]]/2.6,np.concatenate([np.stack([a,c,b],-1).reshape(-1,3),np.stack([b,c,d],-1).reshape(-1,3)]))
# beira da arena: blocos de pedra soltos, gastos e tortos
for k in range(64):
    a=k/64*2*np.pi; 
    if rng.rand()<.16: continue
    w=2.02+rng.rand()*.10; hh=.26+rng.rand()*.10; dd=.72+rng.rand()*.2; b=.045; x,z=polar(a,22.65+rng.randn()*.07); P=[];N=[];U=[];F=[]
    for ax in range(3):
        for sg in(-1,1):
            n=np.zeros(3); n[ax]=sg; u=np.roll(n,1)*sg; v=np.cross(n,u); s=np.array([w,hh*2,dd])/2; q=len(P)
            for i in range(5):
                for j in range(3): p=n+u*(i/2-1)+v*(j-1.); p2=p*s; bord=(np.abs(p)>.99).sum(); p2=p2*(1-(bord-1)*b/np.array([w,hh*2,dd])*1.6)+rng.randn(3)*.006; P.append(p2); nn=p/np.maximum(np.abs(p).max(),1e-6); nn=n+.35*(p-n)*(np.abs(p-n)>.99); N.append(nn/np.linalg.norm(nn)); U.append(np.array([p2@u,p2@v])/1.6+rng.rand()*.01+k*.37)
            for i in range(4):
                for j in range(2): o=q+i*3+j; F+=[(o,o+3,o+1),(o+1,o+3,o+4)]
    P=np.array(P);N=np.array(N);U=np.array(U);F=np.array(F); fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); m=(fn*N[F[:,0]]).sum(1)<0; F[m]=F[m][:,::-1]; M=rot(a+rng.randn()*.03,rng.randn()*.03,rng.randn()*.03); poe('bloco',P@M.T+[x,.0+rng.randn()*.02,z],N@M.T,U,F)
# ---- muralha quebrada em volta
def q_(h0,amp,seed,ini=None): return lambda x,z:np.maximum(.45,np.round((h0+amp*.8*ruido(x,z,3.2,seed)+amp*.35*np.sign(ruido(x,z,13,seed+4)))/.42)*.42)+.05*np.sin(x*9+z*7+seed)
ent=[]   # entulho
def muro(nome,a,r,comp,larg,giro=0,**k):
    x,z=polar(a,r); yaw=a+giro+np.pi/2; peca('f:'+nome,x,z,yaw,centro=True,y=alt(x,z)-.35,L=.62 if k.get('quebra') else 1.1,**k)
    for _ in range(int(comp*1.6)): t=(rng.rand()-.5)*comp; q=(rng.rand()-.5)*larg*2.4; d=np.array([np.sin(yaw),np.cos(yaw)]); e=np.array([np.cos(yaw),-np.sin(yaw)]); ent.append((x+d[0]*t+e[0]*q,z+d[1]*t+e[1]*q))
S=np.pi   # norte (de frente para quem começa) = -z
muro('wall_thin_gate_01',S,33,7.4,2.6); muro('wall_thin_straight_02',S+.36,34.5,14.8,2.6,.08); muro('wall_thin_straight_02',S-.36,34.5,14.8,2.6,-.08,quebra=q_(6.8,1.2,2)); muro('wall_thin_straight_01',S-.80,35,14.8,2.6,quebra=q_(4.2,1.6,5)); peca('f:tower_round',*polar(S+.80,39),yaw=.6,centro=True,y=-.4,L=1.3)
muro('wall_walkway_straight_01',S+1.32,34,14.6,3.4,np.pi,quebra=q_(7.2,.8,7)); muro('wall_thick_straight_02',S+1.78,33.5,14.6,4.2,quebra=q_(5.0,2.2,9)); muro('wall_thin_straight_03',S-1.27,33,7.4,2.6,quebra=q_(3.6,1.6,4)); muro('wall_walkway_straight_01',S-1.75,34.5,14.6,3.4,np.pi,quebra=q_(5.8,1.8,1)); muro('wall_thick_end_02',S-2.18,32,4.8,4.2,quebra=q_(6.2,1.5,6)); muro('wall_thin_straight_01',S+2.55,36,14.8,2.6,quebra=q_(2.8,1.4,8)); peca('f:tower_round',*polar(S-2.62,46),yaw=2.6,centro=True,y=.2,L=1.3,quebra=q_(8.5,2.6,3))
for k,(dx,h) in enumerate(((-9.5,8.4),(9.5,6.0),(-13.5,3.0),(13.5,8.4))): x,z=dx,-27.5-abs(dx)*.12; peca('f:wall_thin_corner_01',x,z,k*1.6,.5,centro=True,y=-.2,quebra=q_(h*.55,.3,k),L=.8)
# colosso atrás do portão, meio engolido pelo mato
peca('gothic_statue',0,-54,0,16.5,y=alt(0,-54)+21.0,L=None); peca('f:tower_round',0,-55.5,.3,1.0,centro=True,y=alt(0,-54)-9.6,L=1.3)
# ---- pedras
MS=[k for k in PC if k.startswith('rock_moss')]
for x,z in ent: e=.16+rng.rand()**2.2*.55; peca(('mini_' if e<.42 else '')+MS[rng.randint(len(MS))],x,z,rng.rand()*6.28,e,y=alt(x,z)+e*.12,tx=rng.randn()*.5,tz=rng.randn()*.5,L=None)
def livre(x,z,L,d): return all((x-a)**2+(z-b)**2>d*d for a,b in L)
MU=[(P[:,0].mean(),P[:,2].mean()) for m in('parede',) for P,*_ in G[m]]; MP=np.concatenate([P[:,[0,2]] for P,*_ in G['parede']]); TM=cKDTree(MP); pos=[]
for k in range(70):
    a=rng.rand()*6.28; r=26+rng.rand()**.8*50; x,z=polar(a,r)
    if TM.query((x,z))[0]<2.2 or not livre(x,z,pos,4) or abs(x)<9 and z<-24 and z>-66: continue
    pos.append((x,z)); q=rng.rand(); e=.6+rng.rand()*1.1
    if q<.34: peca('namaqualand_boulder_05',x,z,rng.rand()*6.28,e*2.1,y=alt(x,z)-.12*e*2,L=.9)
    elif q<.55: peca('boulder_01',x,z,rng.rand()*6.28,e*1.3,y=alt(x,z)-.15*e,L=.9)
    else: [peca(MS[rng.randint(len(MS))],x+rng.randn()*1.3,z+rng.randn()*1.3,rng.rand()*6.28,(.5+rng.rand()*.8)*e,y=alt(x,z)+.1,L=None) for _ in range(3)]
for a,r,e in((.9,62,2.6),(2.2,66,3.0),(4.4,64,2.8),(5.6,60,2.4)): x,z=polar(a,r); peca('namaqualand_cliff_01',x,z,a+np.pi,e,y=alt(x,z)-1,L=None)
# ---- árvores
CO=[dict(np.load(f'{R}copa{k}.npz')) for k in range(2)]; arv=[]
def arvore(k,x,z,yaw,e):
    y=alt(x,z)-.1; peca(f'island_tree_0{k+1}',x,z,yaw,e,y=y,L=None); C=CO[k]; M=rot(yaw); c=C['cen']*e@M.T+[x,y,z]; ce=C['centro']*e@M.T+[x,y,z]; l=float(C['lado'])*e*.62; P=[];N=[];U=[];F=[]
    for i,p in enumerate(c):
        n0=p-ce; n0[1]+=.8*e; n0/=np.linalg.norm(n0)+1e-9
        for g in range(2):
            a=rng.rand()*6.28; u=np.array([np.cos(a),rng.randn()*.35,np.sin(a)]); u/=np.linalg.norm(u); v=np.cross(u,[rng.randn(),.2,rng.randn()]); v=np.array([0,1,0])*.8+v*.5 if g else v; v-=u*(u@v); v/=np.linalg.norm(v)+1e-9; o=len(P); at=rng.randint(4); s=l*(.8+rng.rand()*.45)
            for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)): q=p+(u*sx+v*sy)*s; P.append(q); nn=n0+.45*(q-p)/s; N.append(nn/np.linalg.norm(nn)); U.append(((at+.5+sx*.5)/4,(k+.5-sy*.5)/2))
            F+=[(o,o+1,o+2),(o,o+2,o+3)]
    poe('copa',np.array(P),np.array(N),np.array(U),np.array(F),np.array(P)[:,1]); arv.append((x,z))
for a,r,e in((S+.62,29.5,2.3),(S-.60,30.5,2.6),(S+1.55,30,2.0),(S-1.05,40,3.0),(S-1.48,28.6,1.7),(S+2.15,31,2.6),(S-2.45,30,2.2),(S+2.9,33,2.8),(S+.30,58,3.4),(S-.33,60,3.6),(S+.5,60,3.4),(S-.55,57,3.2),(S+1.0,55,3.3),(S+1.4,54,3.5),(S-1.3,56,3.3),(S-1.75,55,3.5),(S+1.95,52,3.2),(S-2.2,58,3.2),(S+2.4,54,3.4),(S-2.85,56,3.5),(S+2.75,58,3.0)): x,z=polar(a,r); arvore(rng.randint(2),x,z,rng.rand()*6.28,e)
for a,r,e,n in((S-.95,26.2,2.6,'dead_tree_trunk'),(S+1.12,27,2.0,'dead_tree_trunk_02'),(S+2.35,26.5,2.4,'dead_tree_trunk'),(S-2.05,28,1.9,'dead_tree_trunk_02')): x,z=polar(a,r); peca(n,x,z,rng.rand()*6.28,e,y=alt(x,z)+.1,L=.9)
for _ in range(9): x,z=polar(rng.rand()*6.28,27+rng.rand()*25); peca('tree_stump_01',x,z,rng.rand()*6.28,1+rng.rand()*.8,L=None)
for _ in range(60): x,z=polar(rng.rand()*6.28,23.5+rng.rand()*22); peca('dry_branches_medium_01_'+'abc'[rng.randint(3)],x,z,rng.rand()*6.28,1.6+rng.rand()*1.6,y=alt(x,z)+.06,tx=0,L=None)
for _ in range(60):
    x,z=polar(rng.rand()*6.28,24.2+rng.rand()**1.3*24)
    if TM.query((x,z))[0]>1.0: peca('fern_02_'+'abcd'[rng.randint(4)],x,z,rng.rand()*6.28,1.5+rng.rand()*1.3,L=None)
# hera nos muros
def hera(n):
    W=[(P,N) for P,N,U,F,e in G['parede']]; P=np.concatenate([w[0] for w in W]); N=np.concatenate([w[1] for w in W]); ok=np.where((np.abs(N[:,1])<.3)&(P[:,1]>.6)&(np.hypot(P[:,0],P[:,2])<44)&((P[:,[0,2]]*N[:,[0,2]]).sum(1)<0))[0]; Q=[];NN=[];U=[];F=[]; c=[]
    for i in rng.permutation(ok):
        if len(c)>=n: break
        p,m=P[i],N[i].copy(); m[1]=0; m/=np.linalg.norm(m)
        if ruido(p[0],p[2],5,2)+ (3.2-p[1])*.22<.25 or not all(np.linalg.norm(p-q)>.75 for q in c): continue
        c.append(p); u=np.cross([0,1,0],m); s=1.0+rng.rand()*.9; g=rng.rand()*6.28; o=len(Q); ca,sa=np.cos(g),np.sin(g)
        for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)): a,b=(ca*sx-sa*sy)*s,(sa*sx+ca*sy)*s; Q.append(p+m*(.05+.03*rng.rand())+u*a+np.array([0,b,0])); nn=m+.35*(u*a+np.array([0,b,0]))/s; NN.append(nn/np.linalg.norm(nn)); U.append((.5+sx*.5,.5+sy*.5))
        F+=[(o,o+1,o+2),(o,o+2,o+3)]
    poe('hera',np.array(Q),np.array(NN),np.array(U),np.array(F)); print('hera',len(c))
hera(170)
# ---- capim em cartões cruzados e folhas secas (instâncias)
cap=[];sec=[]
while len(cap)<8200:
    x,z=polar(rng.rand()*6.28,22.9+rng.rand()**1.15*62); q=ruido(x,z,4,5)
    if TM.query((x,z))[0]<.8 or q<-.35+rng.rand()*.6-.35*(np.hypot(x,z)<25): continue
    cap.append((x,alt(x,z)-.06,z,(.55+rng.rand()*.7)*(1.25 if q>.5 else 1),rng.rand()*6.28,rng.randint(4)))
while len(sec)<3600: x,z=polar(rng.rand()*6.28,(rng.rand()**.6)*36); sec.append((x,(alt(x,z) if np.hypot(x,z)>22.4 else .012)+.015+rng.rand()*.03,z,.10+rng.rand()*.09,rng.rand()*6.28,rng.randint(4)))
longe=[]
while len(longe)<230: a=rng.rand()*6.28; r=66+rng.rand()**.8*70; x,z=polar(a,r); longe.append((x,alt(x,z)-.4,z,13+rng.rand()*7,rng.rand()*6.28,rng.randint(4)))
longe.sort(key=lambda v:v[0]**2+v[2]**2)
# ---- luz
hdr=cv2.imread(PH+'polyhaven-hdris-pure-skies/drackenstein_quarry_puresky/drackenstein_quarry_puresky_2k.hdr',cv2.IMREAD_UNCHANGED)[...,::-1].astype('f4'); Hh,Ww,_=hdr.shape; lu=hdr@np.array([.2126,.7152,.0722]); iy,ix=np.unravel_index(lu.argmax(),lu.shape); el=90-(iy+.5)/Hh*180; print('sol do céu: altura %.1f'%el,'brilho',lu.max()); el=max(el,19.)
azs=S+.42; SOL=np.array([np.sin(azs)*np.cos(np.radians(el)),np.sin(np.radians(el)),np.cos(azs)*np.cos(np.radians(el))]); gira=int(round((azs/(2*np.pi)+.5)*Ww))-ix; hdr=np.roll(hdr[:,:],gira,1); hdr=np.minimum(hdr,60)
w=np.cos((np.arange(Hh)+.5)/Hh*np.pi-np.pi/2)[:,None,None]; med=(np.minimum(hdr,8)*w)[:Hh//2].sum((0,1))/(w[:Hh//2].sum()*Ww); esc=.55/med.mean(); hdr*=esc; print('céu médio',med*esc)
SKY=np.zeros((36,128,3),'f4'); lim=np.minimum(hdr,3.2)
for j in range(36): e0=90-(j+.5)/36*100; y=int(np.clip((90-e0)/180*Hh,0,Hh//2-2)); SKY[j]=cv2.resize(cv2.blur(lim,(33,9))[y:y+1],(128,1),interpolation=cv2.INTER_AREA)[0] if e0>-1 else SKY[j-1]*.8
SC=np.array([5.4,4.35,3.05]); src=open('luz.c').read().replace('st[512]','st[4096]').replace('*15.99f;c[b','*15.99f;b=b<0?0:b>15?15:b;c[b'); src=src.replace("L=(V){SC.x*w*vis+a.x*1.12f,SC.y*w*vis+a.y*1.12f,SC.z*w*vis*.92f+a.z*1.05f}","L=a").replace("L=(V){SC.x*vis+a.x,SC.y*vis+a.y,SC.z*vis+a.z}","L=a"); assert src.count('L=a;')==2; open('/tmp/luzr.c','w').write(src); subprocess.run('gcc -O3 -march=native -ffast-math -fopenmp -w /tmp/luzr.c -o /tmp/luzr -lm',shell=True,check=True)
MED=dict(piso=(.30,.27,.22),chao=(.16,.13,.09),bloco=(.3,.28,.24),copa=(.12,.13,.05),hera=(.10,.13,.05)); M={}
for k,L in G.items():
    P=[];N=[];U=[];F=[];o=0
    for p,n,u,f,e in L: P.append(p);N.append(n);U.append(u);F.append(f+o);o+=len(p)
    M[k]=[np.concatenate(P).astype('f4'),np.concatenate(N).astype('f4'),np.concatenate(U).astype('f4'),np.concatenate(F).astype('u4')]
print({k:len(v[3]) for k,v in M.items()},'total',sum(len(v[3]) for v in M.values()))
AT=Image.new('RGBA',(2048,1024)); yy,xx=np.mgrid[0:512,0:512]/511.-.5; rad=np.hypot(xx,yy)*2+.14*np.sin(np.arctan2(yy,xx)*7)*np.cos(np.arctan2(yy,xx)*3)+cv2.GaussianBlur(np.random.RandomState(2).randn(512,512),(0,0),9)*5.5+cv2.GaussianBlur(np.random.RandomState(5).randn(512,512),(0,0),26)*9
for k in range(2):
    for a in range(4): z=np.array(Image.open(f'{R}copa{k}{a}.png').convert('RGBA')); z[...,3]=(z[...,3]*np.clip((.96-rad)/.08,0,1)).astype('u1'); AT.paste(Image.fromarray(z),(a*512,k*512))
def sangra(im):
    z=np.array(im); a=z[...,3]; c=z[...,:3].astype('f4'); w=(a>200).astype('f4'); acc=c*w[...,None]; s=w.copy()
    for r in(3,9,25,65): b=cv2.blur(acc,(r,r)); q=cv2.blur(s,(r,r)); m=(w==0)&(q>1e-4); c=np.where(m[...,None],b/np.maximum(q,1e-4)[...,None],c); w=np.where(m,1,w)
    z[...,:3]=c.clip(0,255); return Image.fromarray(z)
AT=sangra(AT); AL=np.array(AT.resize((1024,512),Image.BOX))[...,3]
tv=[];tu=[];tc=[];tm=[];Pp=[];Pn=[];pm=[]; ordem=list(M)
for k in ordem:
    P,N,U,F=M[k]; cor=MED.get(k,(.30,.26,.21)); tv.append(P[F].reshape(-1,9)); tu.append(U[F].reshape(-1,6) if k=='copa' else np.zeros((len(F),6),'f4')); tc.append(np.tile(np.array(cor,'f4'),(len(F),1))); tm.append(np.full(len(F),1 if k=='copa' else 0,'i4')); Pp.append(P);Pn.append(N);pm.append(np.full(len(P),1 if k in('copa','hera') else 0,'i4'))
for L in(cap,sec,longe): q=np.array([v[:3] for v in L],'f4')+[0,.18,0]; Pp.append(q.astype('f4')); Pn.append(np.tile(np.array([0,1,0],'f4'),(len(q),1))); pm.append(np.full(len(q),1,'i4'))
print('ruins',{k:int((~np.isfinite(v[0])).sum()) for k,v in M.items() if (~np.isfinite(v[0])).any()})
tv,tu,tc,tm,Pp,Pn,pm=[np.concatenate(v) for v in(tv,tu,tc,tm,Pp,Pn,pm)]
with open('/tmp/luzr.bin','wb') as f: np.array([len(tv),len(Pp)],'i4').tofile(f); [np.asarray(a,t).tofile(f) for a,t in((tv,'f4'),(tu,'f4'),(tc,'f4'),(tm,'i4'),(Pp,'f4'),(Pn,'f4'),(pm,'i4'),(AL,'u1'),(SKY,'f4'))]
env=dict(os.environ,SOL='%.4f,%.4f,%.4f'%tuple(SOL),COR='%.3f,%.3f,%.3f'%tuple(SC*.8),AMB='0.30,0.27,0.22'); t=time.time(); subprocess.run(['/tmp/luzr','/tmp/luzr.bin','/tmp/luzr.out','4',sys.argv[1] if len(sys.argv)>1 else '48'],check=True,env=env); L=np.fromfile('/tmp/luzr.out','f4').reshape(-1,3); print('luz',len(Pp),'%.0f s'%(time.time()-t),L.mean(0),np.percentile(L,99))
# ---- saída
blob=[];off=0;idx=dict(grupos={},sol=SOL.tolist(),cor=SC.tolist())
def push(a):
    global off
    b=a.tobytes(); b+=b'\0'*(-len(b)%4); blob.append(b); o=off; off+=len(b); return o
o=0
for k in ordem: P,N,U,F=M[k]; n=len(P); idx['grupos'][k]=dict(n=n,t=int(F.size),p=push(P),nn=push(np.round(N*127).astype('i1').repeat(1,0)) if 0 else push(np.concatenate([np.round(N*127),np.zeros((n,1))],1).astype('i1')),u=push(U),l=push(np.sqrt(np.clip(np.concatenate([L[o:o+n],np.zeros((n,1))],1)/6,0,1)*1.0).__mul__(255).round().astype('u1')),i=push(F.astype('<u4'))); o+=n
for k,Lt in(('capim',cap),('secas',sec),('longe',longe)): n=len(Lt); idx[k]=dict(n=n,p=push(np.array(Lt,'f4')),l=push(L[o:o+n].astype('f4'))); o+=n
open(OUT+'real.bin','wb').write(b''.join(blob)); json.dump(idx,open(OUT+'real.json','w')); print('bin',off)
# texturas
def sal(im,n,q=82): im.save(OUT+n+'.webp',quality=q,method=4)
def par(rep,nome,t,saida,k='1k'):
    D=f'{PH}{rep}/{nome}/{k}/'; D+= 'textures/' if os.path.isdir(D+'textures') else ''; f=[x for x in os.listdir(D)]; L_=[x for x in f if t is None or t in x]; g=lambda *S:Image.open(D+next(x for s in S for x in L_ if s in x)).convert('RGB'); d=g('diff'); n=np.array(g('nor_gl','nor')); a=np.array(g('_arm_','rough').resize(d.size)); r=Image.fromarray(np.stack([n[...,0],n[...,1],a[...,1]],-1)); sal(d,saida,80); sal(r,saida+'_n',84)
for a in((('polyhaven-models-architecture','modular_fort_01','_wall_','parede')),('polyhaven-models-architecture','modular_fort_01','_trim_','friso'),('polyhaven-models-architecture','modular_fort_01','_plaster_','reboco'),('polyhaven-models-decor-and-art','gothic_statue',None,'gothic_statue'),('polyhaven-models-nature-3','namaqualand_boulder_05',None,'namaqualand_boulder_05'),('polyhaven-models-nature-3','namaqualand_cliff_01',None,'namaqualand_cliff_01'),('polyhaven-models-nature','boulder_01',None,'boulder_01'),('polyhaven-models-nature-5','rock_moss_set_01',None,'rock_moss_set_01'),('polyhaven-models-nature-5','rock_moss_set_02',None,'rock_moss_set_02'),('polyhaven-models-nature-5','tree_stump_01',None,'tree_stump_01'),('polyhaven-models-nature','dead_tree_trunk',None,'dead_tree_trunk'),('polyhaven-models-nature','dead_tree_trunk_02',None,'dead_tree_trunk_02'),('polyhaven-models-nature','dry_branches_medium_01',None,'dry_branches_medium_01')): par(*a)
for a in(('polyhaven-textures-stone-2','monastery_stone_floor',None,'piso','2k'),('polyhaven-textures-ground-and-terrain-2','forest_leaves_02',None,'chao','2k'),('polyhaven-textures-ground-and-terrain-2','forrest_ground_01',None,'terra','2k'),('polyhaven-textures-stone-2','medieval_blocks_05',None,'bloco','2k'),('polyhaven-textures-stone-2','mossy_cobblestone',None,'musgo','2k')): par(*a)
for k in(1,2):
    D=f'{PH}polyhaven-models-nature-2/island_tree_0{k}/1k/textures/'; f=os.listdir(D); print(sorted(f))
    for a,b in(('tronco',f'island_tree_0{k}_diff'),('galho',f'island_tree_0{k}_branches_diff')): d=Image.open(D+[x for x in f if x.startswith(b)][0]).convert('RGB'); n=np.array(Image.open(D+[x for x in f if x.startswith(b.replace('diff','nor'))][0]).convert('RGB')); n[...,2]=215; sal(d,f'island_tree_0{k}_{a}'); sal(Image.fromarray(n),f'island_tree_0{k}_{a}_n')
D=f'{PH}polyhaven-models-nature/fern_02/1k/textures/'; f=os.listdir(D); print(sorted(f)); d=Image.open(D+[x for x in f if 'diff' in x][0]).convert('RGB'); al=[x for x in f if 'alpha' in x]; d=d.convert('RGBA'); d.putalpha(Image.open(D+al[0]).convert('L') if al else Image.new('L',d.size,255)); sal(d,'fern_02',85)
sal(AT,'copa',84); sal(sangra(Image.open(R+'hera.png')),'hera',84); C=Image.new('RGBA',(1024,512)); [C.paste(Image.open(f'{R}capim{i}.png'),((i%2)*512,i//2*256)) for i in range(4)]; sal(sangra(C),'capim',86); sal(sangra(Image.open(R+'secas.png')),'secas',86)
Lg=Image.new('RGBA',(2048,512)); [Lg.paste(Image.open(f'{R}longe{k}{a}.png').convert('RGBA'),((k*2+a)*512,0)) for k in range(2) for a in range(2)]; sal(sangra(Lg),'longe',86)
c=(np.sqrt(np.clip(hdr[:int(Hh*.56)]/8,0,1))*255).round().astype('u1'); sal(Image.fromarray(c),'ceu',90); print(sum(os.path.getsize(OUT+x) for x in os.listdir(OUT))/1e6,'MB')
