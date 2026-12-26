# A mão gigante do céu: a mão do corpo base (CC0, Quaternius), em três poses, alisada e com antebraço que some na nuvem.
import sys; sys.path.insert(0,'/home/claude/arte'); from ver import *; import numpy as np, bmesh, mathutils
Q='/home/claude/arte/ext/quaternius-stage/models/'; reset(); base=load(Q+'UniversalBaseCharacters/SK_SuperheroMaleFullBody.usda'); A=[o for o in base if o.type=='ARMATURE'][0]
for o in base: print(o.name,o.type,len(o.data.vertices) if o.type=='MESH' else '')
print([b.name for b in A.data.bones if b.name.endswith('_r')])
for b in A.data.bones:
    if b.name.endswith('_r') and ('hand' in b.name or 'index' in b.name or 'thumb' in b.name): print(b.name,np.array(b.head_local).round(3),np.array(b.tail_local).round(3),np.array(b.matrix_local)[:3,:3].round(2).tolist())
E0=np.eye(3)
def rot(v,a): v=np.asarray(v,float); v=v/np.linalg.norm(v); K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
o=[q for q in base if q.name.startswith('Sphere_005')][0]; me=o.data; MW=np.array(A.matrix_world.inverted()@o.matrix_world); V=np.array([v.co for v in me.vertices])@MW[:3,:3].T+MW[:3,3]
names=[g.name for g in o.vertex_groups]; D=['thumb','index','middle','ring','pinky']; OSSO=['lowerarm_r','hand_r']+[f'{d}_0{i}_r' for d in D for i in(1,2,3)]; W=np.zeros((len(V),len(OSSO)))
for v in me.vertices:
    for g in v.groups:
        n=names[g.group].replace('_04_leaf','_03')
        if n in OSSO: W[v.index,OSSO.index(n)]+=g.weight
sel=(W.sum(1)>.6)&(V[:,0]<-.56); W/=np.maximum(W.sum(1,keepdims=True),1e-6); H={b.name:np.array(b.head_local) for b in A.data.bones}
CURL=(0,-1,0)
def pose(P):   # P: dedo -> (dobra1,dobra2,dobra3,abre) ; polegar: rotações próprias
    M={ 'lowerarm_r':(np.eye(3),np.zeros(3)),'hand_r':(np.eye(3),np.zeros(3))}
    for d in D:
        R,t=M['hand_r']
        for i in(1,2,3):
            n=f'{d}_0{i}_r'; a=P[d]; h=H[n]
            if d=='thumb': L={1:rot((1,0,0),a[0])@rot((0,0,1),a[3])@rot((0,1,0),a[4]),2:rot((.58,-.62,-.49),a[1]),3:rot((.58,-.62,-.49),a[2])}[i]
            else: L=rot(CURL,a[i-1])@(rot((0,0,1),a[3]) if i==1 else E0)
            Rn=R@L; tn=R@h+t-Rn@h; M[n]=(Rn,tn); R,t=Rn,tn
    out=np.zeros_like(V)
    for k,n in enumerate(OSSO): R,t=M[n]; out+=W[:,k:k+1]*(V@R.T+t)
    return out,{n:M[n] for n in M}
POSES=dict(aponta=dict(index=(.05,.06,.04,0),middle=(.95,1.35,.85,0),ring=(1.15,1.45,.9,0),pinky=(1.25,1.45,.9,.05),thumb=(.75,.45,.75,.1,0)),
  aberta=dict(index=(.18,.25,.2,-.16),middle=(.15,.22,.2,-.02),ring=(.2,.28,.22,.10),pinky=(.28,.34,.25,.26),thumb=(-.15,.1,.1,.15,0)),
  fecha=dict(index=(.75,.85,.5,-.05),middle=(.8,.9,.5,0),ring=(.85,.95,.5,.03),pinky=(.95,.95,.5,.08),thumb=(.8,.35,.45,.2,.1)))
[setattr(q,'hide_render',True) for q in base]; faces=[tuple(p.vertices) for p in me.polygons if all(sel[v] for v in p.vertices)]; us=sorted({v for f in faces for v in f}); mp={v:i for i,v in enumerate(us)}; F=[tuple(mp[v] for v in f) for f in faces]; print('mão',len(us),len(F))
res={}
for n,P in POSES.items():
    X,_=pose(P); X=X[us]; m=bpy.data.meshes.new(n); m.from_pydata(X.tolist(),[],F); ob=bpy.data.objects.new(n,m); bpy.context.scene.collection.objects.link(ob); bm=bmesh.new(); bm.from_mesh(m); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5) if n=='aponta' and 0 else 0; bm.free(); s=ob.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=1; s.quality=3; dg=bpy.context.evaluated_depsgraph_get(); e=ob.evaluated_get(dg); q=bpy.data.meshes.new_from_object(e); ob.hide_render=True
    q.calc_loop_triangles(); T=np.array([t.vertices for t in q.loop_triangles]); Y=np.array([v.co for v in q.vertices]); res[n]=(Y,T); r=bpy.data.objects.new(n+'_r',q); bpy.context.scene.collection.objects.link(r); [setattr(p,'use_smooth',True) for p in q.polygons]
    for k in('aponta','aberta','fecha'): 
        if k+'_r' in bpy.data.objects: bpy.data.objects[k+'_r'].hide_render=k!=n
    bpy.data.materials.new('b') if 'b' not in bpy.data.materials else 0
    for j,(az,el) in enumerate([(0,.1),(0,-1.2),(1.2,.3)]): shot(f'/tmp/v{list(POSES).index(n)*3+j}.png',(-.78,.05,1.43),.42,500,360,az,el,8)
np.savez('/tmp/mao.npz',**{n:res[n][0] for n in res},T=res['aponta'][1],**{'H_'+k:v for k,v in H.items() if k.endswith('_r')})
print({n:(r[0].shape,r[1].shape) for n,r in res.items()})
