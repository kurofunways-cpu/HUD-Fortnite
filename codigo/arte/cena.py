# Monta o cenário: terreno, rochas, árvores e plantas. Coordenadas do jogo (x, y para cima, z). Saída: cena.npz
import sys,random,math,os; sys.path.insert(0,'/home/claude/arte'); from ver import *
import numpy as np
K='/home/claude/arte/ext/tilakverse-assets/quaternius/stylized-nature-megakit/glTF/'
R=22.0; AGUA=-0.38; rng=random.Random(12); NR=np.random.RandomState(5)
CELL=dict(ramo1=(0,0,1024,1024),ramo2=(1024+256,20,512,900),banana=(0,1024,384,1024),filo=(384,1024,512,640),flor=(384,1664,384,384),capim=(896,1024,640,384),folha=(1536,1024,230,384),folha2=(1766,1024,140,384),feto=(896,1408,512,640),ramo3=(1408,1408,640,640))
def cell(n,u,v): x,y,w,h=CELL[n]; m=8; return (x+m+u*(w-2*m))/2048,1-(y+m+(1-v)*(h-2*m))/2048   # v para cima
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def noise(x,z,s,seed=0):
    x=np.asarray(x)/s+seed*17.3; z=np.asarray(z)/s+seed*9.1; X=np.floor(x); Z=np.floor(z); a=x-X; b=z-Z; a=a*a*(3-2*a); b=b*b*(3-2*b)
    h=lambda i,j: np.modf(np.abs(np.sin(i*127.1+j*311.7)*43758.5453))[0]
    return (h(X,Z)*(1-a)+h(X+1,Z)*a)*(1-b)+(h(X,Z+1)*(1-a)+h(X+1,Z+1)*a)*b
LC=(1.0,-42.0); LR=(27.0,18.5)   # centro e raios da lagoa
def E(x,z): return np.sqrt(((x-LC[0])/LR[0])**2+((z-LC[1])/LR[1])**2)
FALL=(1.5,-60.0)                 # onde a cachoeira cai
def H(x,z):
    x=np.asarray(x,float); z=np.asarray(z,float); r=np.hypot(x,z); e=E(x,z)
    h=ss(27,48,r)*2.6*(.4+.9*noise(x,z,11,1))+ (noise(x,z,3.1,2)-.5)*.35*ss(23.5,27,r)
    lagoon=ss(1.06,.80,e)*ss(R+.6,R+3.2,r); h=h*(1-ss(1.25,1.0,e))*(1)-2.3*lagoon
    back=ss(-34,-46,z)                                       # paredão atrás da lagoa
    h=h+back*ss(1.02,1.30,e)*(12.5+3*noise(x,z,9,3))*(1-.80*np.exp(-((x-FALL[0])/4.4)**2)*ss(-50,-58,z)*0)
    side=ss(40,58,r)*(1-back); h=h+side*(3.5+5*noise(x,z,13,4))
    canal=np.exp(-((x-FALL[0])/3.6)**4)*ss(-57,-61,z); h=h*(1-canal)+canal*np.minimum(h,11.4)
    return h
G={'folha':[], 'casca':[], 'rocha':[], 'longe':[], 'capim':[], 'menu':[]}   # cada peça: V,N,UV,F,tinta(3),balanço(V)
def add(g,V,N,UV,F,tint,sway): G[g].append((np.asarray(V,'f4'),np.asarray(N,'f4'),np.asarray(UV,'f4'),np.asarray(F,'i4'),np.broadcast_to(np.asarray(tint,'f4'),(len(V),3)).copy(),np.broadcast_to(np.asarray(sway,'f4'),(len(V),)).copy()))
def rotY(a): c,s=math.cos(a),math.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def mat3(yaw,tx=0,tz=0):
    cx,sx,cz,sz=math.cos(tx),math.sin(tx),math.cos(tz),math.sin(tz); return rotY(yaw)@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
