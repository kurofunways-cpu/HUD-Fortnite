import bpy, sys, math, os
from mathutils import Vector
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=24; s.cycles.use_denoising=True; s.cycles.device='CPU'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.65,.8,1); w.node_tree.nodes['Background'].inputs[1].default_value=.9
    sun=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); sun.data.energy=3.2; sun.data.angle=.05; sun.rotation_euler=(.8,.2,.6); s.collection.objects.link(sun); return s
def load(f):
    a=set(bpy.data.objects)
    if f.endswith(('.usda','.usd')): bpy.ops.wm.usd_import(filepath=f)
    else: bpy.ops.import_scene.gltf(filepath=f)
    return [o for o in bpy.data.objects if o not in a]
def bounds(obs):
    bpy.context.view_layer.update(); p=[o.matrix_world@Vector(c) for o in obs if o.type=='MESH' for c in o.bound_box]
    return [min(v[i] for v in p) for i in range(3)],[max(v[i] for v in p) for i in range(3)]
def shot(path,center,size,w=900,h=700,az=0.0,el=.1,samples=None):
    s=bpy.context.scene; c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(c); c.data.type='ORTHO'; c.data.ortho_scale=size
    d=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); c.location=Vector(center)+d*60; c.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); c.data.clip_end=500
    s.camera=c; s.render.resolution_x=w; s.render.resolution_y=h; s.render.filepath=path; s.view_settings.view_transform='AgX'; bpy.ops.render.render(write_still=True)
