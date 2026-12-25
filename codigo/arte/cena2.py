# Monta as ruínas: arena de pedra, nave de arcos partidos, guardião colossal, colunas, árvores douradas. Saída: cena_r.npz
import re
_s=open('/home/claude/arte/cena.py').read(); exec(_s[:_s.index('# ---- distribuição')])
rng=random.Random(21); polar=lambda r,a:(r*math.sin(a),r*math.cos(a))
def H(x,z):
    x=np.asarray(x,float); z=np.asarray(z,float); r=np.hypot(x,z); nave=ss(-22,-30,z)*ss(17,10,np.abs(x-0.5))
    h=(noise(x,z,3.4,2)-.5)*.42*ss(25,28,r)+ss(29,50,r)*(1.4+3.6*noise(x,z,13,1))*(1-nave)+ss(44,66,r)*(3.5+6*noise(x,z,15,4))*(1-nave*.9)-nave*ss(-34,-58,z)*1.1
    return h
E=lambda x,z: np.full(np.shape(x),9.0) if np.ndim(x) else 9.0
B='/home/claude/arte/ext/quaternius-stage/models/'; G.update(pedra=[],lisa=[]); TILE=dict(pedra=4.0,lisa=2.6)
pc={}
def peca(f,dec=1.0,cortes=()):   # cortes: planos (ponto, normal) em frações da peça; some o que está do lado da normal
    k=(f,dec,cortes)
    if k in pc: return pc[k]
    reset(); P=[];N=[];F=[];b=0
    for o in load(B+f+'.usda'):
        if o.type!='MESH': continue
        if cortes:
            import bmesh; lo_,hi_=bounds([q for q in bpy.data.objects if q.type=='MESH']); b_=bmesh.new(); b_.from_mesh(o.data); b_.transform(o.matrix_world); bmesh.ops.remove_doubles(b_,verts=b_.verts,dist=1e-4)
            for co_,no_ in cortes:
                r_=bmesh.ops.bisect_plane(b_,geom=b_.verts[:]+b_.edges[:]+b_.faces[:],plane_co=[lo_[q]+(hi_[q]-lo_[q])*co_[q] for q in range(3)],plane_no=no_,clear_outer=True); bmesh.ops.holes_fill(b_,edges=[e for e in b_.edges if e.is_boundary],sides=0)
            bmesh.ops.triangulate(b_,faces=b_.faces[:]); b_.transform(o.matrix_world.inverted()); b_.to_mesh(o.data); b_.free()
        if dec<1: d=o.modifiers.new('d','DECIMATE'); d.ratio=dec
        ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles(); n=len(ev.loops); co=np.empty(len(ev.vertices)*3,'f4'); ev.vertices.foreach_get('co',co); vi=np.empty(n,'i4'); ev.loops.foreach_get('vertex_index',vi); nn=np.empty(n*3,'f4'); ev.corner_normals.foreach_get('vector',nn); tri=np.empty(len(ev.loop_triangles)*3,'i4'); ev.loop_triangles.foreach_get('loops',tri)
        M=np.array(o.matrix_world); p=co.reshape(-1,3)[vi]@M[:3,:3].T+M[:3,3]; q=nn.reshape(-1,3)@np.linalg.inv(M[:3,:3]); q/=np.linalg.norm(q,axis=1)[:,None]+1e-9; P.append(np.stack([p[:,0],p[:,2],-p[:,1]],1)); N.append(np.stack([q[:,0],q[:,2],-q[:,1]],1)); F.append(tri.reshape(-1,3)+b); b+=n
    P=np.concatenate(P); N=np.concatenate(N); F=np.concatenate(F); lo,hi=P.min(0),P.max(0)
    if cortes: ref=peca_ref(f); lo,hi=ref
    P=P-[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2]; pc[k]=(P,N,F); print(f.split('/')[1],'medidas',(hi-lo).round(2),'tri',len(F)); return pc[k]
def peca_ref(f):   # medidas da peça inteira
    reset(); lo,hi=bounds(load(B+f+'.usda')); return np.array([lo[0],lo[2],-hi[1]]),np.array([hi[0],hi[2],-lo[1]])
