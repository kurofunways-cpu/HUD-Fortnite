# Exploradores: corpo e roupa num esqueleto só, uma textura por corpo, e peças soltas (chapéu, cabelo, barba, mochila, escudo).
import sys,math,random,json; sys.path.insert(0,'/home/claude/arte'); from ver import *
import numpy as np, bmesh, cv2
from PIL import Image
Q='/home/claude/arte/ext/quaternius-stage/models/'; TX=Q+'%s/textures/%s.png'; TEMA=sys.argv[1] if len(sys.argv)>1 else 'selva'; SAI=f'dados/{TEMA}/'; import os; os.makedirs(SAI,exist_ok=True)
an=np.load('/tmp/anima.npz'); exec(open('anima.py').read().split('CL=dict')[0].split("L='/home")[1].split('\n',1)[1])   # OS, DEDOS
PAI={'pelvis':None,'spine_01':'pelvis','spine_02':'spine_01','spine_03':'spine_02','neck_01':'spine_03','Head':'neck_01'}
for s in 'lr': PAI.update({f'clavicle_{s}':'spine_03',f'upperarm_{s}':f'clavicle_{s}',f'lowerarm_{s}':f'upperarm_{s}',f'hand_{s}':f'lowerarm_{s}',f'thigh_{s}':'pelvis',f'calf_{s}':f'thigh_{s}',f'foot_{s}':f'calf_{s}',f'ball_{s}':f'foot_{s}'})
JOGO=np.array([[1,0,0],[0,0,1],[0,-1,0]],float); UAL=np.array([[1,0,0],[0,0,1],[0,-1,0]],float)
W,H=2048,1024; out=dict(pessoas={},pecas={},clipes={}); blobs=[]; off=0
def push(a):
    global off
    b=a.tobytes(); b+=b'\0'*(-len(b)%4); o=off; blobs.append(b); off+=len(b); return o
def srgb(n): return np.asarray(Image.open(n).convert('RGB'),'f4')/255
def quatro(o):   # camada de coordenadas que de fato tem desenho
    u=[q for q in o.data.uv_layers if q.active_render][0]; a=np.empty(len(u.data)*2,'f4'); u.data.foreach_get('uv',a); return a.reshape(-1,2)
def raster(polys,w,h):
    m=np.zeros((h,w),'u1')
    for p in polys: cv2.fillPoly(m,[np.round(np.stack([p[:,0]*w,(1-p[:,1])*h],1)*16).astype('i4')],255,cv2.LINE_8,4)
    return m
FILHO={}
for s in 'lr':
    FILHO.update({f'upperarm_{s}':f'lowerarm_{s}',f'lowerarm_{s}':f'hand_{s}',f'hand_{s}':f'middle_01_{s}',f'clavicle_{s}':f'upperarm_{s}'})
    for d in('thumb','index','middle','ring','pinky'): FILHO.update({f'{d}_01_{s}':f'{d}_02_{s}',f'{d}_02_{s}':f'{d}_03_{s}'})
def entre(a,b):  # menor giro que leva a direção a até b
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def ajuste(head):
    # as duas bibliotecas descansam com os braços em ângulos diferentes: leva um descanso ao outro (já nos eixos do jogo)
    al=OS+DEDOS; r=[]; src={b:UAL@an['cab'][i] for i,b in enumerate(al)}; dst={b:JOGO@head[b] for b in al}
    for b in al:
        f=FILHO.get(b); 
        if f is None and b[:-5]+'2_'+b[-1] in al and '_03_' in b: r.append(r[al.index(b.replace('_03_','_02_'))]); continue
        r.append(entre(dst[f]-dst[b],src[f]-src[b]) if f else np.eye(3))
    return np.array(r)
