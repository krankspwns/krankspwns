import bpy as b
from math import sin, cos, pi, tau
from mathutils import Vector
from pathlib import Path
import sys

out = Path(sys.argv[-1])
out.mkdir(exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
s = b.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = 14
s.cycles.max_bounces = 3
s.cycles.sample_clamp_indirect = 1.4
s.cycles.use_denoising = False
s.render.resolution_x, s.render.resolution_y = 448, 256
s.render.resolution_percentage = 100
s.render.film_transparent = True
s.view_settings.view_transform = 'AgX'
s.view_settings.look = 'AgX - Medium High Contrast'
s.world = b.data.worlds.new('Vault')
s.world.color = (.18,.23,.32)

def metal(name, rgb, gloss=.7, glow=0):
    m = b.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF').inputs
    p['Base Color'].default_value = (*rgb,1)
    p['Metallic'].default_value = gloss
    p['Roughness'].default_value = .23
    p['Emission Color'].default_value = (*rgb,1)
    p['Emission Strength'].default_value = glow
    return m

gold = metal('Honey gold',(1,.46,.054))
rim = metal('Champagne',(1,.8,.35))
blue = metal('Cobalt enamel',(.016,.073,.33),.43)
steel = metal('Moon silver',(.48,.73,.94))
black = metal('Blued steel',(.011,.018,.052))
silk = metal('Grip',(.14,.012,.028),.25)
hot = metal('Aether',(.01,.71,1),.25,2)
white = metal('Starlight',(.64,.93,1),.24,2)
for p,energy,size,tint in [((-3,-4,4),390,4,(1,.92,.76)),((3,-2,-3),190,3,(.58,.8,1)),((1,2,3),440,3,(1,.72,.37)),((0,-5,0),110,2,(.83,.89,1))]:
    b.ops.object.light_add(type='AREA',location=p)
    l=b.context.object
    l.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
    l.data.energy,l.data.size,l.data.color=energy,size,tint
b.ops.object.camera_add(location=(0,-9,0))
s.camera=b.context.object
s.camera.rotation_euler=(pi/2,0,0)
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=2.8
b.ops.object.empty_add()
rig=b.context.object

def finish(m,e=0):
    o=b.context.object
    o.parent=rig
    o.data.materials.append(m)
    for face in o.data.polygons: face.use_smooth=True
    if e:
        mod=o.modifiers.new('Polish','BEVEL')
        mod.width,mod.segments,mod.harden_normals=e,3,True
        o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return o

def disc(p,r,h,m,axis=0,e=.008):
    b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=h,location=p,rotation=[(0,0,0),(0,pi/2,0),(pi/2,0,0)][axis])
    return finish(m,e)

def dome(p,size,m):
    b.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=20,location=p)
    finish(m).scale=size

def relief(coords,y,depth,m,e=.008):
    mesh=b.data.meshes.new('Inlay')
    n=len(coords)
    mesh.from_pydata([(x,v,z) for v in (y+depth/2,y-depth/2) for x,z in coords],[],
        [list(reversed(range(n))),list(range(n,2*n))]+[[i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n)])
    o=b.data.objects.new('Inlay',mesh)
    s.collection.objects.link(o)
    b.context.view_layer.objects.active=o
    finish(m,e)