def caixa(V,N,F,tile):   # coordenada da textura pela face, em metros do mundo; cada triângulo escolhe um lado
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); a=np.abs(fn).argmax(1); W=V[F].reshape(-1,3); NN=N[F].reshape(-1,3); a3=np.repeat(a,3); u=np.where(a3==0,W[:,2],W[:,0]); v=np.where(a3==1,W[:,2],W[:,1]); k=np.round(np.concatenate([W*1000,NN*40,a3[:,None]],1)).astype('i8'); _,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); return W[ix],NN[ix],np.stack([u,v],1)[ix]/tile,inv.reshape(-1,3)
def bota(g,parte,pos,yaw,s,tint=(1,1,1),tx=0,tz=0,cor=None,ox=None):
    P,N,F=parte; s=np.broadcast_to(np.array(s,float),(3,)); M=mat3(yaw,tx,tz); V=(P*s)@M.T+np.array(pos); n=(N/s)@M.T; n/=np.linalg.norm(n,axis=1)[:,None]+1e-9; V,n,U,F=caixa(V,n,F,TILE[g]); U=U+np.array([rng.random(),0 if g=='pedra' else rng.random()]); t=np.array(tint)*rng.uniform(.88,1.1); add(g,V,n,U,F,t if cor is None else cor(V)*t,0)
def tijolo(w,h,d,j=.06):   # bloco solto com cantos gastos
    P=np.array([[x,y,z] for x in(-.5,.5) for y in(0,1) for z in(-.5,.5)])*[w,h,d]; P=P+np.array([[rng.uniform(-j,j) for _ in range(3)] for _ in range(8)]); Q=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]; V=[];N=[];F=[]
    for q in Q:
        p=P[list(q)]; n=np.cross(p[1]-p[0],p[2]-p[0]); n/=np.linalg.norm(n); c=P.mean(0); sg=np.sign(n@(p.mean(0)-c)); b=len(V); V+=list(p); N+=[n*sg]*4; F+=[(b,b+1,b+2),(b,b+2,b+3)] if sg>0 else [(b,b+2,b+1),(b,b+3,b+2)]
    return np.array(V),np.array(N),np.array(F)
UR='UltimateModularRuins/S_'; MD='MedievalDungeon/S_'
QU=(1.06,1.0,.90)
# ---- borda da arena
for i in range(78):
    a=i/78*6.283+rng.uniform(-.008,.008); r=23.45
    if rng.random()<.10: continue
    x,z=polar(r,a); q=rng.random()<.16; bota('lisa',tijolo(1.72*rng.uniform(.9,1.02),rng.uniform(.30,.44) if not q else rng.uniform(.2,.3),.95),(x+(rng.uniform(-.3,.3) if q else 0),-.06,z),a+(rng.uniform(-.4,.4) if q else 0),1,QU,tx=rng.uniform(-.12,.12) if q else 0)
for i in range(40):
    a=rng.random()*6.283; r=rng.uniform(24.4,33); x,z=polar(r,a); s=rng.uniform(.3,.95); bota('lisa',tijolo(s*1.5,s*.8,s),(x,float(H(x,z))-.12*s,z),rng.random()*6.28,1,QU,tx=rng.uniform(-.35,.35),tz=rng.uniform(-.35,.35))
# ---- colunas em volta
cr,cq,cb=peca(UR+'ColumnRound',.6),peca(UR+'ColumnSquare',.75),peca(MD+'ColumnBroken'); cp=[peca(UR+'ColumnRound',.7,(((.5,.5,h),(sx,.2,1)),)) for h,sx in((.62,.7),(.40,-.6),(.78,.45))]
for i in range(18):
    a=i/18*6.283; x,z=polar(27.6,a); 
    if abs(x)<7 and z<0: continue
    y=float(H(x,z))-.35; k=rng.random(); s=2.35
    if i%3==0: bota('pedra',cq,(x,y,z),a,s,QU)
    elif k<.55: bota('pedra',rng.choice(cp),(x,y,z),rng.random()*6.28,s*1.1,QU)
    else: bota('pedra',cr,(x,y,z),a,s*rng.uniform(.95,1.15),QU,tz=rng.uniform(-.03,.03))
