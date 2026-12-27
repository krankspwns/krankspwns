# Bake deterministic, short-range ambient occlusion into the GLB colours.
# No texture atlas, runtime screen-space pass or per-frame raycasts.
from mathutils.bvhtree import BVHTree
# Each landmark has a local origin. Isolate moving joints too, so shadows
# from the hammer, rings and gems are not frozen onto the scenery.
def bake_offset(ob):
 return Vector((64*ob.parent.pass_index,0,0))
for i,group in enumerate(root.children):
 group.pass_index=i
verts=[];faces=[]
for o in sc.objects:
 if o.type!='MESH':continue
 base=len(verts)
 offset=bake_offset(o)
 verts.extend(offset+o.matrix_world@v.co for v in o.data.vertices)
 faces.extend([base+i for i in f.vertices] for f in o.data.polygons)
tree=BVHTree.FromPolygons(verts,faces)
rays=[]
for i in range(12):
 z=(i+.5)/12
 r=(1-z*z)**.5
 rays.append(Vector((r*sin(i*2.4),r*cos(i*2.4),z)))
def occlusion(ob):
 world=ob.matrix_world.copy()
 world.translation+=bake_offset(ob)
 normals=world.to_3x3().inverted().transposed()
 values=[]
 for v in ob.data.vertices:
  n=(normals@v.normal).normalized()
  pos=world@v.co+.018*n
  rotation=n.to_track_quat('Z','Y')
  shade=0
  for ray in rays:
   d=tree.ray_cast(pos,rotation@ray,1.72)[3]
   if d is not None:shade+=1-d/1.72
  values.append(max(.27,1-.081*shade))
 return values
