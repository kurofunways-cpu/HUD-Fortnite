# O bicho da névoa: cabeça e mandíbula esculpidas por fórmula (campo de distância), sem copiar nenhum bicho conhecido. Saem duas malhas com a sombra dos vãos em cada ponto.
import sys; sys.path.insert(0,'/home/claude/arte'); from ver import *; import numpy as np; from skimage.measure import marching_cubes
rs=np.random.RandomState(5)
def el(P,c,r): q=(P-np.array(c))/np.array(r); k=np.linalg.norm(q,axis=-1); return (k-1)*min(r)*np.minimum(1.6,1+0*k)
def cap(P,a,b,ra,rb): a=np.array(a,float); b=np.array(b,float); d=b-a; t=np.clip(((P-a)@d)/(d@d),0,1); return np.linalg.norm(P-a-t[...,None]*d,axis=-1)-(ra+(rb-ra)*t)
def su(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def ss(a,b,k): return -su(-a,b,k)     # a menos b
def fbm(P,f0,n=4):
    v=0;a=.5;f=f0
    for i in range(n): p=P*f; v=v+a*np.sin(p[...,0]+1.7*np.sin(p[...,1]*1.1+i))*np.sin(p[...,1]*1.3+1.9*np.sin(p[...,2]*.9+i*2))*np.cos(p[...,2]*1.2+1.3*np.sin(p[...,0]*.8)); a*=.5; f*=2.03
    return v
OLHOS=[(.235,.17,.10,.034),(.262,.12,.21,.026),(.225,.215,-.02,.024),(.25,.075,.31,.018)]
def boca(P): return el(P,(0,-.085,.30),(.215,.125,.52))
def cima(P):
    S=P.copy(); S[...,0]=np.abs(S[...,0]); d=el(P,(0,.12,0),(.31,.19,.52)); d=su(d,el(P,(0,.055,.40),(.255,.125,.36)),.09); d=su(d,cap(P,(0,.10,-.35),(0,-.55,-1.55),.255,.36),.14); d=su(d,cap(S,(.15,.27,-.2),(.215,.20,.28),.035,.03),.05)  # testa
    for z,h in((.42,.055),(.30,.085),(.16,.12),(.0,.15),(-.18,.17),(-.38,.17),(-.6,.15),(-.82,.13),(-1.04,.11),(-1.25,.09)):   # crista
        y=np.interp(z,[-1.55,-.35,0,.45],[-.55+.30,.30,.305,.165]); d=su(d,cap(P,(0,y-.02,z),(0,y+h,z-.10),.040,.004),.03)
    d=su(d,cap(S,(.27,.03,-.15),(.44,.16,-.52),.055,.006),.06); d=su(d,cap(S,(.24,-.05,-.28),(.40,-.10,-.62),.05,.006),.06)     # chifres dos lados
    d=ss(d,boca(P),.03); d=d+.016*fbm(P,9)+.006*fbm(P,31,2)
    for x,y,z,r in OLHOS: d=ss(d,np.linalg.norm(S-np.array([x+.015,y,z]),axis=-1)-r*1.25,.015)
    for i,z in enumerate(np.linspace(.70,.02,11)):  # dentes de cima, colados na beira da boca
        w=.205*np.sqrt(max(0,1-((z-.30)/.52)**2))+.012; l=.085+.05*abs(np.sin(i*2.4)); d=np.minimum(d,cap(S,(w,-.02,z),(w-.02,-.02-l,z+.015),.020,.002))
    return d
def baixo(P):
    S=P.copy(); S[...,0]=np.abs(S[...,0]); d=el(P,(0,-.13,.20),(.27,.125,.56)); d=su(d,cap(S,(.20,-.08,-.10),(.235,.02,-.30),.07,.055),.06); d=ss(d,el(P,(0,-.045,.28),(.205,.115,.50)),.03); d=np.maximum(d,P[...,1]+.045+.0*P[...,0]-np.clip(-P[...,2]-.05,0,1)*.6)
    for z in(.55,.38,.2): d=su(d,cap(S,(.10,-.22,z),(.13,-.34,z-.10),.03,.004),.04)
    d=d+.012*fbm(P,10)+.005*fbm(P,33,2)
    for i,z in enumerate(np.linspace(.68,.05,9)):
        w=.205*np.sqrt(max(0,1-((z-.28)/.50)**2))+.006; l=.095+.06*abs(np.sin(i*1.9+1)); d=np.minimum(d,cap(S,(w,-.075,z),(w-.03,-.075+l,z+.02),.022,.002))
    return d
def malha(f,lo,hi,h,tris,nome):
    ax=[np.arange(a,b,h) for a,b in zip(lo,hi)]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1); D=np.concatenate([f(G[i:i+8]) for i in range(0,len(G),8)]); V,F,_,_=marching_cubes(D,0,spacing=(h,h,h)); V=V+np.array(lo)
    m=bpy.data.meshes.new(nome); m.from_pydata(V.tolist(),[],F.tolist()); o=bpy.data.objects.new(nome,m); bpy.context.scene.collection.objects.link(o); q=o.modifiers.new('d','DECIMATE'); q.ratio=tris/len(F); dg=bpy.context.evaluated_depsgraph_get(); e=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); e.calc_loop_triangles(); V=np.array([v.co for v in e.vertices]); T=np.array([t.vertices for t in e.loop_triangles])
    n=np.array([v.normal for v in e.vertices]); eps=.004; N=np.stack([f(V+np.eye(3)[i]*eps)-f(V-np.eye(3)[i]*eps) for i in range(3)],-1); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
    if (N*n).sum()<0: T=T[:,::-1]
    ao=np.zeros(len(V)); 
    for k,s in enumerate((.02,.05,.10,.18)): ao+=np.clip((s-f(V+N*s))/s,0,1)*(.9**k)
    ao=np.clip(1-ao/2.4,.05,1); o=bpy.data.objects.new(nome,e); bpy.context.scene.collection.objects.link(o); [setattr(p,'use_smooth',True) for p in e.polygons]; return V,N,T,ao
reset(); A=malha(cima,(-.52,-1.0,-1.75),(.52,.62,.92),.0125,4200,'cima'); B=malha(baixo,(-.36,-.42,-.45),(.36,.16,.90),.0115,1900,'baixo'); print([x.shape for x in A],[x.shape for x in B]); np.savez('/tmp/fera.npz',**{f'{k}{i}':x for k,M in(('c',A),('b',B)) for i,x in enumerate(M)},olhos=np.array(OLHOS))
import mathutils; o=bpy.data.objects['baixo']; o.matrix_world=mathutils.Matrix.Translation((0,0,-.2))@mathutils.Matrix.Rotation(.5,4,'X')@mathutils.Matrix.Translation((0,0,.2))
rt=mathutils.Matrix.Rotation(math.pi/2,4,'X')
for q in('cima','baixo'): bpy.data.objects[q].matrix_world=rt@bpy.data.objects[q].matrix_world
for j,(az,el_) in enumerate([(math.pi*0+.9+math.pi*0,.1),(0.35,.15),(-1.5,.3),(0,-.1)]): shot(f'/tmp/v{j}.png',(0,.1,-.05),1.9,700,520,az,el_,10)
