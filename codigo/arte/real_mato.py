# Capim e hera para as ruínas realistas: fotos de lado das touceiras (Poly Haven) e uma trama de folhas de hera (ambientCG).
import sys,numpy as np; sys.path.insert(0,'/home/claude/arte'); from ver import *; from PIL import Image,ImageFilter
R='/home/claude/arte/real/'; H='/home/claude/arte/ph/'
def soluz(L):
    for m in {m for o in L for m in o.data.materials}:
        nt=m.node_tree; b=[q for q in nt.nodes if q.type=='BSDF_PRINCIPLED'][0]; c=b.inputs['Base Color'].links[0].from_socket; al=b.inputs['Alpha'].links; em=nt.nodes.new('ShaderNodeEmission'); nt.links.new(c,em.inputs[0]); tr=nt.nodes.new('ShaderNodeBsdfTransparent'); mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=1
        if al: nt.links.new(al[0].from_socket,mx.inputs[0])
        nt.links.new(tr.outputs[0],mx.inputs[1]); nt.links.new(em.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],[q for q in nt.nodes if q.type=='OUTPUT_MATERIAL'][0].inputs[0])
rng=np.random.RandomState(3); k=0
for n,ped,larg in(('grass_medium_01',('tall','large','mid'),1.1),('grass_medium_01',('large','mid','small'),1.0),('grass_medium_02',('_a','_b','_c','_d'),1.0),('grass_medium_02',('_e','_d','_b'),.9)):
    reset(); s=bpy.context.scene; L=[o for o in load(f'{H}polyhaven-models-nature-2/{n}/1k/{n}_1k.gltf') if o.type=='MESH']; soluz(L); P=[o for o in L if any(q in o.name for q in ped)]; [setattr(o,'hide_render',True) for o in L]; alt=0
    for i in range(26):
        o=P[rng.randint(len(P))].copy(); o.parent=None; o.hide_render=False; s.collection.objects.link(o); o.location=((rng.rand()-.5)*larg*.72*(1 if i<18 else .5),rng.rand()*.5,0); o.rotation_euler=(0,0,rng.rand()*6.28); f=.8+rng.rand()*.6; o.scale=(f,f,f*1.1)
    s.render.film_transparent=True; s.view_settings.view_transform='Standard'; s.cycles.samples=24; s.cycles.use_denoising=False; s.render.resolution_x=512; s.render.resolution_y=256
    c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(c); c.data.type='ORTHO'; c.data.ortho_scale=larg; c.location=(0,-4,larg*.25-.01); c.rotation_euler=(math.pi/2,0,0); s.camera=c; s.render.filepath=f'{R}capim{k}.png'; bpy.ops.render.render(write_still=True); z=np.array(Image.open(f'{R}capim{k}.png').convert('RGBA')); z[z[...,:3].max(2)<34]=0; Image.fromarray(z).save(f'{R}capim{k}.png'); k+=1
# hera
def atlas(n): D=f'{H}ambientcg-atlases/{n}/1K-JPG/{n}_1K-JPG_'; c=Image.open(D+'Color.jpg').convert('RGB'); a=Image.open(D+'Opacity.jpg').convert('L'); c.putalpha(a); return c
def folhas(n):
    import cv2; im=atlas(n); a=(np.array(im)[...,3]>110).astype('u1'); q,l,st,_=cv2.connectedComponentsWithStats(a); return [im.crop((x,y,x+w,y+h)) for x,y,w,h,ar in st[1:] if ar>3000]
F=folhas('LeafSet017'); print('hera',len(F)); T=Image.new('RGBA',(1024,1024))
for i in range(1500):
    f=F[rng.randint(len(F))]; e=rng.randint(34,62); f=f.resize((e,int(e*f.height/f.width))).rotate(rng.rand()*360,expand=True); r=abs(rng.randn())*.21; a=rng.rand()*6.28; r*=1+.35*np.sin(a*3+1)*np.sin(a*5); x,y=512+np.cos(a)*r*1024,512+np.sin(a)*r*1100; v=(.38+.62*i/1500)*(.8+rng.rand()*.4); f=Image.fromarray(np.concatenate([(np.array(f)[...,:3]*v*np.array([.78,.86,.62])).clip(0,255).astype('u1'),np.array(f)[...,3:]],2),'RGBA')
    T.alpha_composite(f,(int(np.clip(x-e/2,0,940)),int(np.clip(y-e/2,0,940))))
T.save(R+'hera.png'); D=folhas('LeafSet030'); print('secas',len(D)); S=Image.new('RGBA',(512,128)); [S.alpha_composite(D[i*2].resize((124,int(124*D[i*2].height/D[i*2].width))).crop((0,0,124,124)),(i*128+2,2)) for i in range(4)]; S.save(R+'secas.png')
o=Image.new('RGB',(1536,768),(90,110,140)); [o.paste(Image.open(f'{R}capim{i}.png'),((i%2)*512,i//2*256),Image.open(f'{R}capim{i}.png')) for i in range(4)]; t=T.resize((512,512)); o.paste(t,(1024,0),t); o.paste(S,(0,520),S); o.save('/tmp/c.jpg')
