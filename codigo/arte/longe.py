# Fotografa árvores e moitas de lado (para a mata ao fundo) e uma parede de rochas que se repete.
import sys,random,math; sys.path.insert(0,'/home/claude/arte')
src=open('/home/claude/arte/cena.py').read(); exec(src[:src.index('# ---- plantas próprias')])
import cv2
def mats():
    r={}
    for n,f in(('folha','/home/claude/arte/tex/atlas.png'),('casca',K+'Bark_TwistedTree.png'),('rocha',K+'Rocks_Diffuse.png')):
        m=bpy.data.materials.new(n); m.use_nodes=True; N=m.node_tree; b=N.nodes['Principled BSDF']; t=N.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f); h=N.nodes.new('ShaderNodeMixRGB'); h.blend_type='MULTIPLY'; h.inputs[0].default_value=1; h.inputs[2].default_value={'folha':(1.25,1.2,.9,1),'casca':(1.2,1.0,.8,1),'rocha':(1.12,1.0,.86,1)}[n]; N.links.new(t.outputs[0],h.inputs[1]); N.links.new(h.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.9; b.inputs['Specular IOR Level'].default_value=.08
        if n=='folha':
            N.links.new(t.outputs[1],b.inputs['Alpha']); tr=N.nodes.new('ShaderNodeBsdfTranslucent'); N.links.new(h.outputs[0],tr.inputs[0]); tp=N.nodes.new('ShaderNodeBsdfTransparent'); m2=N.nodes.new('ShaderNodeMixShader'); N.links.new(t.outputs[1],m2.inputs[0]); N.links.new(tp.outputs[0],m2.inputs[1]); N.links.new(tr.outputs[0],m2.inputs[2]); m3=N.nodes.new('ShaderNodeMixShader'); m3.inputs[0].default_value=.45; N.links.new(b.outputs[0],m3.inputs[1]); N.links.new(m2.outputs[0],m3.inputs[2]); N.links.new(m3.outputs[0],[q for q in N.nodes if q.type=='OUTPUT_MATERIAL'][0].inputs[0])
        r[n]=m
    return r
def obj(s,part,M,pos,yaw,sc):
    g,V,N,U,F=part; me=bpy.data.meshes.new('m'); W=np.stack([V[:,0],-V[:,2],V[:,1]],1); me.from_pydata(W.tolist(),[],F.tolist()); u=me.uv_layers.new(); ix=np.empty(len(me.loops),'i4'); me.loops.foreach_get('vertex_index',ix); u.data.foreach_set('uv',U[ix].astype('f4').ravel()); g!='folha' and me.normals_split_custom_set([tuple(q) for q in np.stack([N[ix][:,0],-N[ix][:,2],N[ix][:,1]],1).tolist()]); me.materials.append(M[g]); o=bpy.data.objects.new('m',me); o.location=pos; o.rotation_euler=(0,0,yaw); o.scale=(sc,)*3; s.collection.objects.link(o); return o
def cenario(sun,sky,rot):
    s=reset(); s.cycles.samples=56; s.render.film_transparent=True; s.cycles.transparent_max_bounces=24; [setattr(l,'energy',sun) or setattr(l,'angle',.5) for l in bpy.data.lights]; [o for o in bpy.data.objects if o.type=='LIGHT'][0].rotation_euler=rot; b=s.world.node_tree.nodes['Background']; b.inputs[0].default_value=(1,1,1,1); b.inputs[1].default_value=sky; s.view_settings.view_transform='Standard'; s.render.image_settings.color_mode='RGBA'; return s
def cam(s,x,z,w,h,rw,rh,out):
    c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(c); c.data.type='ORTHO'; c.data.ortho_scale=max(w,h); c.location=(x,-60,z); c.rotation_euler=(math.pi/2,0,0); c.data.clip_end=300; s.camera=c; s.render.resolution_x=rw; s.render.resolution_y=rh; s.render.filepath=out; bpy.ops.render.render(write_still=True)
if 'arv' in sys.argv:
    A=np.zeros((1024,2048,4),np.uint8); trees=[('TwistedTree_1','ramo1',.75,1.35),('TallThick_1','ramo3',.8,1.3),('GiantPine_1','ramo2',1,1.12),('TwistedTree_3','ramo1',.75,1.35)]
    P=[kit(n,.3,k,g,l) for n,l,k,g in trees]; B=[kit('Bush_Large',leaf='ramo1',keep=1,grow=1.15),kit('Bush_Large',leaf='ramo3',keep=1,grow=1.15,seed=2)]; info=[]
    for i,p in enumerate(P):
        V=np.concatenate([q[1] for q in p]); s=cenario(2.6,1.15,(.75,.45,.2)); M=mats(); [obj(s,q,M,(0,0,0),i*1.1,1) for q in p]; a_=i*1.1; Xr=V[:,0]*math.cos(a_)+V[:,2]*math.sin(a_); cx=(Xr.min()+Xr.max())/2; h=max(V[:,1].max()*1.02,(Xr.max()-Xr.min())*704/512*1.02); w=h*512/704; cam(s,cx,h/2-.15,w,h,512,704,f'tex/l{i}.png'); A[0:704,i*512:i*512+512]=cv2.imread(f'tex/l{i}.png',-1); info.append((round(float(w),2),round(float(h),2)))
    random.seed(4)
    for i in range(4):
        s=cenario(2.6,1.15,(.75,.45,.2)); M=mats()
        for k in range(9): [obj(s,q,M,(random.uniform(-3.4,3.4),random.uniform(-1,2),-1.1+random.uniform(-.3,.35)),random.random()*6.28,random.uniform(.7,1.15)) for q in random.choice(B)]
        w=9.0;h=w*320/512; cam(s,0,h/2-.7,w,h,512,320,f'tex/m{i}.png'); A[704:1024,i*512:i*512+512]=cv2.imread(f'tex/m{i}.png',-1)
    print('tamanhos',info); src=open('atlas.py').read(); a=src.index('# espalha a cor'); b=src.index("cv2.imwrite('tex/atlas.png'"); exec(src[a:b]); cv2.imwrite('tex/longe.png',A)
if 'rocha' in sys.argv:
    big=[kit(n) for n in('Rock_Big_1','Rock_Big_2')]+[kit('Rock_Medium_%d'%i) for i in(1,2,3,4)]; s=cenario(2.0,.8,(.95,-.45,.2)); M=mats(); random.seed(21); T=11.0; W=1.0
    bg=bpy.data.meshes.new('b'); bg.from_pydata([(-20,2.4,-20),(20,2.4,-20),(20,2.4,20),(-20,2.4,20)],[],[(0,1,2,3)]); mm=bpy.data.materials.new('b'); mm.use_nodes=True; mm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.10,.09,.07,1); bg.materials.append(mm); s.collection.objects.link(bpy.data.objects.new('b',bg))
    base=[[obj(s,q,M,(0,500,0),0,1) for q in p] for p in big]
    for k in range(96):
        i=random.choice([0,1,0,1,2,3,4,5]); x,z=random.uniform(-T/2,T/2),random.uniform(-T/2,T/2); sc=random.uniform(.75,1.35)*(1 if i<2 else 1.1); y=random.uniform(.0,2.6)+.5; r=(random.uniform(-.25,.25),random.uniform(-.25,.25),random.random()*6.28)
        for dx in(-T,0,T):
            for dz in(-T,0,T):
                if abs(x+dx)>T/2+5 or abs(z+dz)>T/2+6: continue
                for o in base[i]: q=bpy.data.objects.new('i',o.data); q.location=(x+dx,y,z+dz-1.6); q.rotation_euler=r; q.scale=(sc,)*3; s.collection.objects.link(q)
    s.render.film_transparent=False; cam(s,0,0,T,T,1024,1024,'tex/parede.png')
