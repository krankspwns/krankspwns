"""blender -b -t 3 -P tools/crown/hammer.py -- /tmp/forge
Pack with python3 tools/crown/pack.py /tmp/forge from the repository root.
One model unit is 100 CSS units. The head centre stays at the origin.
"""
import bpy as b, sys, os, math
from math import pi,sin,cos
from mathutils import Vector
out=sys.argv[-1]
os.makedirs(out,exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=24
s.cycles.sample_clamp_indirect=1.2
s.cycles.seed=3
s.cycles.max_bounces=3
s.cycles.use_denoising=False
s.render.resolution_x=320
s.render.resolution_y=480
s.render.resolution_percentage=100
s.render.film_transparent=True
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=b.data.worlds.new('Sky')
s.world.color=(.15,.19,.27)
def mat(name,rgb,metal=.8,glow=0):
 m=b.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF').inputs
 p['Base Color'].default_value=(*rgb,1)
 p['Metallic'].default_value=metal
 p['Roughness'].default_value=.235
 p['Emission Color'].default_value=(*rgb,1)
 p['Emission Strength'].default_value=glow
 return m
gold=mat('Royal gold',(1,.49,.088))
light=mat('Champagne',(1,.79,.32))
dark=mat('Gunmetal',(.018,.032,.082))
steel=mat('Steel',(.16,.27,.46))
grip=mat('Cord',(.16,.024,.055),.15)
aqua=mat('Plasma',(.003,.56,1),.27,1.35)
blue=mat('Sapphire',(.002,.07,.42),.36,.18)
b.ops.object.empty_add();rig=b.context.object
def part(m,e):
 o=b.context.object;o.parent=rig;o.data.materials.append(m)
 for poly in o.data.polygons:poly.use_smooth=True
 if e:
  bevel=o.modifiers.new('Roundover','BEVEL');bevel.width=e;bevel.segments=5;bevel.harden_normals=True
  o.modifiers.new('Faces','WEIGHTED_NORMAL')
def cyl(p,r,h,m,axis=0,n=12,e=.012):
 b.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=h,location=p,rotation=[(0,0,0),(0,pi/2,0),(pi/2,0,0)][axis]);part(m,e)
def block(p,d,m,angle=0,e=.012):
 b.ops.mesh.primitive_cube_add(size=1,location=p)
 o=b.context.object;o.dimensions=d;b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.rotation_euler[1]=angle;part(m,e)
cyl((0,0,1.51),.132,2.47,dark)
for i in range(12):cyl((0,0,1.21+.106*i),.155,.095,grip if i%3 else dark)
for z,r,h,m in [(.62,.26,.19,gold),(.78,.21,.16,steel),(.9,.205,.06,aqua),(1.04,.195,.16,gold),(2.49,.19,.12,gold),(2.59,.16,.08,aqua),(2.7,.21,.15,gold),(2.8,.14,.06,dark)]:
 cyl((0,0,z),r,h,m)
# Wind two braids around the grip so the detail holds up from either side.
for sign in [-1,1]:
 curve=b.data.curves.new('Braid','CURVE')
 curve.dimensions='3D'
 curve.bevel_depth=.008
 curve.bevel_resolution=3
 path=curve.splines.new('POLY')
 path.points.add(144)
 for i,p in enumerate(path.points):
  a=sign*i*pi/12
  p.co=(.153*sin(a),-.153*cos(a),1.12+i*.009,1)
 o=b.data.objects.new('Cord',curve)
 s.collection.objects.link(o)
 o.parent=rig
 curve.materials.append(light if sign==1 else gold)
# Rounded forged steel drum with rolled collars and a recessed strike plate.
def ring(p,r,t,m,side=False):
 b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=64,minor_segments=12,location=p,rotation=(0,pi/2,0) if side else (pi/2,0,0))
 part(m,0)
cyl((0,0,0),.544,1.88,dark,1,e=.085)
for sign in [-1,1]:
 for x,r,w,m,e in [(.53,.56,.09,gold,.028),(.62,.59,.124,steel,.04),(.706,.563,.058,aqua,.016),
                    (.842,.636,.23,gold,.07),(.981,.557,.2,steel,.054),(1.07,.479,.062,dark,.027),
                    (1.094,.362,.028,blue,.012),(1.104,.258,.019,steel,.009)]:
  cyl((sign*x,0,0),r,w,m,1,e=e)
 for x,r,t,m in [(.58,.578,.012,light),(.798,.634,.011,light),(.88,.626,.009,dark),
                 (1.083,.442,.025,gold),(1.10,.3,.016,aqua)]:
  ring((sign*x,0,0),r,t,m,True)
 for i in range(8):
  a=(i+.5)*pi/4
  cyl((sign*1.107,.395*sin(a),.395*cos(a)),.019,.016,light,1,e=.006)
# Domed blue enamel with a single continuous, raised crown relief.
cyl((0,-.46,0),.514,.29,gold,2,e=.07)
cyl((0,-.597,0),.452,.109,dark,2,e=.04)
ring((0,-.648,0),.394,.021,aqua)
ring((0,-.654,0),.356,.014,light)
b.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,location=(0,-.619,0))
o=b.context.object;o.scale=(.36,.117,.36);part(blue,0)
points=[(-.178,.085),(-.237,-.142),(-.092,-.044),(0,-.215),(.092,-.044),(.237,-.142),(.178,.085)]
n=len(points)
mesh=b.data.meshes.new('Crown')
mesh.from_pydata([(x,y,z) for y in (-.69,-.763) for x,z in points],[],[list(reversed(range(n))),list(range(n,n*2))]+[[i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n)])
o=b.data.objects.new('Crown',mesh);s.collection.objects.link(o)
b.context.view_layer.objects.active=o
part(gold,.017)
block((0,-.747,.135),(.339,.05,.047),light,e=.018)
for x,z in [(-.235,-.157),(.235,-.157),(0,-.224)]:
 cyl((x,-.737,z),.029,.055,light,2,e=.013)
def sky(p,energy,size,col):
 b.ops.object.light_add(type='AREA',location=p)
 o=b.context.object;o.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
 o.data.energy=energy;o.data.size=size;o.data.color=col
sky((-3,-4,4),345,4,(1,.88,.72))
sky((3,-2,-3),195,3,(.55,.78,1))
sky((1,2,3),420,3,(1,.71,.29))
sky((-1,-5,-.4),110,3,(.92,.94,1))
b.ops.object.camera_add(location=(0,-9,1))
s.camera=b.context.object;s.camera.rotation_euler=(pi/2,0,0)
s.camera.data.type='ORTHO';s.camera.data.ortho_scale=4
for i in range(15):
 rig.rotation_euler.z=math.radians(i*4)
 s.render.filepath=os.path.join(out,str(i)+'.png')
 b.ops.render.render(write_still=True)
