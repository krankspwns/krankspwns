"""Run blender -b -P tools/avatars3d/blender/forge.py to rebake the shared armour dies."""
import bmesh, json
from pathlib import Path
from math import cos, sin, tau

def die(wing):
    # A domed front rolls continuously into a lip and then a recessed back.
    # Share the normals across the curved profile, including the UV seam.
    bm = bmesh.new()
    n = 20
    rings = []
    for scale, z in [(0.82,-1),(.98,-.66),(1,-.48),(.946,-.33),(.74,-.164),(.4,-.041)]:
        ring = []
        for i in range(n):
            a = i*tau/n
            x, y = cos(a), sin(a)
            if wing:
                u, v = x*(1+.09*y), y*(1-.18*x)+.12*x
            else:
                u, v = x*(1+.21*y), y*(1-.1*x*x)
            ring.append(bm.verts.new((u*scale,v*scale,z)))
        if rings:
            for i in range(n):
                bm.faces.new([rings[-1][i-1],rings[-1][i],ring[i],ring[i-1]])
        rings.append(ring)
    bm.faces.new(rings[0][::-1])
    pole = bm.verts.new((0,0,0))
    for i in range(n):
        bm.faces.new([ring[i-1],ring[i],pole])
    bm.normal_update()
    bm.verts.index_update()
    vertices = [[round(x,5) for x in (*v.co,*v.normal)] for v in bm.verts]
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    indices = [v.index for f in bm.faces for v in f.verts]
    bm.free()
    return [vertices,indices]

parts = {'shield':die(False),'wing':die(True)}
Path(__file__).with_name('dies.json').write_text(json.dumps(parts,separators=(',',':'))+'\n')
