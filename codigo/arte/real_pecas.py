# Peças fotografadas (Poly Haven, CC0) reduzidas para celular, e as copas das árvores viradas em cartões com a foto das próprias folhas.
import sys,os,numpy as np; sys.path.insert(0,'/home/claude/arte'); from ver import *
H='/home/claude/arte/ph/'; R='/home/claude/arte/real/'; J=np.array([[1,0,0],[0,0,1],[0,-1,0]],float); out={}
def malha(o):
    d=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(d); me=e.to_mesh(); me.calc_loop_triangles(); nl=len(me.loops); vi=np.empty(nl,'i4'); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',co); nn=np.empty(nl*3,'f4'); me.corner_normals.foreach_get('vector',nn); uv=np.zeros(nl*2,'f4'); me.uv_layers[0].data.foreach_get('uv',uv)
    T=np.empty(len(me.loop_triangles)*3,'i4'); me.loop_triangles.foreach_get('loops',T); mi=np.empty(len(me.loop_triangles),'i4'); me.loop_triangles.foreach_get('material_index',mi); M=np.array(o.matrix_world); P=(co.reshape(-1,3)[vi]@M[:3,:3].T+M[:3,3])@J.T; N=(nn.reshape(-1,3)@np.linalg.inv(M[:3,:3]))@J.T; N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; uv=uv.reshape(-1,2)
    k=np.round(np.concatenate([P*2000,N*20,uv*4096],1)).astype('i8'); _,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); return P[ix],N[ix],uv[ix],inv.reshape(-1)[T.reshape(-1,3)],mi
def reduz(o,alvo):
    n=len(o.data.polygons)
    if n>alvo*1.05:
        w=o.modifiers.new('w','WELD'); w.merge_threshold=.0004; m=o.modifiers.new('d','DECIMATE'); m.ratio=alvo/n; m.use_collapse_triangulate=True
def guarda(nome,o,alvo,mat):
    reduz(o,alvo); P,N,U,F,mi=malha(o); mats=[m.name for m in o.data.materials]
    for k in np.unique(mi):
        f=F[mi==k]; u,inv=np.unique(f,return_inverse=True); q=nome if len(np.unique(mi))==1 else f'{nome}#{k}'; out[q]=(P[u],N[u],U[u],inv.reshape(-1,3),mat if isinstance(mat,str) else mat[k]); print(q,(mats or ['-'])[k if mats else 0],len(u),len(f),P[u].min(0).round(2),P[u].max(0).round(2))
def abre(r,n): reset(); return [o for o in load(f'{H}polyhaven-models-{r}/{n}/1k/{n}_1k.gltf') if o.type=='MESH']
def zera(o): o.parent=None; o.location=(0,0,0); bpy.context.view_layer.update()
for o in abre('architecture','modular_fort_01'): zera(o); guarda('f:'+o.name.replace('modular_fort_01_',''),o,99999,['parede','friso','reboco'] if len(o.data.materials)==3 else [{'wall':'parede','trim':'friso','aster':'reboco'}[next(k for k in('wall','trim','aster') if k in m.name.split('fort_01')[1])] for m in o.data.materials])
for r,n,t in(('decor-and-art','gothic_statue',14000),('nature-3','namaqualand_boulder_05',1600),('nature','boulder_01',1600),('nature-3','namaqualand_cliff_01',5000),('nature-5','tree_stump_01',1200),('nature','dead_tree_trunk',2400),('nature','dead_tree_trunk_02',2600),('architecture','large_castle_door',6000)):
    for o in abre(r,n): zera(o) if n!='large_castle_door' else 0; guarda(n if n!='large_castle_door' else o.name,o,t,n)
for r,n,t in(('nature-5','rock_moss_set_01',700),('nature-5','rock_moss_set_02',700),('nature','dry_branches_medium_01',420),('nature','fern_02',9999),('nature-5','weed_plant_02',9999)):
    for o in abre(r,n): zera(o); guarda(o.name.replace('_LOD0',''),o,t,n)
for n in('rock_moss_set_01','rock_moss_set_02'):
    for o in abre('nature-5',n): zera(o); guarda('mini_'+o.name,o,150,n)