# ---- peças do kit (viram arrays, já simplificadas)
cache={}
def kit(name,bark=.22,keep=.5,grow=1.3,leaf='ramo1',rock=1.0,seed=1):
    k=(name,bark,keep,leaf,rock)
    if k in cache: return cache[k]
    reset(); out=[]
    for o in load(K+name+'.gltf'):
        if o.type!='MESH': continue
        bpy.context.view_layer.objects.active=o; me0=o.data
        for mi,m in enumerate(me0.materials):
            me=me0.copy(); q=o.copy(); q.data=me; bpy.context.scene.collection.objects.link(q)
            import bmesh; b=bmesh.new(); b.from_mesh(me); bmesh.ops.delete(b,geom=[f for f in b.faces if f.material_index!=mi],context='FACES'); isleaf='Leaves' in m.name
            if not isleaf: bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-4)
            b.to_mesh(me); b.free()
            r=bark if 'Bark' in m.name else rock
            if not isleaf and r<1: d=q.modifiers.new('d','DECIMATE'); d.ratio=r; d.use_collapse_triangulate=True
            dg=bpy.context.evaluated_depsgraph_get(); ev=q.evaluated_get(dg).to_mesh(); ev.calc_loop_triangles(); n=len(ev.loops)
            co=np.empty(len(ev.vertices)*3,'f4'); ev.vertices.foreach_get('co',co); co=co.reshape(-1,3); vi=np.empty(n,'i4'); ev.loops.foreach_get('vertex_index',vi)
            nn=np.empty(n*3,'f4'); ev.corner_normals.foreach_get('vector',nn); uv=np.empty(n*2,'f4'); ev.uv_layers[0].data.foreach_get('uv',uv); tri=np.empty(len(ev.loop_triangles)*3,'i4'); ev.loop_triangles.foreach_get('loops',tri)
            M=np.array(o.matrix_world); P=co[vi]@M[:3,:3].T+M[:3,3]; Nn=nn.reshape(-1,3)@M[:3,:3].T; Nn/=np.linalg.norm(Nn,axis=1)[:,None]+1e-9; uv=uv.reshape(-1,2); tri=tri.reshape(-1,3)
            P=np.stack([P[:,0],P[:,2],-P[:,1]],1); Nn=np.stack([Nn[:,0],Nn[:,2],-Nn[:,1]],1)
            if isleaf and leaf:
                # agrupa em cartões, tira parte deles e aumenta os que ficam
                polys=[list(p.loop_indices) for p in ev.polygons]; key={}; par=list(range(len(polys)))
                def find(a):
                    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
                    return a
                for pi,p in enumerate(polys):
                    for l in p:
                        q2=vi[l]; par[find(pi)]=find(key.setdefault(q2,pi))
                groups={}
                for pi in range(len(polys)): groups.setdefault(find(pi),[]).append(pi)
                rg=random.Random(seed); VV=[];NN=[];UU=[];FF=[];base=0
                for ps in groups.values():
                    if rg.random()>keep: continue
                    ls=[l for p in ps for l in polys[p]]; c=P[ls].mean(0); uo=np.floor(uv[ls].min(0)+.02)
                    for p in ps:
                        l=polys[p]; u=np.clip(uv[l]-uo,0,1); a,bv=cell(leaf,u[:,0],u[:,1]); VV+=list(c+(P[l]-c)*grow); NN+=list(Nn[l]); UU+=list(np.stack([a,bv],1)); FF+=[(base,base+i,base+i+1) for i in range(1,len(l)-1)]; base+=len(l)
                out.append(('folha',np.array(VV),np.array(NN),np.array(UU),np.array(FF)))
            else:
                # une cantos iguais
                kk=np.round(np.concatenate([P*2000,Nn*60,uv*4000],1)).astype('i8'); _,ix,inv=np.unique(kk,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1)
                if 'Leaves' in m.name: u=uv; 
                out.append(('folha' if isleaf else 'casca' if 'Bark' in m.name else 'rocha',P[ix],Nn[ix],uv[ix],inv[tri]))
    cache[k]=out; return out
def place(parts,pos,yaw,scale,tint=(1,1,1),btint=(1,1,1),tilt=0,sway=1.0,sy=None):
    M=mat3(yaw,tilt,rng.uniform(-tilt,tilt) if tilt else 0); s=np.array([scale,scale*(sy or 1),scale])
    for g,V,N,U,F in parts:
        W=(V*s)@M.T+np.array(pos); Nw=(N/s)@M.T; Nw/=np.linalg.norm(Nw,axis=1)[:,None]+1e-9
        h=V[:,1]*scale; sw=(np.clip(h/9,0,1)**1.4*.5+.35)*sway if g=='folha' else np.clip(h/12,0,1)**2*.25*sway if g=='casca' else 0
        add(g,W,Nw,U,F,np.array(tint) if g=='folha' else np.array(btint),sw)
