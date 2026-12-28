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
s.cycles.samples=16
s.cycles.max_bounces=3
s.cycles.use_denoising=False
s.render.resolution_x=320
s.render.resolution_y=480
s.render.resolution_percentage=100
s.render.film_transparent=True
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=b.data.worlds.new('Sky')
s.world.color=(.31,.36,.5)
def mat(name,rgb,metal=.65,glow=0):
 m=b.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF').inputs
 p['Base Color'].default_value=(*rgb,1)
 p['Metallic'].default_value=metal
 p['Roughness'].default_value=.27
 p['Emission Color'].default_value=(*rgb,1)
 p['Emission Strength'].default_value=glow
 return m
gold=mat('Royal gold',(1,.48,.046))
light=mat('Champagne',(1,.79,.32))
dark=mat('Gunmetal',(.018,.032,.082))
steel=mat('Steel',(.16,.27,.46))
grip=mat('Cord',(.16,.024,.055),.15)
aqua=mat('Plasma',(.003,.59,1),.22,2.3)
blue=mat('Sapphire',(.002,.07,.42),.36,.18)
b.ops.object.empty_add();rig=b.context.object
def part(m,e):
 o=b.context.object;o.parent=rig;o.data.materials.append(m)
 if e:
  bevel=o.modifiers.new('Roundover','BEVEL');bevel.width=e;bevel.segments=3
  o.modifiers.new('Faces','WEIGHTED_NORMAL')
def cyl(p,r,h,m,axis=0,n=12,e=.012):
 b.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=p,rotation=[(0,0,0),(0,pi/2,0),(pi/2,0,0)][axis]);part(m,e)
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
 curve.bevel_depth=.013
 curve.bevel_resolution=1
 path=curve.splines.new('POLY')
 path.points.add(144)
 for i,p in enumerate(path.points):
  a=sign*i*pi/12
  p.co=(.153*sin(a),-.153*cos(a),1.12+i*.009,1)
 o=b.data.objects.new('Cord',curve)
 s.collection.objects.link(o)
 o.parent=rig
 curve.materials.append(light if sign==1 else gold)
cyl((0,0,0),.56,1.75,dark,1,8,.05)
for sign in [-1,1]:
 for x,r,w,m in [(.58,.61,.15,gold),(.67,.64,.052,light),(.73,.57,.064,aqua),(.83,.65,.14,gold),(.96,.596,.14,steel),(1.055,.545,.09,dark),(1.09,.458,.02,gold),(1.1,.36,.025,blue),(1.115,.255,.02,aqua)]:
  cyl((sign*x,0,0),r,w,m,1,8,.012)
 for i in range(8):
  a=(i+.5)*pi/4
  cyl((sign*1.035,.45*sin(a),.45*cos(a)),.04,.034,light,1,8,.005)
 for z in [-.37,.37]:
  block((sign*.4,-.41,z),(.42,.22,.115),gold,sign*z*.72)
 for i in range(2):block((sign*(.41+i*.088),-.535,0),(.04,.065,.31),aqua,-sign*.23)
for y,r,h,m,n in [(-.5,.55,.23,gold,8),(-.64,.465,.075,dark,8),(-.68,.397,.045,aqua,8),(-.72,.36,.055,blue,8)]:
 cyl((0,y,0),r,h,m,2,n)
# Raised crown on both sides of the glowing seal, upright on the downstroke.
for i in [-1,0,1]:
 block((i*.145,-.782,-.02),(.094,.074,.24 if i else .34),light,-i*.31)
 cyl((i*.19,-.785,-(.157 if i else .21)),.048,.08,gold,2,8)
block((0,-.79,.123),(.345,.075,.08),gold)
def sky(p,energy,size,col):
 b.ops.object.light_add(type='AREA',location=p)
 o=b.context.object;o.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
 o.data.energy=energy;o.data.size=size;o.data.color=col
sky((-3,-4,4),470,3,(1,.88,.72))
sky((3,-2,-3),330,2,(.55,.78,1))
sky((1,2,3),640,2,(1,.71,.29))
b.ops.object.camera_add(location=(0,-9,1))
s.camera=b.context.object;s.camera.rotation_euler=(pi/2,0,0)
s.camera.data.type='ORTHO';s.camera.data.ortho_scale=4
for i in range(15):
 rig.rotation_euler.z=math.radians(i*4)
 s.render.filepath=os.path.join(out,str(i)+'.png')
 b.ops.render.render(write_still=True)