# árvores: tronco e galhos em malha; folhas em cartões
rng=np.random.RandomState(4)
def arvore(n,k):
    L=abre('nature-2',n); o=L[0]; mats=[m.name for m in o.data.materials]; print(n,mats); P,N,U,F,mi=malha(o); fol=[i for i,m in enumerate(mats) if 'leaves' in m][0]
    C=P[F[mi==fol]].mean(1); print('folhas',len(C),C.min(0).round(1),C.max(0).round(1)); s=C[rng.choice(len(C),60000,replace=False)]
    # pontos espalhados pela copa, um cartão a cada ~0,9 m
    esc=(C.max(0)-C.min(0)).max(); d0=esc/13; cen=[]
    for p in s:
        if len(cen)>420: break
        if not cen or np.min(np.linalg.norm(np.array(cen)-p,axis=1))>d0: cen.append(p)
    cen=np.array(cen); from scipy.spatial import cKDTree; T=cKDTree(s); peso=np.array([len(q) for q in T.query_ball_point(cen,d0*.9)]); cen=cen[peso>np.percentile(peso,18)]; print('cartões',len(cen),'lado',d0*2.3)
    # quatro fotos: pedaços densos da copa vistos de lado
    s_=bpy.context.scene; s_.render.film_transparent=True; s_.view_settings.view_transform='Standard'; s_.cycles.samples=16; s_.cycles.use_denoising=False; s_.render.resolution_x=s_.render.resolution_y=512
    for m in o.data.materials:   # só a cor, sem luz
        nt=m.node_tree; b=[q for q in nt.nodes if q.type=='BSDF_PRINCIPLED'][0]; c=b.inputs['Base Color'].links[0].from_socket; al=b.inputs['Alpha'].links; em=nt.nodes.new('ShaderNodeEmission'); nt.links.new(c,em.inputs[0]); tr=nt.nodes.new('ShaderNodeBsdfTransparent'); mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=1
        if al: nt.links.new(al[0].from_socket,mx.inputs[0])
        nt.links.new(tr.outputs[0],mx.inputs[1]); nt.links.new(em.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],[q for q in nt.nodes if q.type=='OUTPUT_MATERIAL'][0].inputs[0])
    dens=np.array([len(q) for q in T.query_ball_point(cen,d0*1.1)]); esc_=[]
    for i in np.argsort(-dens):
        if all(np.linalg.norm(cen[i]-cen[j])>d0*3 for j in esc_): esc_.append(i)
        if len(esc_)==4: break
    lado=d0*2.3
    for a,i in enumerate(esc_):
        c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s_.collection.objects.link(c); c.data.type='ORTHO'; c.data.ortho_scale=lado; p=cen[i]; b=Vector((p[0],-p[2],p[1])); az=a*1.3; v=Vector((math.sin(az),-math.cos(az),.25)).normalized(); c.location=b+v*lado*.5; c.data.clip_start=lado*.28; c.data.clip_end=lado*.72; c.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler(); s_.camera=c; s_.render.filepath=f'{R}copa{k}{a}.png'; bpy.ops.render.render(write_still=True)
    # a árvore inteira, de longe, já com a luz do fim de tarde (contra o sol)
    for m,(c_,e_) in {}.items(): pass
    np.savez(f'{R}copa{k}.npz',cen=cen,lado=lado,centro=C.mean(0))
    # casca: separa e reduz
    for m in range(len(mats)):
        if m==fol: continue
        f=F[mi==m]; u,inv=np.unique(f,return_inverse=True); q=inv.reshape(-1,3); me=bpy.data.meshes.new('t'); me.from_pydata((P[u]@J).tolist(),[],q.tolist()); l=me.uv_layers.new(); l.data.foreach_set('uv',U[u][q.reshape(-1)].ravel().astype('f4')); [setattr(z,'use_smooth',True) for z in me.polygons]; t=bpy.data.objects.new('t',me); bpy.context.scene.collection.objects.link(t); bpy.context.view_layer.objects.active=t; w=t.modifiers.new('w','WELD'); w.merge_threshold=.0005; guarda(f'{n}:{"galho" if "branch" in mats[m] else "tronco"}',t,1500 if 'branch' in mats[m] else 1900,f'{n}_{"galho" if "branch" in mats[m] else "tronco"}')
arvore('island_tree_01',0); arvore('island_tree_02',1)
for k,n in enumerate(('island_tree_01','island_tree_02')):   # fotos da árvore inteira, para a mata ao longe
    o=abre('nature-2',n)[0]; s=bpy.context.scene; s.render.film_transparent=True; s.view_settings.view_transform='Standard'; s.cycles.samples=20; s.cycles.use_denoising=False; s.render.resolution_x=s.render.resolution_y=512; lo,hi=bounds([o]); S=[q for q in s.objects if q.type=='LIGHT'][0]; S.data.energy=2.2; S.data.color=(1,.82,.6); s.world.node_tree.nodes['Background'].inputs[1].default_value=.75; e=max(hi[0]-lo[0],hi[2]-lo[2],hi[1]-lo[1])*1.04
    for a in range(2):
        z=a*1.7; v=Vector((math.sin(z),-math.cos(z),0)); c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(c); c.data.type='ORTHO'; c.data.ortho_scale=e; c.location=Vector(((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]+e/2))+v*12; c.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler(); s.camera=c; d=Vector((math.cos(z)*.75,math.sin(z)*.75,-.55))-v*(-.25); S.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); s.render.filepath=f'{R}longe{k}{a}.png'; bpy.ops.render.render(write_still=True)
np.savez(R+'pecas.npz',nomes=np.array(list(out)),mats=np.array([v[4] for v in out.values()]),**{f'{i}{c}':v[j] for i,v in enumerate(out.values()) for j,c in enumerate('PNUF')}); print(len(out),'peças',sum(len(v[3]) for v in out.values()),'triângulos')