for x,z,a in((-14.5,-25.6,.9),(19.5,21.0,2.2),(-25.6,16.5,.4)): bota('pedra',cr,(x,float(H(x,z))+.62,z),a,2.3,QU,tz=1.52)   # caídas
# ---- nave de arcos colossais até o guardião
ag=peca(UR+'ArchGothicRoundColumn'); esq=peca(UR+'ArchGothicRoundColumn',1.0,(((.56,.5,.5),(1,0,.35)),)); dir_=peca(UR+'ArchGothicRoundColumn',1.0,(((.60,.5,.5),(-1,0,0)),((.9,.5,.66),(-.45,0,1)))); wa,wb,wd,ww,wr=peca(UR+'WallArchGothic',.55),peca(UR+'WallBroken',.6),peca(UR+'WallDoubleBroken',.6),peca(UR+'WindowBars',.6),peca(UR+'WallArchRoundBroken',.6); larg=lambda p:float(np.ptp(p[0][:,0]))
la=ag[0][:,0].max()*2
for z,s,q in((-33,20/la,0),(-43.5,21/la,1),(-54,22/la,0)):
    p=ag if q==0 else ag
    if q: p=esq; bota('pedra',dir_,(.5,float(H(.5,z))-.8,z),0,(s,s*1.12,s*1.25),QU)   # arco partido
    bota('pedra',p,(.5,float(H(.5,z))-.8,z),0,(s,s*1.12,s*1.25),QU)
def fila(lista,r,a0,passo,s):
    for i,(p,al) in enumerate(lista):
        a=a0+i*passo; x,z=polar(r,a); k=s*2.02/larg(p); bota('pedra',p,(x,float(H(x,z))-.7,z),a+math.pi,(k,k*al,max(k,s*.8)),QU,tz=rng.uniform(-.012,.012))
fila([(wb,1),(wa,1.1),(ww,1.1),(wa,1.1),(wd,1.05),(wb,.8)],36,1.35,.262,4.4); fila([(wd,1),(wa,1.15),(wa,1.15),(wr,1.1),(wb,.9)],37.5,-2.35,.262,4.6); fila([(wb,.9),(wr,1.1),(wa,1.1),(wb,.8)],40,-.45,.25,4.6)
# torres quebradas mais longe
for x,z,s,h in((-34,-40,5.4,2.3),(37,-46,6.0,3.2),(-47,-8,5.6,2.6),(48,12,5.4,2.2),(-24,-66,6.6,3.6),(27,-70,6.0,3.0)):
    y=float(H(x,z))-1.5
    for k in range(int(h)+1):
        for q in range(4): 
            if k==int(h) and rng.random()<.45: continue
            a=q*math.pi/2+.3; d=s*1.96; p_=wb if k==int(h) else wa if (q+k)%2 else ww; k_=s*2/larg(p_); bota('pedra',p_,(x+math.sin(a)*d*.5,y+k*s*1.98,z+math.cos(a)*d*.5),a,(k_,s*2/np.ptp(p_[0][:,1]),s),QU)
# ---- animais de pedra em pedestais
ve=peca(UR+'StatueStag',.8)
for x,z,p,s in((-11.5,-27.5,ve,3.4),(12.6,-27.5,ve,3.4)):
    y=float(H(x,z)); bota('pedra',tijolo(3.4,1.5,3.0,.04),(x,y-.35,z),0,1,QU); bota('lisa',tijolo(3.0,.35,2.6,.03),(x,y+1.12,z),0,1,QU); h=p[0][:,1].max(); bota('lisa',p,(x,y+1.44,z),(.35 if x<0 else -.35),s/h,(1.02,.98,.90))