# ---- plantas próprias
def blade(cellname,L,W,az,el0,el1,nseg=6,fold=.25,twist=0,wave=0,stem=0,stemw=.03):
    """folha comprida que nasce no chão: sobe em el0 e verga até el1"""
    V=[];U=[];N=[];F=[];p=np.zeros(3); d=np.array([math.sin(az),0,math.cos(az)]); side=np.array([math.cos(az),0,-math.sin(az)])
    if stem:
        e=el0; pts=[p.copy()]
        for i in range(3): p=p+(d*math.cos(e)+np.array([0,1,0])*math.sin(e))*stem/3; pts.append(p.copy())
        for i,q in enumerate(pts):
            for s in(-1,1): V.append(q+side*s*stemw*(1.4-.25*i)); u=cell('banana',.5+s*.02,.2+.1*i); U.append(u); N.append(d*.3+np.array([0,.9,0]))
        for i in range(3): a=2*i; F+=[(a,a+1,a+3),(a,a+3,a+2)]
    b=len(V); st=L/nseg
    for i in range(nseg+1):
        t=i/nseg; e=el0+(el1-el0)*t**1.2; up=np.array([0,1,0])*math.cos(e)-d*math.sin(e); tw=twist*t; sd=side*math.cos(tw)+up*math.sin(tw)
        for s in(-1,0,1): V.append(p+sd*s*W/2+up*(abs(s)*W*fold*.5+math.sin(t*8+s)*wave)); U.append(cell(cellname,.5+s*.5,t)); q=up*(1)-sd*s*fold*.9; N.append(q/np.linalg.norm(q))
        p=p+(d*math.cos(e)+np.array([0,1,0])*math.sin(e))*st
    for i in range(nseg):
        for j in(0,1): a=b+i*3+j; F+=[(a,a+1,a+4),(a,a+4,a+3)]
    V=np.array(V); return V,np.array(N),np.array(U),np.array(F),np.clip(np.linalg.norm(V,axis=1)/2.6,0,1)**1.6
ONDE='folha'
def clump(kind,pos,s,tint):
    n,args={'banana':(rng.randint(6,8),lambda i,n:('banana',rng.uniform(1.9,2.6),rng.uniform(.62,.8),i/n*6.28+rng.uniform(-.3,.3),rng.uniform(1.05,1.4),rng.uniform(-.7,-.1),7,.28,rng.uniform(-.4,.4),.02,rng.uniform(.5,1.0),.035)),
      'filo':(rng.randint(6,9),lambda i,n:('filo',rng.uniform(.75,1.05),rng.uniform(.62,.85),i/n*6.28+rng.uniform(-.4,.4),rng.uniform(.65,1.2),rng.uniform(-.9,-.35),4,.18,rng.uniform(-.3,.3),.01,rng.uniform(.4,.8),.016)),
      'feto':(rng.randint(7,10),lambda i,n:('feto',rng.uniform(1.0,1.5),rng.uniform(.42,.58),i/n*6.28+rng.uniform(-.3,.3),rng.uniform(.75,1.2),rng.uniform(-.75,-.25),5,.22,rng.uniform(-.2,.2),0,0,0))}[kind]
    for i in range(n):
        V,N,U,F,sw=blade(*args(i,n)); v=rng.uniform(.8,1.2); add(ONDE,V*s+np.array(pos),N,U,F,np.array(tint)*v*np.array([rng.uniform(.9,1.15),1,rng.uniform(.8,1.1)]),sw*.8)
def grass(pos,w,h,tint,n=3):
    a0=rng.random()*3
    for i in range(n):
        a=a0+i*math.pi/n; d=np.array([math.cos(a),0,math.sin(a)])*w/2; q=np.array([-d[2],0,d[0]])*rng.uniform(-.5,.5); u0=rng.choice([0,.32,.02]); 
        V=np.array([-d,d,d+[0,h,0]+q,-d+[0,h,0]+q])+np.array(pos); U=[cell('capim',u0,0),cell('capim',u0+.62,0),cell('capim',u0+.62,1),cell('capim',u0,1)]
        add('menu' if ONDE=='menu' else 'capim',V,np.array([[0,1,.0]]*4),U,[(0,1,2),(0,2,3)],np.array(tint)*rng.uniform(.8,1.2),[0,0,.55,.55])
