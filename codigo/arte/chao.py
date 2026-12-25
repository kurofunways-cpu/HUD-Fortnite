# Texturas de chão que se repetem sem emenda: terra batida com pedrinhas e folhas; e relva.
import sys,random,math; sys.path.insert(0,'/home/claude/arte'); from ver import *
import numpy as np
K='/home/claude/arte/ext/tilakverse-assets/quaternius/stylized-nature-megakit/glTF/'; T=4.0
def base(col1,col2,col3,disp):
    s=reset(); s.cycles.samples=90; s.cycles.use_denoising=False; [setattr(l,'energy',1.6) or setattr(l,'angle',.8) for l in bpy.data.lights]; bg=s.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=.75
    n=257; g=np.linspace(-T/2,T/2,n); X,Y=np.meshgrid(g,g); rg=np.random.RandomState(3); Z=np.zeros_like(X); C=np.zeros_like(X)
    for f in range(1,40):
        for _ in range(4):
            a,b=rg.randint(-f,f+1),rg.randint(-f,f+1); 
            if a*a+b*b==0: continue
            k=math.hypot(a,b); p=rg.rand()*6.28; w=np.sin(2*math.pi*(a*X+b*Y)/T+p)/k**1.05; Z+=w; C+=np.sin(2*math.pi*(a*X+b*Y)/T+rg.rand()*6.28)/k**.9
    Z/=Z.std(); C/=C.std(); me=bpy.data.meshes.new('c'); V=np.stack([X.ravel(),Y.ravel(),Z.ravel()*disp],1); i=np.arange((n-1)*n).reshape(n-1,n)[:,:-1].ravel(); me.from_pydata(V.tolist(),[],np.stack([i,i+1,i+n+1,i+n],1).tolist()); [setattr(p,'use_smooth',True) for p in me.polygons]
    a=me.color_attributes.new('C','FLOAT_COLOR','POINT'); t=np.clip(C.ravel()*.28+.5,0,1)[:,None]; t2=np.clip(Z.ravel()*.5-.2,0,1)[:,None]; cc=np.array(col1)*(1-t)+np.array(col2)*t; cc=cc*(1-t2*.6)+np.array(col3)*t2*.6; a.data.foreach_set('color',np.concatenate([cc,np.ones_like(t)],1).ravel()); o=bpy.data.objects.new('c',me); s.collection.objects.link(o)
    m=bpy.data.materials.new('c'); m.use_nodes=True; N=m.node_tree; b=N.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.95; b.inputs['Specular IOR Level'].default_value=.1; at=N.nodes.new('ShaderNodeVertexColor'); at.layer_name='C'; nz=N.nodes.new('ShaderNodeTexImage'); nz.image=grao(); uvl=me.uv_layers.new(); idx=np.empty(len(me.loops),'i4'); me.loops.foreach_get('vertex_index',idx); uvl.data.foreach_set('uv',np.stack([X.ravel()[idx]/T+.5,Y.ravel()[idx]/T+.5],1).astype('f4').ravel()); mx=N.nodes.new('ShaderNodeMixRGB'); mx.blend_type='OVERLAY'; mx.inputs[0].default_value=.55; N.links.new(at.outputs[0],mx.inputs[1]); N.links.new(nz.outputs[0],mx.inputs[2]); N.links.new(mx.outputs[0],b.inputs['Base Color']); bp=N.nodes.new('ShaderNodeBump'); bp.inputs[0].default_value=.5; bp.inputs[1].default_value=.02; N.links.new(nz.outputs[0],bp.inputs['Height']); N.links.new(bp.outputs[0],b.inputs['Normal']); me.materials.append(m)
    return s,lambda x,y: disp*Z[int((y/T+.5)%1*(n-1)),int((x/T+.5)%1*(n-1))]
def grao():
    # ruído periódico: não deixa emenda quando a textura se repete
    n=1024; r=np.random.RandomState(9); f=np.hypot(np.fft.fftfreq(n)[:,None]*n,np.fft.fftfreq(n)[None]*n); f[0,0]=1; a=np.real(np.fft.ifft2(np.fft.fft2(r.randn(n,n))*(f**-.85)*(f>10)*np.exp(-(f/420)**2))); a=np.clip(a/a.std()*.17+.5,0,1); im=bpy.data.images.new('g',n,n,float_buffer=True); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(np.dstack([a,a,a,np.ones_like(a)]).astype('f4').ravel()); return im