# ---- guardião: o mesmo corpo encapuzado do jogo, em pedra, apoiado na espada
import json
gj=json.load(open('dados/ruinas/gente.json')); gb=open('dados/ruinas/gente.bin','rb').read(); p=gj['pessoas']['m']; n=p['n']; fr=lambda o,c,t,k:np.frombuffer(gb,t,c*k,o).reshape(-1,k)
V0=fr(p['p'],n,'<f4',3).astype(float); N0=fr(p['nn'],n,'i1',4)[:,:3]/127.; J=fr(p['j'],n,'u1',4); Wt=fr(p['w'],n,'u1',4)/255.; Fg=np.frombuffer(gb,'<u2',p['t'],p['i']).reshape(-1,3).astype(int); O=gj['ossos']; Os=np.array(p['ossos'],float); PA=gj['pai']; ix={b:i for i,b in enumerate(O)}
def gira(a,b): a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+a@b)
rx=lambda t:np.array([[1,0,0],[0,math.cos(t),-math.sin(t)],[0,math.sin(t),math.cos(t)]]); Rg=[np.eye(3)]*len(O); Pg=[None]*len(O)
for i,b in enumerate(O):
    pa=PA[i]; Rg[i]=np.eye(3) if pa<0 else Rg[pa]; Pg[i]=Os[i] if pa<0 else Pg[pa]+Rg[pa]@(Os[i]-Os[pa])
    if b in('neck_01',): Rg[i]=rx(.16)
    if b=='Head': Rg[i]=rx(.38)
    for s,sg in(('l',1),('r',-1)):
        if b=='clavicle_'+s: Rg[i]=gira(Os[ix['upperarm_'+s]]-Os[i],Os[ix['upperarm_'+s]]-Os[i]+np.array([-.01*sg,-.03,.05]))
        if b=='upperarm_'+s:
            A,C=Os[ix['lowerarm_'+s]]-Os[i],Os[ix['hand_'+s]]-Os[ix['lowerarm_'+s]]; T=np.array([.035*sg,1.10 if s=='r' else 1.02,.33]); d=T-Pg[i]; L=np.linalg.norm(d); la_,lc=np.linalg.norm(A),np.linalg.norm(C); L2=min(L,la_+lc-.01); co=(la_**2+L2**2-lc**2)/(2*la_*L2); u=d/L; po=np.array([.9*sg,-.25,-.35]); po=po-u*(po@u); po/=np.linalg.norm(po); el=u*co*la_+po*math.sqrt(1-co*co)*la_; Rg[i]=gira(A,el); Rl=gira(C,T-(Pg[i]+el)); guarda=dict(globals().get('guarda',{}),**{s:Rl})
        if b=='lowerarm_'+s: Rg[i]=guarda[s]
        if b=='hand_'+s: Rg[i]=gira(guarda[s]@(Os[i]-Os[ix['lowerarm_'+s]]),np.array([-.55*sg,-.75,.25]))@guarda[s]
Vs=np.zeros_like(V0); Ns=np.zeros_like(N0)
for k in range(4):
    for i in range(len(O)):
        m=(J[:,k]==i)&(Wt[:,k]>0)
        if m.any(): Vs[m]+=((V0[m]-Os[i])@Rg[i].T+Pg[i])*Wt[m,k:k+1]; Ns[m]+=(N0[m]@Rg[i].T)*Wt[m,k:k+1]
Vs[:,1]-=Vs[:,1].min(); ESC=13.5; GX,GZ=.5,-69.0; gy=float(H(GX,GZ))
bota('lisa',(Vs,Ns,Fg),(GX,gy+3.2,GZ),0,ESC,(1.0,.97,.90)); ep=peca('MedievalWeapons/S_SwordBig'); hs=ep[0][:,1].max(); cm=1.32; Pp=ep[0]*[1,-1,1]*(cm/hs)*[1.25,1,1.6]; bota('lisa',(Pp+[0,1.19,.36],ep[1]*[1,-1,1],ep[2][:,::-1]),(GX,gy+3.2,GZ),0,ESC,(.95,.93,.90))
for w,h,y in((16,1.8,-.4),(13.4,1.3,1.35),(11.6,.9,2.5)): bota('pedra',tijolo(w,h,w*.8,.12),(GX,gy+y-.2,GZ+1.2),0,1,QU)
# escada larga até o guardião
for k in range(5): bota('lisa',tijolo(9-k*.5,.34,1.0,.04),(GX,gy-.25+k*.3,GZ+11.3-k*.85),0,1,QU)
# ---- espadas cravadas no chão
es=[peca('MedievalWeapons/S_'+n) for n in('Sword','SwordBig','Sword_2','Claymore')]+[peca('KnightCharacter/S_Sword')]
def cor_esp(h): return lambda V:np.where((V[:,1]-V[:,1].min()>h*.80)[:,None],np.array([.34,.25,.18]),np.array([.66,.66,.68]))
def crava(x,z,L,t=.22):
    q=rng.choice(es); hh=q[0][:,1].max(); s=L/hh; y=float(H(x,z)); bota('lisa',(q[0]*[1,-1,1],q[1]*[1,-1,1],q[2][:,::-1]),(x,y+L*.72,z),rng.random()*6.28,s,(1,1,1),tx=rng.uniform(-t,t),tz=rng.uniform(-t,t),cor=cor_esp(L))
