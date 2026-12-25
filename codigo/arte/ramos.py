# Monta ramos com folhas curvas em 3D e fotografa de cima com luz difusa: cor + sombra entre folhas + recorte.
import sys,random,math; sys.path.insert(0,'/home/claude/arte'); from ver import *
import numpy as np
def mat(img):
    m=bpy.data.materials.new(img); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; t=n.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load('/home/claude/arte/tex/'+img); n.links.new(t.outputs[0],b.inputs['Base Color']); n.links.new(t.outputs[1],b.inputs['Alpha']); b.inputs['Roughness'].default_value=.62; b.inputs['Specular IOR Level'].default_value=.25; return m
def leafmesh(w,l,fold,droop,twist=0):
    nx,ny=5,9; v=[];f=[];uv=[]
    for j in range(ny):
        t=j/(ny-1)
        for i in range(nx):
            s=i/(nx-1)-.5; x=s*w; z=abs(s)*w*fold-droop*l*t*t+math.sin(t*9+s*3)*.012*l; y=t*l; a=twist*t; v.append((x*math.cos(a),y,z+x*math.sin(a))); uv.append((i/(nx-1),t))
    for j in range(ny-1):
        for i in range(nx-1): a=j*nx+i; f.append((a,a+1,a+nx+1,a+nx))
    me=bpy.data.meshes.new('f'); me.from_pydata(v,[],f); u=me.uv_layers.new(); 
    for p in me.polygons:
        p.use_smooth=True
        for li in p.loop_indices: u.data[li].uv=uv[me.loops[li].vertex_index]
    return me
def cluster(out,imgs,n,size,ratio,res,seed,mode):
    s=reset(); random.seed(seed); s.render.film_transparent=True; s.cycles.samples=48
    for l in bpy.data.lights: l.energy=1.3; l.angle=.6
    [o for o in bpy.data.objects if o.type=='LIGHT'][0].rotation_euler=(.35,.25,.3)
    bg=s.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=.62
    ms=[mat(i) for i in imgs]
    for k in range(n):
        q=k/n; L=size*random.uniform(.78,1.15); me=leafmesh(L*ratio,L,random.uniform(.15,.5),random.uniform(.05,.35),random.uniform(-.5,.5)); me.materials.append(random.choice(ms)); o=bpy.data.objects.new('l',me); s.collection.objects.link(o)
        if mode=='tufo':
            a=random.random()*6.283; r=random.random()**.62*.70; o.location=(math.cos(a)*r*.80,math.sin(a)*r*.80,(1-r)*.55+random.random()*.12); d=a-math.pi/2+random.uniform(-1.1,1.1); o.rotation_euler=(random.uniform(-.5,.3)-.25*r,random.uniform(-.45,.45),d)
        elif mode=='galho':
            t=q; sd=1 if k%2 else -1; o.location=(math.sin(t*3)*.05,.90-1.30*t,(k%5)*.03+random.random()*.05); o.rotation_euler=(random.uniform(-.2,.25),random.uniform(-.3,.3),math.pi+sd*random.uniform(.35,1.05)*(1-.55*t)); o.scale=(1,)*3 if t<.8 else (.8,)*3
        else: # samambaia: folíolos dos dois lados do eixo, menores na ponta
            t=(k//2)/(n/2); sd=1 if k%2 else -1; e=math.sin(math.pi*min(1,.16+t*.86))**.8; o.location=(0,-.95+1.86*t,.02*(k%2)); o.scale=(e*.9+.1,e*1.0+.03,1); o.rotation_euler=(-.05,sd*.12,-sd*(1.32-.55*t))
    c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(c); c.data.type='ORTHO'; c.data.ortho_scale=2; c.location=(0,0,9); s.camera=c; s.render.resolution_x=s.render.resolution_y=res; s.view_settings.view_transform='Standard'; s.render.image_settings.color_mode='RGBA'; s.render.filepath='/home/claude/arte/tex/'+out; bpy.ops.render.render(write_still=True)
cluster('ramo1.png',['f1.png','f2.png','f1.png'],120,.40,.56,1024,3,'tufo')
cluster('ramo2.png',['f3.png','f4.png','f3.png'],60,.50,.30,1024,5,'galho')
cluster('ramo3.png',['f3.png','f4.png'],95,.44,.32,1024,8,'tufo')
cluster('feto.png',['f4.png','f3.png'],72,.62,.17,1024,9,'feto')
