"""Run blender -b -P tools/avatars3d/blender/forge.py to rebake the shared armour dies."""
import bmesh, json
from pathlib import Path
from math import cos, sin, tau

# Closed counterclockwise contours. The wing flares on the outside of the arm.
contours = {
    'disc': [(cos(i*tau/10),sin(i*tau/10)) for i in range(10)],
    'lame': [(1,.57),(.79,.9),(0,.99),(-.79,.9),(-1,.57),(-.94,-.64),
             (-.73,-.88),(0,-1),(.73,-.88),(.94,-.64)],
    'kite': [(1,0),(.6,.46),(0,1),(-.6,.46),(-1,0),(-.6,-.46),(0,-1),(.6,-.46)],
    'talon': [(.96,.65),(.55,.92),(-.42,.84),(-.99,.43),(-.69,-.12),
              (.08,-.97),(.43,-.23)],
    'petal': [(1,0),(.74,.58),(0,1),(-.74,.58),(-1,0),(-.74,-.58),(0,-1),(.74,-.58)],
    'wing': [(1,.28),(.62,.72),(.12,.96),(-.48,.81),(-.95,.38),(-.86,-.26),
             (-.46,-.7),(-.12,-1),(.23,-.79),(.76,-.54)],
    'shield': [(1,.52),(.5,.77),(0,1),(-.5,.77),(-1,.52),(-.85,-.26),
               (-.36,-.77),(0,-1),(.36,-.77),(.85,-.26)],
    'plume': [(1,.92),(.26,.45),(-.55,.28),(-1,-.06),(-.63,-.62),(-.2,-.89),(.57,-.26)],
}

def outline(points):
    for i in range(len(points)):
        for t in (0, 1/3, 2/3):
            yield tuple(b + .5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)))
                        for a,b,c,d in zip(*(points[(i+j)%len(points)] for j in (-1,0,1,2))))

def die(points):
    bm = bmesh.new()
    contour = list(outline(points))
    rings = []
    # Form the rolled lip and inset enamel in one mesh. Split materials only
    # after computing normals so no seam opens under specular lighting.
    for scale,z in [(.79,-1),(.98,-.72),(1,-.55),(.969,-.41),(.893,-.327),
                    (.838,-.345),(.776,-.255),(.58,-.117),(.3,-.031)]:
        ring = [bm.verts.new((u*scale,v*scale,z)) for u,v in contour]
        if rings:
            for i in range(len(ring)):
                f = bm.faces.new([rings[-1][i-1],rings[-1][i],ring[i],ring[i-1]])
                f.material_index = int(len(rings) >= 6)
        rings.append(ring)
    bm.faces.new(rings[0][::-1])
    pole = bm.verts.new((0,0,0))
    for i in range(len(ring)):
        bm.faces.new([ring[i-1],ring[i],pole]).material_index = 1
    bm.normal_update()
    bm.verts.index_update()
    vertices = [[round(x,5) for x in (*v.co,*v.normal)] for v in bm.verts]
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    groups = [[v.index for f in bm.faces if f.material_index == k for v in f.verts] for k in (0,1)]
    bm.free()
    return [vertices,*groups]

parts = {name:die(points) for name,points in contours.items()}
Path(__file__).with_name('dies.json').write_text(json.dumps(parts,separators=(',',':'))+'\n')