def corpo(sx,tris,traje='Peasant',chave=None,sem=()):
    reset(); roupa=load(Q+f'ModularCharacterOutfitsFantasy/SK_{sx}{traje}.usda'); base=load(Q+f'UniversalBaseCharacters/SK_Superhero{sx}FullBody.usda'); A=[o for o in roupa if o.type=='ARMATURE'][0]
    head={b.name:np.array(b.head_local) for b in A.data.bones}; VS=[];US=[];FS=[];WS=[];MS=[];b0=0; reg={}
    zc=1.40 if sx=='Male' else 1.375; AJ=ajuste(head)
    for o in roupa+base:
        if o.type!='MESH' or any(q in o.name for q in sem): continue
        me=o.data; me.calc_loop_triangles(); V=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',V); V=V.reshape(-1,3).astype(float); NV=np.empty(len(V)*3,'f4'); me.vertices.foreach_get('normal',NV); NV=NV.reshape(-1,3); MW=np.array(A.matrix_world.inverted()@o.matrix_world); V=V@MW[:3,:3].T+MW[:3,3]; NV=NV@MW[:3,:3].T; NV/=np.linalg.norm(NV,axis=1)[:,None]+1e-9; print('   ',o.name,MW.round(2).tolist()[:2]); uv=quatro(o); vi=np.empty(len(me.loops),'i4'); me.loops.foreach_get('vertex_index',vi)
        T=np.empty(len(me.loop_triangles)*3,'i4'); me.loop_triangles.foreach_get('loops',T); T=T.reshape(-1,3); mi=np.empty(len(me.loop_triangles),'i4'); me.loop_triangles.foreach_get('material_index',mi)
        names=[g.name for g in o.vertex_groups]; wt=np.zeros((len(V),len(OS)+len(DEDOS))); al=OS+DEDOS
        for v in me.vertices:
            for g in v.groups:
                n=names[g.group]; n=n.replace('_04_leaf','_03').replace('ball_leaf','ball'); n='pelvis' if n=='root' else n
                if n in al: wt[v.index,al.index(n)]+=g.weight
        wt/=np.maximum(wt.sum(1,keepdims=True),1e-6); isbase=o in base; mats=[m.name for m in me.materials]
        if isbase:
            if 'Superhero' in mats[0]:
                ok=(V[:,2]>zc+np.where(V[:,1]>.0,.085,0))&(np.abs(V[:,0])<np.where(V[:,2]<zc+.09,.075,.2)); T=T[ok[vi[T]].all(1)]; mi=mi[:len(T)]
                k=np.clip((1.53-V[:,2])/.08,0,1)[:,None]; V=V-NV*.012*k          # o pescoço entra na gola sem furar a camisa
                fora=((uv[T][...,0]>.5)|(uv[T][...,1]<.5)).any(1); uv=uv.copy(); uv[np.unique(T[fora])]=(.18,.695); U=np.stack([.5+np.clip(uv[:,0],0,.5),1-np.clip(1-uv[:,1],0,.5)/.5*(704/1024)],1); part='pele'
            else:       # olhos e sobrancelhas: cores chapadas num cantinho da textura
                olho='Eyes' in o.name or o.name=='Face_001'
                if olho: u=np.clip(uv,.01,.99); U=np.stack([(8+u[:,0]*112)/W,1-(904+8+(1-u[:,1])*104)/H],1); part='olho'
                else: U=np.tile(np.array([[(140)/W,1-(960)/H]]),(len(uv),1)); part='sobr'
        else: U=np.stack([uv[:,0]*.5,1-(1-uv[:,1])*(900/1024)],1); nm=o.name.split(traje+'_')[1]; part='capuz' if 'Hood' in nm else 'aco' if nm.startswith('Acc') or 'Bracer' in nm else {'B':'corpo','A':'mangas','F':'botas','L':'calca'}[nm[0]]
        sel=np.ones(len(T),bool)
        if part=='mangas' and len(mats)>1:   # mãos com pele
            sk=mi==[i for i,m in enumerate(mats) if 'Regular' in m][0]; lp=np.unique(T[sk]); U[lp]=np.stack([.5+(uv[lp,0]-.36)/.64*.5,1-(704+(1-uv[lp,1])/.80*320)/H],1); sel=~sk; reg.setdefault('mao',[]).extend(U[t] for t in T[sk])
        reg.setdefault(part,[]).extend(U[t] for t in T[sel]); VS.append(V[vi]); US.append(U); WS.append(wt[vi]); FS.append(T+b0); b0+=len(vi)
    V=np.concatenate(VS);U=np.concatenate(US);w=np.concatenate(WS);F=np.concatenate(FS); al=OS+DEDOS
    # fecha os dedos como quem segura o escudo
    D=UAL@an['guarda_R'][0]@UAL.T@AJ; D=JOGO.T@D@JOGO; V2=V.copy(); acc=np.zeros_like(V); 
    for s in 'lr':
        hi=al.index(f'hand_{s}'); 
        for d in('thumb','index','middle','ring','pinky'):
            Rp=np.eye(3); tp=np.zeros(3)
            for i in(1,2,3):
                n=f'{d}_0{i}_{s}'; k=al.index(n); prev=hi if i==1 else al.index(f'{d}_0{i-1}_{s}'); loc=np.linalg.inv(D[prev])@D[k]; h=head[n]; Rn=Rp@loc; tn=Rp@h+tp-Rn@h; ww=w[:,k:k+1]; acc+=ww*((V@Rn.T+tn)-V); Rp,tp=Rn,tn; w[:,hi]+=w[:,k]; w[:,k]=0
    V=V2+acc; w=w[:,:len(OS)]
    # uma malha só, simplificada, com os pesos juntos
    key=np.round(V*20000).astype('i8'); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); F2=inv[F]; good=(F2[:,0]!=F2[:,1])&(F2[:,1]!=F2[:,2])&(F2[:,0]!=F2[:,2]); F=F[good];F2=F2[good]; me=bpy.data.meshes.new('p'); me.from_pydata(V[ix].tolist(),[],F2.tolist()); u=me.uv_layers.new(); 
    fk={tuple(sorted(f)):i for i,f in enumerate(F2.tolist())}; lu=np.zeros((len(me.loops),2),'f4')
    for p in me.polygons:
        i=fk[tuple(sorted(p.vertices))]; m={int(F2[i][j]):F[i][j] for j in range(3)}
        for l in p.loop_indices: lu[l]=U[m[me.loops[l].vertex_index]]
    u.data.foreach_set('uv',lu.ravel()); [setattr(p,'use_smooth',True) for p in me.polygons]; o=bpy.data.objects.new('p',me); bpy.context.scene.collection.objects.link(o)
    for j,n in enumerate(OS):
        g=o.vertex_groups.new(name=n)
        for i in np.where(w[ix][:,j]>.01)[0]: g.add([int(i)],float(w[ix][i,j]),'REPLACE')
    # o rosto fica com mais detalhe que a roupa
    gg=o.vertex_groups.new(name='simplifica'); hw=w[ix][:,OS.index('Head')]; [gg.add([int(i)],float(1-.82*hw[i]),'REPLACE') for i in range(len(ix))]
    m=o.modifiers.new('d','DECIMATE'); m.ratio=tris/len(F2); m.vertex_group='simplifica'; m.vertex_group_factor=1.0; m.use_collapse_triangulate=True
    ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles(); nl=len(ev.loops); vi=np.empty(nl,'i4'); ev.loops.foreach_get('vertex_index',vi); co=np.empty(len(ev.vertices)*3,'f4'); ev.vertices.foreach_get('co',co); co=co.reshape(-1,3); nn=np.empty(nl*3,'f4'); ev.corner_normals.foreach_get('vector',nn); nn=nn.reshape(-1,3); uv=np.empty(nl*2,'f4'); ev.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); T=np.empty(len(ev.loop_triangles)*3,'i4'); ev.loop_triangles.foreach_get('loops',T); T=T.reshape(-1,3); wv=np.zeros((len(co),len(OS)))
    for v in ev.vertices:
        for g in v.groups:
            if g.group<len(OS): wv[v.index,g.group]=g.weight
    key=np.round(np.concatenate([co[vi]*20000,uv*4096,nn*12],1)).astype('i8'); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); P=co[vi][ix]@JOGO.T; N=nn[ix]@JOGO.T; UV=uv[ix]; ww=wv[vi][ix]; top=np.argsort(-ww,1)[:,:4]; wq=np.take_along_axis(ww,top,1); wq/=wq.sum(1,keepdims=True); wi=np.round(wq*255); wi[:,0]+=255-wi.sum(1); F=inv[T]
    ossos=[(head[n]@JOGO.T).round(5).tolist() for n in OS]; r=dict(n=len(P),t=int(F.size),p=push(P.astype('<f4')),nn=push(np.round(N*127).astype('i1').reshape(-1,3).copy() if 0 else np.concatenate([np.round(N*127),np.zeros((len(N),1))],1).astype('i1')),u=push(UV.astype('<f4')),j=push(top.astype('u1')),w=push(wi.astype('u1')),i=push(F.astype('<u2')),ossos=ossos); print(sx,'vértices',len(P),'triângulos',len(F))
    # ---- textura
    img=np.zeros((H,W,3),'f4'); nm=np.zeros((H,W,3),'f4')+np.array([.5,.5,1]); pe=cv2.resize(srgb(TX%('ModularCharacterOutfitsFantasy',f'T_{traje}_D')),(1024,900),interpolation=cv2.INTER_AREA); pn=cv2.resize(srgb(TX%('ModularCharacterOutfitsFantasy',f'T_{traje}_N')),(1024,900),interpolation=cv2.INTER_AREA); img[:900,:1024]=pe; nm[:900,:1024]=pn
    for a,b in((img,srgb(TX%('UniversalBaseCharacters',f'T_Superhero{sx}Dark_D'))),(nm,srgb(TX%('UniversalBaseCharacters',f'T_Superhero{sx}_N')))): a[:704,1024:]=cv2.resize(b[:1024,:1024],(1024,704),interpolation=cv2.INTER_AREA)
    for a,b in((img,srgb(TX%('ModularCharacterOutfitsFantasy',f'T_Regular{sx}Dark_D'))),(nm,srgb(TX%('ModularCharacterOutfitsFantasy',f'T_Regular{sx}_N')))): a[704:,1024:]=cv2.resize(b[:1638,737:],(1024,320),interpolation=cv2.INTER_AREA)
    eye=srgb(TX%('UniversalBaseCharacters','T_EyeBrown_D')); img[904:1024,0:120]=cv2.resize(eye,(120,120),interpolation=cv2.INTER_AREA); img[904:,120:200]=(.10,.065,.045); nm[904:,:200]=(.5,.5,1)
    ms={k:raster([q for q in v],W,H)>0 for k,v in reg.items()}; lum=img@np.array([.3,.59,.11]); sat=img.max(2)-img.min(2)
    metal=np.zeros((H,W),bool)
    if traje=='Peasant':
        if sx=='Male': pano=(ms['corpo']|ms['mangas'])&(lum>.33)&(sat<.30)
        else: pano=((ms['mangas'])&(lum>.33)&(sat<.30))|(ms['corpo']&(lum>.10))
        pano&=~ms.get('mao',np.zeros_like(pano)); base_=cv2.GaussianBlur(np.where(pano,lum,0).astype('f4'),(0,0),26)/np.maximum(cv2.GaussianBlur(pano.astype('f4'),(0,0),26),1e-3); g=np.clip(lum/np.maximum(base_,.05),.35,1.5)*.74; img=np.where(pano[...,None],g[...,None]*np.array([1,.985,.95]),img)
        cal=ms['calca']; bl=cv2.GaussianBlur(np.where(cal,lum,0).astype('f4'),(0,0),30)/np.maximum(cv2.GaussianBlur(cal.astype('f4'),(0,0),30),1e-3); g=np.clip(lum/np.maximum(bl,.03),.3,1.7); img=np.where((cal&(lum<.42))[...,None],np.clip(g[...,None]**.8*np.array([.47,.41,.29]),0,1),img)
        bo=ms['botas']; img=np.where(bo[...,None],np.clip(img*np.array([1.55,1.35,1.2])+.02,0,1),img)
        if sx=='Female': lu=ms['mangas']&~pano; img=np.where(lu[...,None],np.clip(img*np.array([1.9,1.55,1.3])+.025,0,1),img)
    else:   # andarilho das ruínas: pano que troca de cor, couro escuro e aço
        rp=ms['corpo']|ms['mangas']|ms['botas']|ms['calca']|ms['aco']|ms.get('capuz',np.zeros((H,W),bool)); rp&=~ms.get('mao',np.zeros_like(rp)); G_=img[...,1]-np.maximum(img[...,0],img[...,2]); verde=rp&(G_>.035); claro=verde&(lum>.19); escuro=verde&~claro; branco=rp&(lum>.42)&(sat<.22)&~verde; couro=rp&~verde&~branco
        pano=claro; base_=cv2.GaussianBlur(np.where(pano,lum,0).astype('f4'),(0,0),30)/np.maximum(cv2.GaussianBlur(pano.astype('f4'),(0,0),30),1e-3); g=np.clip(lum/np.maximum(base_,.05),.3,1.6)*.62; img=np.where(pano[...,None],g[...,None]*np.array([1,.97,.92]),img)
        bl=cv2.GaussianBlur(np.where(escuro,lum,0).astype('f4'),(0,0),30)/np.maximum(cv2.GaussianBlur(escuro.astype('f4'),(0,0),30),1e-3); img=np.where(escuro[...,None],np.clip(lum/np.maximum(bl,.02),.3,2)[...,None]*np.array([.155,.15,.15]),img)
        aco=couro&(ms['botas']|ms['aco']); img=np.where(couro[...,None],np.clip(lum[...,None]*np.array([1.05,.80,.60])*.95,0,1),img); la=cv2.GaussianBlur(np.where(aco,lum,0).astype('f4'),(0,0),18)/np.maximum(cv2.GaussianBlur(aco.astype('f4'),(0,0),18),1e-3); img=np.where(aco[...,None],np.clip(lum/np.maximum(la,.04),.35,1.9)[...,None]*np.array([.40,.40,.41]),img); img=np.where(branco[...,None],np.clip(lum[...,None]*np.array([.74,.71,.66]),0,1),img); metal=aco|branco
    usado=np.zeros((H,W),bool)
    for v in ms.values(): usado|=v
    mk=np.zeros((H,W,3),'u1'); mk[...,0]=pano*255; mk[...,1]=(ms.get('mao',0)|ms['pele'])*255; mk[...,2]=metal*255; f8=(np.clip(img,0,1)*255).astype('u1'); d=(~usado).astype('u1')
    f8=np.where(d[...,None]>0,cv2.dilate(np.where(usado[...,None],f8,0).astype('u1'),np.ones((9,9),'u1')),f8); mk=np.where(d[...,None]>0,cv2.dilate(mk,np.ones((7,7),'u1')),mk)
    k=chave or {'Male':'m','Female':'f'}[sx]; AJU[k]=AJ; Image.fromarray(f8).save(SAI+f'pele_{k}.webp',quality=86,method=6); nq=nm*2-1; nq/=np.maximum(np.linalg.norm(nq,axis=2,keepdims=True),1e-3); Image.fromarray(((nq*.5+.5)*255).astype('u1')).resize((W//2,H//2),Image.LANCZOS).save(SAI+f'relevo_{k}.webp',quality=84,method=6); Image.fromarray(mk).resize((512,256),Image.BOX).save(SAI+f'tinta_{k}.webp',quality=90,method=6)
    out['pessoas'][k]=r; return head
AJU={}
if TEMA=='selva': HM=corpo('Male',7400); HF=corpo('Female',7600)
else: HM=corpo('Male',8600,'Ranger','m'); HF=corpo('Female',8600,'Ranger','f'); corpo('Male',7600,'Ranger','e',sem=('Hood',))
# ---- peças soltas: posição relativa ao osso, cor por ponto
def peca(nome,V,N,C,F,osso,cab,**ex):
    M4=np.zeros((len(V),1)) if np.shape(C)[1]<4 else np.asarray(C)[:,3:4]*255; C=np.asarray(C)[:,:3]; V=np.asarray(V,float)@JOGO.T-(cab[osso]@JOGO.T); N=np.asarray(N,float)@JOGO.T; N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; C=np.clip(np.asarray(C),0,1); out['pecas'][nome]=dict(n=len(V),t=int(np.size(F)),p=push(V.astype('<f4')),nn=push(np.concatenate([np.round(N*127),np.zeros((len(N),1))],1).astype('i1')),c=push(np.concatenate([np.round(np.sqrt(C)*255),M4],1).astype('u1')),i=push(np.asarray(F).astype('<u2')),osso=OS.index(osso),lo=V.min(0).round(4).tolist(),hi=V.max(0).round(4).tolist(),**ex); print(nome,'triângulos',np.size(F)//3)
def pega(obs,ratio,corf,ang=.7,giro=0,esc=1,desl=(0,0,0)):
    Vs=[];Ns=[];Cs=[];Fs=[];b=0
    for o in obs:
        if o.type!='MESH': continue
        me=o.data
        if ratio<1: m=o.modifiers.new('d','DECIMATE'); m.ratio=ratio; m.use_collapse_triangulate=True
        [m_ for m_ in o.modifiers if m_.type=='ARMATURE' and o.modifiers.remove(m_)]
        [setattr(p,'use_smooth',True) for p in me.polygons]; ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); ev=ev.to_mesh(); ev.calc_loop_triangles(); nl=len(ev.loops); vi=np.empty(nl,'i4'); ev.loops.foreach_get('vertex_index',vi); co=np.empty(len(ev.vertices)*3,'f4'); ev.vertices.foreach_get('co',co); co=co.reshape(-1,3)[vi]; nn=np.empty(nl*3,'f4'); ev.corner_normals.foreach_get('vector',nn); nn=nn.reshape(-1,3); T=np.empty(len(ev.loop_triangles)*3,'i4'); ev.loop_triangles.foreach_get('loops',T); mi=np.empty(len(ev.polygons),'i4'); ev.polygons.foreach_get('material_index',mi); lm=np.empty(nl,'i4')
        for p in ev.polygons: lm[p.loop_start:p.loop_start+p.loop_total]=mi[p.index]
        uv=np.zeros((nl,2),'f4')
        if ev.uv_layers: ev.uv_layers[0].data.foreach_get('uv',uv.ravel()); u=np.empty(nl*2,'f4'); ev.uv_layers[0].data.foreach_get('uv',u); uv=u.reshape(-1,2)
        # arestas vivas nos objetos de poucos lados
        fn=np.empty(len(ev.polygons)*3,'f4'); ev.polygons.foreach_get('normal',fn); fn=fn.reshape(-1,3); ln=np.empty((nl,3),'f4')
        for p in ev.polygons: ln[p.loop_start:p.loop_start+p.loop_total]=fn[p.index]
        k=(nn*ln).sum(1)<math.cos(ang); nn=np.where(k[:,None],ln,nn); M=np.array(o.matrix_world); co=co@M[:3,:3].T+M[:3,3]; nn=nn@M[:3,:3].T; c=corf(co,uv,lm,[m.name for m in me.materials]); Vs.append(co);Ns.append(nn);Cs.append(c);Fs.append(T.reshape(-1,3)+b); b+=nl
    V=np.concatenate(Vs);N=np.concatenate(Ns);C=np.concatenate(Cs);F=np.concatenate(Fs); g=math.radians(giro); R=np.array([[math.cos(g),-math.sin(g),0],[math.sin(g),math.cos(g),0],[0,0,1]]); V=V@R.T*esc+np.array(desl); N=N@R.T; N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
    key=np.round(np.concatenate([V*8000,N*20,C*60],1)).astype('i8'); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); return V[ix],N[ix],C[ix],inv.reshape(-1)[F]
if TEMA=='selva':
    h1=srgb(TX%('UniversalBaseCharacters','T_Hair1_D'))**2.2; h2=srgb(TX%('UniversalBaseCharacters','T_Hair2_D'))**2.2
    def fio(co,uv,lm,ms):
        t=h2 if any('2' in m for m in ms) else h1; x=np.clip((uv[:,0]%1)*2047,0,2047).astype(int); y=np.clip((1-uv[:,1]%1)*2047,0,2047).astype(int); l=t[y,x].mean(1); l=l/np.median(l); return np.repeat(np.clip(l,.45,1.7)[:,None]*.5,3,1)
    for nome,f,cab,r in(('partido','S_HairSimpleParted',HM,.75),('raspado','S_HairBuzzed',HM,1),('barba','S_HairBeard',HM,1),('coques','S_HairBuns',HF,.5),('longo','S_HairLong',HF,.55)):
        reset(); V,N,C,F=pega(load(Q+'UniversalBaseCharacters/'+f+'.usda'),r,fio); print(nome,V.min(0).round(2),V.max(0).round(2)); peca(nome,V,N,C,F,'Head',cab)
    reset(); cor={'Brown':(.30,.205,.105),'LightGreen':(.165,.175,.082),'Green':(.115,.128,.058),'Gold':(.50,.36,.13)}
    def pano(co,uv,lm,ms): 
        c=np.array([cor[m.split('.')[0]] for m in ms])[lm]; r=np.random.RandomState(2); return c*(.86+.2*np.sin(co[:,:1]*7+co[:,2:]*9)*.3+r.rand(len(c),1)*.10)*np.clip(.62+.42*(co[:,2:]-co[:,2].min())/np.ptp(co[:,2]),0,1.05)
    obs=load(Q+'Survival/S_Backpack.usda'); lo,hi=bounds(obs); V,N,C,F=pega(obs,.8,pano,ang=.62); s=.50/(hi[2]-lo[2]); print('mochila',lo,hi); V=(V-np.array([(lo[0]+hi[0])/2,0,(lo[2]+hi[2])/2]))*s; np.savez('/tmp/mochila.npz',V=V,N=N,C=C,F=F)
    peca('mochila',V*[-1,-1,1]*1.0+np.array([0,.205,1.30]),N*[-1,-1,1],C,F,'spine_03',HM)
    # chapéu de aba larga, feito aqui
    def chapeu(c1,c2,cab,topo,esc=1.0):
        prof=[(0,.128),(.045,.130),(.075,.118),(.092,.085),(.100,.030),(.106,.004),(.128,.000),(.165,-.006),(.198,-.002),(.202,-.006),(.165,-.012),(.110,-.010)]; n=30; V=[];C=[];F=[]
        for r,z in prof:
            for j in range(n):
                a=j/n*2*math.pi; rx,ry=r*.94,r*1.10; x,y=-math.sin(a)*rx,-math.cos(a)*ry; zz=z
                if r>.12: zz+=.034*(abs(math.sin(a))**2.2)*((r-.12)/.08) - .018*max(0,math.cos(a))*((r-.12)/.08)     # aba dobrada dos lados e caída na frente
                if r<.09 and z>.1: zz-=.026*math.exp(-(x/.026)**2)*(1-r/.13)                                              # vinco no alto
                V.append((x,y,zz)); C.append(np.array(c2 if .004<z<.045 and r<.107 else c1)*(1 if z>-.004 else .55)*(.9+.12*math.sin(a*3+r*40)))
        for i in range(len(prof)-1):
            for j in range(n): a,b=i*n+j,i*n+(j+1)%n; F+=[(a,a+n,b+n),(a,b+n,b)]
        V=np.array(V); F=np.array(F); N=np.zeros_like(V); f=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); [np.add.at(N,F[:,k],f) for k in range(3)]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
        if N[3*n:4*n,2].mean()<0 and (N[3*n:4*n,:2]*V[3*n:4*n,:2]).sum()<0: N=-N; F=F[:,::-1]
        return V*esc+np.array(topo),N,np.array(C),F
    V,N,C,F=chapeu((.36,.25,.135),(.07,.045,.03),HM,(0,-.005,1.742),1.0); peca('chapeu',V,N,C,F,'Head',HM); V,N,C,F=chapeu((.40,.33,.20),(.22,.06,.04),HF,(0,-.005,1.700),.99); peca('chapeuf',V,N,C,F,'Head',HF)
