import bpy as b, math, json, sys, os
from math import sin,cos,pi,tau,radians as rad
from mathutils import Vector,Quaternion
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
def color(h):
 return tuple((v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4) for v in [int(h[i:i+2],16)/255 for i in (0,2,4)])+(1,)
def mat(name,h,m=.0,r=.4,em=None,strength=1):
 a=b.data.materials.new(name);a.use_nodes=True
 p=a.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=color(h);p.inputs['Metallic'].default_value=m;p.inputs['Roughness'].default_value=r
 if em:
  p.inputs['Emission Color'].default_value=color(em);p.inputs['Emission Strength'].default_value=strength
 return a
gold=mat('Solar gold','FFAE23',.68,.245)
pale=mat('Polished edges','FFDC72',.77,.21)
amber=mat('Amber shell','E3750A',.6,.29)
brass=mat('Aged bronze','99431F',.68,.34)
dark=mat('Midnight enamel','211C39',.46,.29)
black=mat('Obsidian','100D22',.26,.31)
slate=mat('Violet steel','473858',.65,.32)
purple=mat('Amethyst','6720AB',.4,.23,'7C00FF',.6)
spark=mat('Plasma','CB56FF',.2,.23,'9C00FF',4)
heart=mat('White plasma','FFFFFF',.1,.2,'FEB5FF',7)
ruby=mat('Visor glass','250440',.47,.19,'440077',.45)
def focus(o):
 b.ops.object.select_all(action='DESELECT');o.select_set(True);b.context.view_layer.objects.active=o
def empty(name,pt,parent=None):
 o=b.data.objects.new(name,None);sc.collection.objects.link(o);o.parent=parent;o.location=pt;return o
root=empty('Guardian',(0,0,0));origin=root
def finish(o,name,p,m,rot=(0,0,0),bevel=0,smooth=True):
 o.name=name;o.parent=origin;o.location=p;o.rotation_euler=rot;o.data.materials.append(m)
 if smooth:
  for f in o.data.polygons:f.use_smooth=True
 if bevel:
  v=o.modifiers.new('Edge radii','BEVEL');v.width=bevel;v.segments=3 if bevel>.085 else 2;v.harden_normals=True
  v=o.modifiers.new('Normals','WEIGHTED_NORMAL');v.keep_sharp=True
 return o
def mesh(name,pts,faces,p,m,rot=(0,0,0),bev=0):
 data=b.data.meshes.new(name);data.from_pydata(pts,[],faces);data.update()
 ob=b.data.objects.new(name,data);sc.collection.objects.link(ob);return finish(ob,name,p,m,rot,bev)
def box(p,size,m,bev=.04,rot=(0,0,0),name='Plate'):
 b.ops.mesh.primitive_cube_add(size=1);o=b.context.object
 o.dimensions=size;b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(o,name,p,m,rot,bev)
def ball(p,size,m,n=24,name='Joint'):
 b.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=n//2,radius=1);o=b.context.object;o.scale=size
 return finish(o,name,p,m)
X=(0,pi/2,0);F=(pi/2,0,0);Z=(0,0,0)
def cyl(p,r,h,m,rot=Z,n=24,bv=.025,name='Coupling'):
 b.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h)
 return finish(b.context.object,name,p,m,rot,bv)
def tor(p,r,w,m,rot=Z,n=32):
 b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=w,major_segments=n,minor_segments=8)
 return finish(b.context.object,'Rim',p,m,rot)
def lathe(p,profile,m,n=32,rot=Z,sy=1,name='Shell'):
 pts=[(r*cos(i*tau/n),sy*r*sin(i*tau/n),z) for z,r in profile for i in range(n)]
 faces=[]
 for j in range(len(profile)-1):
  for i in range(n):
   u=j*n+i;v=j*n+(i+1)%n;faces.append((u,v,v+n,u+n))
 faces.extend([tuple(reversed(range(n))),tuple(range(len(pts)-n,len(pts)))])
 o=mesh(name,pts,faces,p,m,rot)
 for f in o.data.polygons[-2:]:f.use_smooth=False
 return o
def plate(points,y,d,m,bevel=.02,curve=0,name='Inlay'):
 n=len(points);q=sum(x*points[(i+1)%n][1]-z*points[(i+1)%n][0] for i,(x,z) in enumerate(points))
 if q<0:points=points[::-1]
 pts=[(x,y+t+curve*x*x,z) for t in (0,d) for x,z in points]
 faces=[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
 return mesh(name,pts,faces,Z,m,Z,bevel)
def cog(p,r,m,N=10):
 pts=[]
 for i in range(N):
  for a,l in ((-.49,.8),(-.29,.8),(-.23,1),(.23,1),(.29,.8)):
   t=(i+a)*tau/N;pts.append((p[0]+r*l*sin(t),p[2]+r*l*cos(t)))
 return plate(pts,p[1],.087,m,.012,name='Vault gear')
def stacks(arr,rot=Z):
 for z,r,h,m in arr:cyl((0,0,z),r,h,m,rot,bv=min(.035,h*.22))
kind=sys.argv[-1]
assert kind in ('golden','obsidian','kingdom','landscape','treasure','arsenal')
for script in (kind,'finish'):
 exec(open(os.path.join(os.path.dirname(__file__),script+'.py')).read())