FL=[(.0,.52,.42,1),(.46,.5,.98,1),(.28,.27,.72,.62),(0,0,.42,.42),(.62,0,1,.4)]
def flowers(pos,k,n,s):
    for i in range(n):
        a=rng.random()*6.28; r=rng.random()**.5*.55; p=np.array(pos)+[math.cos(a)*r,rng.uniform(.28,.62),math.sin(a)*r]; u0,v0,u1,v1=FL[k]; e=s*rng.uniform(.7,1.2); M=mat3(rng.random()*6.28,rng.uniform(-.7,.7)); V=(np.array([[-e,0,-e],[e,0,-e],[e,0,e],[-e,0,e]])@M.T)+p; nn=M@np.array([0,1,0]); add('capim',V,[nn]*4,[cell('flor',u0,v0),cell('flor',u1,v0),cell('flor',u1,v1),cell('flor',u0,v1)],[(0,2,1),(0,3,2)],(1.5,1.5,1.5),.35)
        V=np.array([[-.008,0,0],[.008,0,0],[.006,1,0],[-.006,1,0]])*[1,p[1]-pos[1],1]+[p[0],pos[1],p[2]]; add('capim',V,[[0,1,0]]*4,[cell('folha2',.5,.1),cell('folha2',.52,.1),cell('folha2',.52,.9),cell('folha2',.5,.9)],[(0,1,2),(0,2,3)],(.8,.9,.7),[0,0,.35,.35])
def vine(p,L,az,tint):
    d=np.array([math.sin(az),0,math.cos(az)]); s=np.array([d[2],0,-d[0]]); n=max(1,round(L/1.3)); h=L/n
    for i in range(n):
        w=.42*rng.uniform(.8,1.3); a=p-np.array([0,i*h*.92,0])+d*(.12+.05*i); off=s*rng.uniform(-.1,.1); V=np.array([a-s*w+off-[0,h,0],a+s*w+off-[0,h,0],a+s*w,a-s*w]); add('folha',V,[d*.8+[0,.5,0]]*4,[cell('ramo2',0,0),cell('ramo2',1,0),cell('ramo2',1,1),cell('ramo2',0,1)],[(0,1,2),(0,2,3)],np.array(tint)*rng.uniform(.8,1.15),.25+.1*i)
# ---- distribuição
def polar(r,a): return r*math.sin(a),r*math.cos(a)
wet=lambda x,z: E(x,z)<1.03 and z<-20
VERDE=[(1.15,1.12,.85),(1.0,1.05,.9),(1.3,1.2,.75),(.9,1.05,.95),(1.2,1.0,.7)]; RC=(1.12,1.0,.86)
big=[kit(n,rock=.42) for n in('Rock_Big_1','Rock_Big_2')]; med=[kit('Rock_Medium_%d'%i) for i in(1,2,3,4)]; peb=[kit('Rock_Medium_%d'%i,rock=.45) for i in(1,2,3)]
def rock(parts,x,z,s,y=None,sy=None,tint=RC,tilt=.12): 
    y=float(H(x,z)) if y is None else y; v=rng.uniform(.86,1.1); place(parts,(x,y,z),rng.random()*6.283,s,btint=np.array(tint)*v,tilt=tilt,sy=sy)
# paredão da lagoa, em três fileiras
for row,(e,y0,s0,s1,n) in enumerate([(1.11,-1.4,1.25,1.7,19),(1.22,2.6,1.3,1.8,18),(1.33,6.6,1.3,1.9,17)]):
    for i in range(n):
        a=math.pi*(-.04+1.08*(i+rng.uniform(-.25,.25))/(n-1)); x=LC[0]+math.cos(a)*LR[0]*e; z=LC[1]-math.sin(a)*LR[1]*e
        if abs(x-FALL[0])<8.2 and z<-54: continue
        if z>-33 and row>0: continue
        rock(rng.choice(big),x,z,rng.uniform(s0,s1),y=y0+rng.uniform(-.8,.6),sy=rng.uniform(.9,1.2),tilt=.22)
# moldura da cachoeira e degraus
for x,z,s,y in[(-6.2,-59.0,1.5,-1.2),(9.4,-59.2,1.6,-1.2),(-6.0,-61.0,1.45,3.6),(9.3,-60.9,1.5,3.2),(-5.6,-62.6,1.3,7.6),(8.9,-62.6,1.3,7.5),(-10.5,-58.4,1.6,-1),(13.6,-58.2,1.5,-1),(-10.6,-60.8,1.5,4.4),(13.8,-60.4,1.6,4.0)]: rock(big[int(x)%2],x,z,s,y=y,tilt=.1,tint=(1.0,.95,.85))
for i in range(26):  # pedras na água e na margem
    a=rng.uniform(0,6.283); e=rng.uniform(.93,1.08); x=LC[0]+math.cos(a)*LR[0]*e; z=LC[1]-math.sin(a)*LR[1]*e
    if math.hypot(x,z)<R+2.6 or z>-24: continue
    rock(rng.choice(med),x,z,rng.uniform(.5,1.15),y=float(H(x,z))-.15,tilt=.2)