# auxiliares usados pelos dois estilos ficam fora do bloco
if TEMA=='selva':
    # escudo de madeira do kit, com ferragem
    reset(); tf=srgb(TX%('FantasyPropsMegaKit','T_TrimFurniture_D'))**2.2; tm=srgb(TX%('FantasyPropsMegaKit','T_TrimMetal_D'))**2.2; tp=srgb(TX%('FantasyPropsMegaKit','T_TrimProps_D'))**2.2
    def esc_(co,uv,lm,ms):
        c=np.zeros((len(co),3)); x=(uv[:,0]%1*2047).astype(int); y=((1-uv[:,1]%1)*2047).astype(int)
        for i,m in enumerate(ms): t=tf if 'Furn' in m else tm if 'Metal' in m else tp; k=lm==i; c[k]=t[y[k],x[k]]
        return c
    obs=load(Q+'FantasyPropsMegaKit/S_ShieldWooden.usda'); 
    for o in obs:
        if o.type=='MESH': m=o.modifiers.new('s','SUBSURF'); m.subdivision_type='SIMPLE'; m.levels=1
    lo,hi=bounds(obs); print('escudo',lo,hi); V,N,C,F=pega(obs,1,esc_,ang=.6); V=V-np.array([(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2]); np.savez('/tmp/escudo.npz',V=V,N=N,C=C,F=F); peca('escudo',V+HM['hand_l'],N,C,F,'hand_l',HM)
# ---- armas: cor por ponto e, no quarto valor, se é metal
CORES={'LightSteel':(.60,.61,.64,1),'DarkSteel':(.17,.17,.20,1),'Steel':(.44,.45,.48,1),'LightMetal':(.46,.47,.50,1),'DarkMetal':(.10,.10,.115,1),'Metal':(.25,.26,.285,1),'LightGold':(.98,.74,.34,1),'Golden':(.86,.58,.19,1),'Gold':(.80,.53,.17,1),'DarkGrey':(.09,.09,.10,1),'Grey':(.36,.365,.385,1),'LightRed':(.50,.035,.025,1),'Red':(.20,.02,.02,.4),'DarkWood':(.105,.050,.026,0),'LightWood':(.27,.140,.065,0),'Wood':(.185,.088,.042,0),'DarkBrown':(.08,.045,.03,0),'Brown':(.16,.085,.045,0),'Black2':(.03,.03,.035,.3),'Black':(.022,.022,.026,.2)}
def matcor(co,uv,lm,ms):
    c=np.array([next((CORES[k] for k in sorted(CORES,key=len,reverse=True) if m.startswith(k)),(.4,.4,.42,1)) for m in ms])[lm].astype(float); q=co/np.ptp(co,axis=0).max(); n=np.sin(q[:,0]*47+q[:,2]*31)*np.sin(q[:,2]*83+q[:,1]*60)+.6*np.sin(q[:,2]*211+q[:,0]*170); c[:,:3]*=(1+.10*n)[:,None]; return c
def pega4(f,cor=matcor,ang=.55,sub=0):
    reset(); obs=load(Q+f+'.usda')
    if sub:
        for o in obs:
            if o.type=='MESH': m=o.modifiers.new('s','SUBSURF'); m.subdivision_type='SIMPLE'; m.levels=sub
    return pega(obs,1,cor,ang=ang)
al=OS+DEDOS; hr=lambda cab:cab['hand_r']; palma=HM['hand_r']+(HM['middle_01_r']-HM['hand_r'])*.72+np.array([0,0,-.030])
def espada(nome,f,comp,pega_=.14,cor=matcor):
    V,N,C,F=pega4(f,cor); meio=V[(V[:,2]-V[:,2].min())>.45*np.ptp(V[:,2])]
    if np.ptp(meio[:,0])<np.ptp(meio[:,1]): G_=np.array([[0,1,0],[-1,0,0],[0,0,1]],float); V=V@G_.T; N=N@G_.T   # o fio fica no plano do braço
    h=np.ptp(V[:,2]); k=comp/h; z0=V[:,2].min()+h*pega_; cx=(V[:,0].min()+V[:,0].max())/2; cy=(V[:,1].min()+V[:,1].max())/2; V=(V-[cx,cy,z0])*k; R=np.array([[1,0,0],[0,0,-1],[0,1,0]],float); V=V@R.T+palma; N=N@R.T; p=(JOGO@(palma+np.array([0,-(1-pega_)*comp,0]))-JOGO@HM['hand_r']); b=(JOGO@(palma+np.array([0,-comp*.22,0]))-JOGO@HM['hand_r']); peca(nome,V,N,C,F,'hand_r',HM,ponta=p.round(4).tolist(),base=b.round(4).tolist())
def fogo(nome,f,comp,gx,gz,mz):
    V,N,C,F=pega4(f); L=np.ptp(V[:,0]); k=comp/L; Hh=np.ptp(V[:,2]); o=np.array([V[:,0].min()+gx*L,(V[:,1].min()+V[:,1].max())/2,V[:,2].min()+gz*Hh]); q=np.array([V[:,0].max(),o[1],V[:,2].min()+mz*Hh]); R=np.array([[-1,0,0],[0,0,-1],[0,-1,0]],float); f_=lambda P:(P-o)*k@R.T+palma; peca(nome,f_(V),N@R.T,C,F,'hand_r',HM,ponta=(JOGO@f_(q)-JOGO@HM['hand_r']).round(4).tolist())
def escudo(nome,f,alt,cor=matcor,sub=0):
    V,N,C,F=pega4(f,cor,sub=sub); k=alt/np.ptp(V[:,2]); V=(V-(V.min(0)+V.max(0))/2)*k; peca(nome,V+HM['hand_l'],N,C,F,'hand_l',HM)
MW,UG='MedievalWeapons/S_','UltimateGun/S_'
if TEMA=='selva': espada('espada0','KnightCharacter/S_Sword',1.02,.17); espada('espada1','KnightCharacter/S_Katana',1.08,.12); espada('espada2',MW+'SwordGolden',1.18)
else: espada('espada0',MW+'SwordBig',1.52); espada('espada1',MW+'Sword_2',1.28); espada('espada2',MW+'Claymore',1.60); escudo('escudo1',MW+'ShieldHeater',.70); escudo('escudo2',MW+'ShieldRound_2',.62); escudo('escudo3',MW+'ShieldCelticGolden',.80)
fogo('arma0',UG+'Revolver_1',.36,.13,.40,.86); fogo('arma1',UG+'ShotgunSawedOff',.60,.13,.44,.86); fogo('arma2','Survival/S_Shotgun_2',.98,.245,.52,.80)
if TEMA=='ruinas':
    elmo=lambda n,f,k,dy,dz,cor=matcor:(lambda q:peca(n,(q[0]-(q[0].min(0)+q[0].max(0))/2)*k+np.array([0,dy,dz]),q[1],q[2],q[3],'Head',HM))(pega4('KnightCharacter/'+f,cor,ang=.9))
    elmo('elmo1','S_Helmet3',.178,-.005,1.700); elmo('elmo2','S_Helmet2',.172,-.005,1.700)
# ---- movimentos: giro local de cada osso, 20 quadros por segundo
def quat(M):
    M=np.asarray(M); w=np.sqrt(np.maximum(0,1+M[...,0,0]+M[...,1,1]+M[...,2,2]))/2; x=np.sqrt(np.maximum(0,1+M[...,0,0]-M[...,1,1]-M[...,2,2]))/2; y=np.sqrt(np.maximum(0,1-M[...,0,0]+M[...,1,1]-M[...,2,2]))/2; z=np.sqrt(np.maximum(0,1-M[...,0,0]-M[...,1,1]+M[...,2,2]))/2
    x=np.copysign(x,M[...,2,1]-M[...,1,2]); y=np.copysign(y,M[...,0,2]-M[...,2,0]); z=np.copysign(z,M[...,1,0]-M[...,0,1]); q=np.stack([x,y,z,w],-1); return q/np.linalg.norm(q,axis=-1,keepdims=True)
for k in an.files:
    if not k.endswith('_R'): continue
    n=k[:-2]; R=an[k][:,:len(OS)].astype(float); R=UAL@R@UAL.T@AJU['m'][:len(OS)]; U_,_,Vt=np.linalg.svd(R); R=U_@Vt; loc=np.empty_like(R)
    for j,b in enumerate(OS): p=PAI[b]; loc[:,j]=R[:,j] if p is None else np.transpose(R[:,OS.index(p)],(0,2,1))@R[:,j]
    q=quat(loc); 
    for f in range(1,len(q)): s=np.sign((q[f]*q[f-1]).sum(-1)); s[s==0]=1; q[f]*=s[...,None]
    P=an[n+'_P']@UAL.T; passo=1 if len(q)<34 else 2; laco=n in('parado','olha','guarda','bracos','f','fl','fr','l','r','b','bl','br','corre','ar'); q=q[::passo];P=P[::passo]
    out['clipes'][n]=dict(n=len(q),fps=30/passo,laco=laco,q=push(np.round(q*32767).astype('<i2')),d=push(P.astype('<f4')))
out['ossos']=OS; out['pai']=[-1 if PAI[b] is None else OS.index(PAI[b]) for b in OS]; out['bacia']=float(an['ph'][2]); open(SAI+'gente.bin','wb').write(b''.join(blobs)); json.dump(out,open(SAI+'gente.json','w')); print('gente.bin %.2f MB'%(off/1e6))