for x,z,L in((-4.4,-25.6,1.7),(5.6,-25.0,1.55),(-7.4,-29.5,1.9),(8.2,-31.0,1.7),(3.9,-37,1.8),(-3.2,-40,1.8),(-5.5,-47,2.0),(6.5,-49,2.0)): crava(x,z,L)
for i in range(26): a=rng.uniform(-2.4,2.4); r=rng.uniform(24.9,34); crava(*polar(r,a),rng.uniform(1.3,1.8))
# ---- árvores: folhas douradas e troncos secos
OURO=[(3.4,1.42,.55),(3.0,1.15,.45),(3.8,1.75,.7),(2.7,1.25,.75)]; taken=[]
spec=[('TwistedTree_1','ramo1',.40,1.40),('TwistedTree_3','ramo1',.40,1.40),('TwistedTree_5','ramo3',.40,1.40)]
def livre(x,z,g): return not(abs(x-.5)<13.5 and z<-24) and all((x-p)**2+(z-q)**2>g*g for p,q in taken)
def tree(k,x,z,s): n,l,kp,g=spec[k]; place(kit(n,.13,kp,g,l),(x,float(H(x,z))-.3,z),rng.random()*6.283,s,tint=np.array(rng.choice(OURO))*rng.uniform(.8,1.05),btint=(.85,.74,.62),tilt=.06); taken.append((x,z))
def seca(x,z,s): place(kit('DeadTree_%d'%rng.randint(1,5),.30),(x,float(H(x,z))-.3,z),rng.random()*6.283,s,btint=(.92,.84,.76),tilt=.12); taken.append((x,z))
for x,z,k,s in((-19.5,-31.5,0,1.0),(22,-30.5,1,1.05),(33,-16,2,.95),(-34,-13,0,1.05)): tree(k,x,z,s)
t=0
while len(taken)<25 and t<5000:
    t+=1; a=rng.uniform(-3.14,3.14); r=rng.uniform(31,55); x,z=polar(r,a)
    if livre(x,z,7.5): (tree(rng.randrange(3),x,z,rng.uniform(.75,1.15)) if rng.random()<.6 else seca(x,z,rng.uniform(.9,1.5)))
for x,z,s in((-15.5,-46,1.5),(16.8,-51,1.6),(27.5,24,1.2),(-29,2,1.2)): seca(x,z,s)
# ---- rochas, moitas e capim seco
med=[kit('Rock_Medium_%d'%i) for i in(1,2,3,4)]; big=[kit(n,rock=.42) for n in('Rock_Big_1','Rock_Big_2')]; peb=[kit('Rock_Medium_%d'%i,rock=.45) for i in(1,2,3)]; PC=(.95,.88,.78)
for i in range(30):
    a=rng.uniform(-3.1,3.1); r=rng.uniform(27,50); x,z=polar(r,a)
    if abs(x-.5)<8 and z<0: continue
    place(rng.choice(med),(x,float(H(x,z))-.35,z),rng.random()*6.28,rng.uniform(.5,1.4),btint=PC,tilt=.2)
for i in range(16):
    a=rng.uniform(-3.1,3.1); r=rng.uniform(50,64); x,z=polar(r,a)
    if abs(x-.5)<16 and z<0: continue
    place(rng.choice(big),(x,float(H(x,z))-1.5,z),rng.random()*6.28,rng.uniform(1.2,2.0),btint=PC,tilt=.2)
for i in range(60): a=rng.random()*6.283; x,z=polar(rng.uniform(24.2,29),a); place(rng.choice(peb),(x,float(H(x,z))-.05,z),rng.random()*6.28,rng.uniform(.08,.22),btint=PC,tilt=.3)
bl=[kit('Bush_Large',leaf='ramo1',keep=.75,grow=1.15),kit('Bush_Large',leaf='ramo3',keep=.75,grow=1.15,seed=2)]
for i in range(44):
    a=rng.uniform(-3.1,3.1); r=rng.uniform(31,54); x,z=polar(r,a)
    if abs(x-.5)<9.5 and z<0: continue
    place(rng.choice(bl),(x,float(H(x,z))-.4,z),rng.random()*6.28,rng.uniform(.5,1.0),tint=np.array(rng.choice(OURO+[(1.7,1.15,.7)]*3))*rng.uniform(.6,.9),sway=.6)
PALHA=[(2.5,1.42,.85),(2.9,1.6,.9),(2.1,1.35,.9),(3.1,1.9,1.2)]
def gr(x,z,k=1,n=3): r=math.hypot(x,z); grass((x,float(H(x,z))-.04,z),rng.uniform(.7,1.25)*k,(rng.uniform(.35,.62) if r<27 else rng.uniform(.55,1.05))*k,rng.choice(PALHA),n)
for i in range(1050):
    a=rng.uniform(-3.14,3.14); r=24.1+abs(rng.gauss(0,1))*6.2; x,z=polar(r,a)
    if r<42 and not(abs(x-.5)<2.6 and z<-24 and rng.random()<.8): gr(x,z)