for x,z,s in[(-6.5,-52,.9),(9.5,-53.5,1.1),(5.9,-57.0,.62),(-2.9,-57.2,.6),(-16,-38,.75),(18.5,-35,.85),(12,-30.5,.5)]: rock(rng.choice(med),x,z,s,y=-1.0,tilt=.15)
for i in range(74):  # borda do campo
    a=i/74*6.283+rng.uniform(-.02,.02); r=R+1.05+rng.uniform(-.12,.25); x,z=polar(r,a); rock(rng.choice(peb),x,z,rng.uniform(.26,.46),y=-.16,sy=rng.uniform(.7,1),tilt=.15,tint=(1.18,1.05,.88))
for i in range(22):
    a=rng.uniform(-2.2,2.2); r=rng.uniform(26,46); x,z=polar(r,a); rock(rng.choice(med),x,z,rng.uniform(.5,1.3),y=float(H(x,z))-.3,tilt=.2)
# árvores
spec=[('TwistedTree_1','ramo1',.44,1.42),('TwistedTree_3','ramo1',.44,1.42),('TallThick_1','ramo3',.46,1.4),('TallThick_3','ramo1',.46,1.4),('GiantPine_1','ramo2',.9,1.12),('GiantPine_3','ramo2',.9,1.12),('TwistedTree_5','ramo3',.44,1.42)]
taken=[]
def tree(k,x,z,s,dy=-.3):
    n,l,kp,g=spec[k]; t=np.array(rng.choice(VERDE))*rng.uniform(.85,1.1); place(kit(n,.13,kp,g,l),(x,float(H(x,z))+dy,z),rng.random()*6.283,s,tint=t,btint=(1.05,.92,.75) if 'Pine' not in n and 'Tall' not in n else (1.7,1.5,1.25),tilt=.05); taken.append((x,z))
tries=0
while len(taken)<25 and tries<4000:
    tries+=1; a=rng.uniform(-2.35,2.35); r=rng.uniform(32,52); x,z=polar(r,a)
    if wet(x,z) or E(x,z)<1.16 or any((x-p)**2+(z-q)**2<6.6**2 for p,q in taken): continue
    tree(rng.randrange(7),x,z,rng.uniform(.78,1.25))
for x,z,k in[(-9,-66,0),(-17,-63,4),(-25,-58,2),(12,-66,1),(20,-63,5),(28,-57,3),(-32,-50,6),(34,-49,0),(4.5,-70,2),(-3,-72,1)]: tree(k,x,z,rng.uniform(.8,1.1))
# arbustos e plantas grandes
bl=[kit('Bush_Large',leaf='ramo1',keep=.8,grow=1.15),kit('Bush_Large',leaf='ramo3',keep=.8,grow=1.15,seed=2)]; lng=[kit('Bush_Long_1',leaf='ramo1',keep=.8,grow=1.2)]
for i in range(78):
    a=rng.uniform(-2.5,2.5); r=rng.uniform(30.5,50); x,z=polar(r,a)
    if E(x,z)<1.1: continue
    place(rng.choice(bl),(x,float(H(x,z))-.35,z),rng.random()*6.28,rng.uniform(.55,1.15),tint=np.array(rng.choice(VERDE))*rng.uniform(.8,1.05),sway=.6)
for i in range(16):
    x=rng.uniform(-30,33); z=rng.uniform(-68,-58)
    if abs(x-FALL[0])<5: continue
    place(rng.choice(bl),(x,float(H(x,z))-.3,z),rng.random()*6.28,rng.uniform(.7,1.2),tint=rng.choice(VERDE),sway=.5)
def scatter(n,r0,r1,f,gap=0,am=2.75):
    pts=[]; t=0
    while len(pts)<n and t<n*40:
        t+=1; a=rng.uniform(-am,am); r=rng.uniform(r0,r1); x,z=polar(r,a)
        if E(x,z)<1.02 or any((x-p)**2+(z-q)**2<gap*gap for p,q in pts): continue
        pts.append((x,z)); f(x,float(H(x,z)),z)
