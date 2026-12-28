"""Run blender -b -P tools/avatars3d/blender/forge.py to rebake the shared armour dies."""
import bpy, bmesh, json
from pathlib import Path
def die(points):
    bm=bmesh.new()
    rings=[[bm.verts.new((x,y,z)) for x,y in points] for z in (-1,0)]
    bm.faces.new(rings[0])
    bm.faces.new(rings[1])
    for i in range(len(points)):
        bm.faces.new([rings[0][i-1],rings[0][i],rings[1][i],rings[1][i-1]])
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bmesh.ops.bevel(bm,geom=list(bm.edges),offset=.105,segments=1,affect='EDGES')
    bm.normal_update()
    mesh=bpy.data.meshes.new('Forging')
    bm.to_mesh(mesh)
    mesh.calc_loop_triangles()
    vertices=[]
    indices=[]
    for tri in mesh.loop_triangles:
        for i in tri.vertices:
            v=tuple(round(x,5) for x in (*mesh.vertices[i].co,*mesh.polygons[tri.polygon_index].normal))
            if v not in vertices: vertices.append(v)
            indices.append(vertices.index(v))
    bm.free()
    return [vertices,indices]
parts={
    'shield':die([(-1,.57),(-.66,.94),(0,1),(.66,.94),(1,.57),(.84,-.43),(0,-1),(-.84,-.43)]),
    'wing':die([(-1,.24),(-.55,.76),(.44,.94),(1,.54),(.81,-.68),(-.1,-1),(-.78,-.54)]),
    'chevron':die([(-1,.95),(0,.19),(1,.95),(.82,-.16),(0,-1),(-.82,-.16)]),
}
Path(__file__).with_name('dies.json').write_text(json.dumps(parts,separators=(',',':'))+'\n')