for i in range(300): z=rng.uniform(-60,-25); x=.5+rng.choice([-1,1])*rng.uniform(2.6,12); gr(x,z,1.1)
for i in range(46): a=rng.random()*6.283; r=rng.uniform(21.2,23.0); x,z=polar(r,a); grass((x,-.03,z),rng.uniform(.35,.65),rng.uniform(.14,.26),rng.choice(PALHA),2)
for i in range(34):   # flores claras
    a=rng.uniform(-3,3); x,z=polar(rng.uniform(25,31),a); flowers((x,float(H(x,z)),z),rng.choice([0,3,3]),rng.randint(4,7),.085)
def vinha(p,L,az): vine(np.array(p),L,az,np.array(rng.choice(OURO+[(1.6,1.2,.6)]*2))*.75)
for z,s in((-33,20),(-43.5,21),(-54,22)):
    for k in range(5): x=.5+rng.choice([-1,1])*s*.5*rng.uniform(.78,.98); vinha((x,rng.uniform(7,13),z+1.2),rng.uniform(1.5,5),0)
for i in range(30): k=rng.choice([(36,1.35,1.5),(37.5,-2.35,1.2),(40,-.45,.9)]); a=k[1]+rng.random()*k[2]; x,z=polar(k[0]-1.0,a); vinha((x,float(H(x,z))+rng.uniform(4,7),z),rng.uniform(1.2,3.5),a+math.pi)
# mata ao fundo
def retr(r0,n,gap,s0,s1,base):
    for i in range(n):
        a=(i+rng.uniform(-.35,.35))/n*6.283; r=r0+rng.uniform(-2.4,2.4); x,z=polar(r,a)
        if (abs(x-.5)<15 and z<0) or any((x-p)**2+(z-q)**2<gap**2 for p,q in taken): continue
        retrato(rng.choice(base),x,z,float(H(x,z))-.6,rng.uniform(s0,s1),np.array(rng.choice(OURO+[(1.9,1.25,.7)]*2))*rng.uniform(.6,.95))
_r=_s[_s.index('def retrato('):_s.index('for r0,n,gap in((41')]; exec(_r)
for r0,n in((48,24),(56,34),(65,42)): retr(r0,n,3.6,.65,1.05,[0,1,1,2,3])
for r0,n in((45,26),(54,34),(62,40)): retr(r0,n,2.0,.6,.95,[4,5,6,7])
# primeiro plano do menu
ONDE='menu'
for i in range(60): sd=rng.choice([-1,1]); x=.6+sd*rng.uniform(3.4,8); z=rng.uniform(-18.5,-13.4); grass((x,-.04,z),rng.uniform(.5,1.0),rng.uniform(.25,.65),rng.choice(PALHA))
ONDE='folha'
# ---- terreno
rr=np.concatenate([np.array([0,6,12,17,20,22,23.4]),np.linspace(24.4,34,12),np.linspace(36,80,24)]); na=140; V=[];F=[]
for i,r in enumerate(rr):
    for j in range(na): a=j/na*2*math.pi; x,z=polar(r,a); V.append((x,float(H(x,z)),z))
for i in range(len(rr)-1):
    for j in range(na):
        a=i*na+j; b=i*na+(j+1)%na; c=a+na; d=b+na
        F+=[(a,c,d)] if i==0 else [(a,c,d),(a,d,b)]
V=np.array(V); F=np.array(F); n=np.zeros_like(V); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
for k in range(3): np.add.at(n,F[:,k],fn)
n/=np.linalg.norm(n,axis=1)[:,None]
if n[:,1].mean()<0: n=-n; F=F[:,::-1]
out=dict(tV=V.astype('f4'),tN=n.astype('f4'),tF=F.astype('i4'))
for g,L in G.items():
    b=0; Fs=[]
    for q in L: Fs.append(q[3]+b); b+=len(q[0])
    out.update({g+'V':np.concatenate([q[0] for q in L]),g+'N':np.concatenate([q[1] for q in L]),g+'U':np.concatenate([q[2] for q in L]),g+'F':np.concatenate(Fs),g+'T':np.concatenate([q[4] for q in L]),g+'S':np.concatenate([q[5] for q in L]),g+'I':np.concatenate([np.full(len(q[0]),i,'i4') for i,q in enumerate(L)])}); print(g,'peças',len(L),'vértices',b,'triângulos',sum(len(q[3]) for q in L))
np.savez('cena_r.npz',**out); print('terreno',len(F))