scatter(34,28.2,37,lambda x,y,z:clump('banana',(x,y-.05,z),rng.uniform(.8,1.35),rng.choice([(1.5,1.4,1.0),(1.3,1.35,1.0),(1.7,1.5,.95)])),3.0)
scatter(40,27,36,lambda x,y,z:clump('filo',(x,y-.03,z),rng.uniform(.9,1.5),rng.choice([(1.5,1.5,1.2),(1.9,1.7,1.1)])),1.8)
scatter(62,24.3,35,lambda x,y,z:clump('feto',(x,y-.03,z),rng.uniform(.5,1.0) if math.hypot(x,z)<27 else rng.uniform(.9,1.4),rng.choice([(1.5,1.5,1.0),(1.8,1.7,.9),(1.3,1.45,1.1)])),1.2)
def gr(x,y,z): grass((x,y-.04,z),rng.uniform(.7,1.2),rng.uniform(.35,.62) if math.hypot(x,z)<27 else rng.uniform(.6,1.1),rng.choice([(1.15,1.08,.9),(1.4,1.2,.8),(1.0,1.05,1.0)]))
scatter(420,23.3,33,gr)
for i in range(120):   # capim da margem
    a=rng.uniform(0,6.283); e=rng.uniform(.97,1.06); x=LC[0]+math.cos(a)*LR[0]*e; z=LC[1]-math.sin(a)*LR[1]*e
    if math.hypot(x,z)>R+1.6 and z>-50: grass((x,max(AGUA-.1,float(H(x,z)))-.03,z),rng.uniform(.7,1.2),rng.uniform(.7,1.4),(1.15,1.12,.9))
for i in range(34):  # tufos baixos dentro da borda
    a=rng.uniform(0,6.283); r=rng.uniform(20.8,22.6); x,z=polar(r,a); grass((x,-.03,z),rng.uniform(.4,.7),rng.uniform(.16,.28),(1.2,1.12,.85),2)
def fl(x,y,z): 
    for _ in range(2): gr(x+rng.uniform(-.3,.3),y,z+rng.uniform(-.3,.3))
    flowers((x,y,z),rng.choice([0,1,2,3,3,2]),rng.randint(5,9),.10)