def cor(c,r=.9):
    m=bpy.data.materials.new('x'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Specular IOR Level'].default_value=.2; return m
def put(s,me,x,y,z,rot,sc,mt):
    for dx in(-T,0,T):
        for dy in(-T,0,T):
            if abs(x+dx)>T/2+.35 or abs(y+dy)>T/2+.35: continue
            o=bpy.data.objects.new('p',me); o.location=(x+dx,y+dy,z); o.rotation_euler=rot; o.scale=sc; s.collection.objects.link(o)
            if mt: o.material_slots[0].link='OBJECT'; o.material_slots[0].material=mt
def shoot(s,out):
    c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(c); c.data.type='ORTHO'; c.data.ortho_scale=T; c.location=(0,0,9); s.camera=c; s.render.resolution_x=s.render.resolution_y=1024; s.view_settings.view_transform='Standard'; s.render.filepath=out; bpy.ops.render.render(write_still=True)
random.seed(8); U=random.uniform
s,h=base((.27,.185,.105),(.40,.29,.17),(.47,.36,.22),.020)
for g_ in []: pass
P=[]
for i in(1,2,3,4,5): P+=[o.data for o in load(K+'Pebble_Round_%d.gltf'%i) if o.type=='MESH']
for o in list(bpy.data.objects):
    if o.name.startswith(('Pebble','Path','Cube','Sphere')) or o.data in P: bpy.data.objects.remove(o)
dim=[max(max(abs(q) for q in v.co) for v in m.vertices) for m in P]; print('pedras',dim)
PD=dict(zip([m.name for m in P],dim))
ms=[cor(c) for c in[(.36,.32,.26),(.28,.26,.23),(.45,.38,.28),(.33,.25,.17),(.50,.45,.36)]]
for k in range(900):
    x,y=U(-T/2,T/2),U(-T/2,T/2); q=random.random()**6; pm=random.choice(P); e=(.018+.085*q)/PD[pm.name]; put(s,pm,x,y,h(x,y)-.004,(U(-.3,.3),U(-.3,.3),U(0,6.28)),(e*U(.7,1.2),e*U(.7,1.2),e*U(.5,.9)),random.choice(ms))
import runpy; src=open('/home/claude/arte/ramos.py').read(); ns={}; exec(src[:src.index('def cluster')],ns)
lm=[ns['mat']('f4.png'),ns['mat']('f3.png')]; dry=[]
for i in range(3): 
    m=ns['mat']('f%d.png'%(1+i)); n=m.node_tree; b=n.nodes['Principled BSDF']; mx=n.nodes.new('ShaderNodeMixRGB'); mx.blend_type='MIX'; mx.inputs[0].default_value=.72; mx.inputs[2].default_value=[(.36,.19,.06,1),(.28,.15,.06,1),(.42,.28,.08,1)][i]; t=[q for q in n.nodes if q.type=='TEX_IMAGE'][0]; n.links.new(t.outputs[0],mx.inputs[1]); n.links.new(mx.outputs[0],b.inputs['Base Color']); dry.append(m)
for k in range(46):
    x,y=U(-T/2,T/2),U(-T/2,T/2); L=U(.07,.15); me=ns['leafmesh'](L*.5,L,U(-.3,.6),U(-.3,.3),U(-.6,.6)); me.materials.append(random.choice(dry+dry+lm)); put(s,me,x,y,h(x,y)+.012,(U(-.15,.15),U(-.15,.15),U(0,6.28)),(1,1,1),None)
shoot(s,'/home/claude/arte/tex/terra.png')
s,h=base((.10,.12,.035),(.16,.17,.05),(.20,.16,.08),.03)
gm=[cor(c,.8) for c in[(.10,.22,.03),(.15,.29,.04),(.21,.33,.06),(.28,.34,.08),(.08,.18,.03)]]
def tuft(sd):
    r=random.Random(sd); v=[];f=[]
    for i in range(16):
        a=r.random()*6.283; L=r.uniform(.07,.19); w=r.uniform(.005,.010); px,py=r.uniform(-.05,.05),r.uniform(-.05,.05); d=(math.cos(a),math.sin(a)); b=len(v)
        for j in range(5):
            t=j/4; q=w*(1-t**1.6)+.0004; cx=px+d[0]*L*t**1.4*.85; cy=py+d[1]*L*t**1.4*.85; z=L*.75*math.sin(t*1.8); v+=[(cx-d[1]*q,cy+d[0]*q,z),(cx+d[1]*q,cy-d[0]*q,z)]
        for j in range(4): f.append((b+2*j,b+2*j+1,b+2*j+3,b+2*j+2))
    me=bpy.data.meshes.new('t'); me.from_pydata(v,[],f); [setattr(p,'use_smooth',True) for p in me.polygons]; me.materials.append(gm[0]); return me
TF=[tuft(i) for i in range(14)]
for k in range(4200): x,y=U(-T/2,T/2),U(-T/2,T/2); e=U(.6,1.35); put(s,random.choice(TF),x,y,h(x,y)-.01,(0,0,U(0,6.28)),(e,e,e),random.choice(gm))
shoot(s,'/home/claude/arte/tex/relva.png')