scatter(26,24,30,fl,1.5)
# mata ao fundo: retratos de árvores virados para o campo, em várias fileiras
def retrato(k,x,z,y,s,tint):
    if k<4: w,h=TAM[k]; u0,v0,u1,v1=k*512+5,5,k*512+507,699
    else: w,h=9.0,5.6; k-=4; u0,v0,u1,v1=k*512+5,709,k*512+507,1016
    if rng.random()<.5: u0,u1=u1,u0
    d=np.array([-x,0,-z])/math.hypot(x,z); a=rng.uniform(-.35,.35); d=np.array([d[0]*math.cos(a)+d[2]*math.sin(a),0,d[2]*math.cos(a)-d[0]*math.sin(a)]); r=np.array([d[2],0,-d[0]]); V=[];U=[];N=[];nv=4
    for i in range(nv+1):
        for j in(0,1,2): V.append(np.array([x,y,z])+r*(j-1)*w*s/2+np.array([0,h*s*i/nv,0])+d*(.9*s if j==1 else 0)); U.append(((u0+(u1-u0)*j/2)/2048,1-(v1+(v0-v1)*i/nv)/1024)); q=d*.75+r*(j-1)*.5+np.array([0,.25+.5*i/nv,0]); N.append(q/np.linalg.norm(q))
    F=[]
    for i in range(nv):
        for j in(0,1): b=i*3+j; F+=[(b,b+1,b+4),(b,b+4,b+3)]
    add('longe',V,N,U,F,tint,[.25*(i//3)/nv for i in range((nv+1)*3)])
TAM=[(14.6,20.07),(11.11,15.28),(12.64,17.38),(12.67,17.42)]
for r0,n,gap in((41,34,5.2),(47,46,5.0),(54,54,5.0),(62,60,5.2),(70,66,5.4)):
    for i in range(n):
        a=(i+rng.uniform(-.35,.35))/n*6.283; r=r0+rng.uniform(-2.4,2.4); x,z=polar(r,a)
        if E(x,z)<1.24 or any((x-p)**2+(z-q)**2<3.6**2 for p,q in taken) or (abs(x-FALL[0])<7 and z<-50 and z>-70): continue
        retrato(rng.choice([0,1,1,2,2,3]),x,z,float(H(x,z))-.6,rng.uniform(.72,1.12),np.array(rng.choice(VERDE))*rng.uniform(.95,1.3))
for r0,n in((37.5,34),(43,44),(50,50),(58,50)):
    for i in range(n):
        a=(i+rng.uniform(-.4,.4))/n*6.283; r=r0+rng.uniform(-1.6,1.6); x,z=polar(r,a)
        if E(x,z)<1.17 or (abs(x-FALL[0])<6 and z<-50 and z>-70): continue
        retrato(4+rng.randrange(4),x,z,float(H(x,z))-.7,rng.uniform(.62,1.0),np.array(rng.choice(VERDE))*rng.uniform(.95,1.3))
for i in range(46):   # cipós no paredão
    a=math.pi*rng.uniform(.02,.98); e=rng.uniform(1.02,1.09); x=LC[0]+math.cos(a)*LR[0]*e; z=LC[1]-math.sin(a)*LR[1]*e
    if abs(x-FALL[0])<3.6 and z<-55 or z>-40: continue
    vine(np.array([x,rng.uniform(5,10.5),z]),rng.uniform(1.5,5),math.atan2(LC[0]-x,LC[1]-z),(1.35,1.35,.95))
# plantas do primeiro plano do menu: só aparecem nele e não fazem sombra no campo
ONDE='menu'
for k,x,z,s,t in[('banana',-4.6,-13.9,1.15,(1.6,1.45,1.0)),('filo',-3.4,-14.6,1.0,(1.7,1.6,1.1)),('feto',-2.9,-13.8,.8,(1.6,1.5,.95)),('feto',-5.2,-15.6,1.1,(1.5,1.5,1.0)),('banana',5.9,-14.3,1.2,(1.5,1.4,1.0)),('filo',4.7,-14.4,.9,(1.8,1.6,1.1)),('feto',4.3,-15.3,.75,(1.6,1.5,.95)),('filo',-6.4,-16.8,1.2,(1.6,1.5,1.1)),('banana',7.6,-16.9,1.1,(1.6,1.45,1.0))]: clump(k,(x,-.03,z),s,t)
for i in range(46):
    sd=rng.choice([-1,1]); x=.6+sd*rng.uniform(2.9,7.5); z=rng.uniform(-18.5,-13.4); grass((x,-.04,z),rng.uniform(.6,1.1),rng.uniform(.3,.75),(1.2,1.1,.88))
ONDE='folha'
# ---- terreno: malha polar, mais fina perto da água
rr=np.concatenate([np.array([0,6,12,17,20,21.6,22.6]),np.linspace(23.4,34,16),np.linspace(35.2,72,28)]); na=150; V=[];F=[]
for i,r in enumerate(rr):
    for j in range(na): a=j/na*2*math.pi; x,z=polar(r,a); V.append((x,float(H(x,z)),z))
for i in range(len(rr)-1):
    for j in range(na):
        a=i*na+j; b=i*na+(j+1)%na; c=a+na; d=b+na; 
        if i==0: F.append((a,c,d)); continue
        F+=[(a,c,d),(a,d,b)]
V=np.array(V); F=np.array(F); n=np.zeros_like(V); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
for k in range(3): np.add.at(n,F[:,k],fn)
n/=np.linalg.norm(n,axis=1)[:,None]; 
if n[:,1].mean()<0: n=-n; F=F[:,::-1]
out=dict(tV=V.astype('f4'),tN=n.astype('f4'),tF=F.astype('i4'))
for g,L in G.items():
    b=0; Fs=[]
    for p in L: Fs.append(p[3]+b); b+=len(p[0])
    out.update({g+'V':np.concatenate([p[0] for p in L]),g+'N':np.concatenate([p[1] for p in L]),g+'U':np.concatenate([p[2] for p in L]),g+'F':np.concatenate(Fs),g+'T':np.concatenate([p[4] for p in L]),g+'S':np.concatenate([p[5] for p in L]),g+'I':np.concatenate([np.full(len(p[0]),i,'i4') for i,p in enumerate(L)])}); print(g,'peças',len(L),'vértices',b,'triângulos',sum(len(p[3]) for p in L))
np.savez('cena.npz',**out); print('terreno',len(F))
