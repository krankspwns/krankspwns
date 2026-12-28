# Sculpt and light the Last Train sleeper cabin, then bake it for phones.
# python cabin.py OUT [preview|bake] [samples]     needs the `bpy` and `pillow` wheels
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, Matrix
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.abspath(sys.argv[1]); MODE = sys.argv[2] if len(sys.argv) > 2 else 'preview'; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 48
os.makedirs(OUT, exist_ok=True); random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; COL = S.collection
W, D, H = 2.9, 2.3, 3.05   # half width, half depth, height; the window faces +Y, the corridor door -Y

# ---------- painted patterns ----------
def paper():
    n = 512; im = Image.new('RGB', (n, n), '#124a50'); d = ImageDraw.Draw(im)
    def damask(cx, cy, s, c):
        for k in range(8):
            a = k * math.pi / 4; r = s * (1 if k % 2 == 0 else .62)
            for t in range(16):
                q = t / 15; x = cx + math.cos(a) * r * q; y = cy + math.sin(a) * r * q; w = s * .17 * math.sin(math.pi * min(1, q * 1.04)) + 1
                d.ellipse([x - w, y - w, x + w, y + w], fill=c)
        d.ellipse([cx - s * .16, cy - s * .16, cx + s * .16, cy + s * .16], fill='#c69a55')
    for i in range(-1, 3):
        for j in range(-1, 3):
            for ox, oy in ((0, 0), (128, 128)):
                x, y = i * 256 + ox, j * 256 + oy; damask(x, y, 92, '#1b6166'); damask(x, y, 58, '#27787a')
                for a in range(0, 360, 6):
                    r = 112; px, py = x + math.cos(math.radians(a)) * r, y + math.sin(math.radians(a)) * r; d.ellipse([px - 1.6, py - 1.6, px + 1.6, py + 1.6], fill='#a98446')
    return im
def rug():
    w, h = 1024, 768; im = Image.new('RGB', (w, h), '#4c0f22'); d = ImageDraw.Draw(im)
    for i, c in enumerate(['#d2a45c', '#2a0d1c', '#7d1c34', '#d2a45c', '#143c48', '#d2a45c', '#7d1c34']):
        e = [0, 10, 26, 62, 68, 118, 124][i]; d.rectangle([e, e, w - e, h - e], fill=c)
    for x in range(93, w - 60, 56):
        for y in (93, h - 93): d.polygon([(x, y - 17), (x + 17, y), (x, y + 17), (x - 17, y)], fill='#d9b26c'); d.ellipse([x - 6, y - 6, x + 6, y + 6], fill='#7d1c34')
    for y in range(149, h - 110, 56):
        for x in (93, w - 93): d.polygon([(x, y - 17), (x + 17, y), (x, y + 17), (x - 17, y)], fill='#d9b26c'); d.ellipse([x - 6, y - 6, x + 6, y + 6], fill='#7d1c34')
    for x in range(180, w - 150, 74):
        for k, y in enumerate(range(180, h - 150, 64)):
            q = x + (37 if k % 2 else 0)
            if q < w - 165: d.ellipse([q - 13, y - 13, q + 13, y + 13], outline='#a5374d', width=3); d.ellipse([q - 5, y - 5, q + 5, y + 5], fill='#d2a45c')
    cx, cy = w / 2, h / 2
    for s, c in ((190, '#d2a45c'), (182, '#143c48'), (140, '#d2a45c'), (134, '#8d2239'), (74, '#d2a45c'), (66, '#143c48'), (24, '#d2a45c')):
        d.polygon([(cx + math.cos(a * math.pi / 8) * s * (1 if a % 2 == 0 else .80) * 1.15, cy + math.sin(a * math.pi / 8) * s * (1 if a % 2 == 0 else .80)) for a in range(16)], fill=c)
    return im
def image(name, im):
    p = os.path.join(OUT, name + '.png'); im.save(p); return bpy.data.images.load(p)

# ---------- materials ----------
KIND = {}
def srgb(h): 
    v = [((h >> k) & 255) / 255 for k in (16, 8, 0)]; return [*[c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in v], 1]
def mat(name, color, kind='matte', rough=.7, tex=None, glow=0, metal=0, scale=1):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']; KIND[name] = kind
    p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; c = srgb(color); p.inputs['Base Color'].default_value = c
    co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); l.new(co.outputs['Object'], mp.inputs[0])
    if tex == 'wood':
        mp.inputs['Scale'].default_value = (9 * scale, 9 * scale, 1.1 * scale)
        a = n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = 3.2; a.inputs['Detail'].default_value = 9; a.inputs['Distortion'].default_value = 1.6; l.new(mp.outputs[0], a.inputs['Vector'])
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .30; r.color_ramp.elements[0].color = [v * .30 for v in c[:3]] + [1]; r.color_ramp.elements[1].position = .72; r.color_ramp.elements[1].color = [min(1, v * 1.75) for v in c[:3]] + [1]
        e = r.color_ramp.elements.new(.5); e.color = c; l.new(a.outputs[0], r.inputs[0]); l.new(r.outputs[0], p.inputs['Base Color'])
        b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .18; l.new(a.outputs[0], b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal'])
    elif tex == 'velvet':
        a = n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = 5; a.inputs['Detail'].default_value = 5; l.new(co.outputs['Object'], a.inputs['Vector'])
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[0].color = [v * .62 for v in c[:3]] + [1]; r.color_ramp.elements[1].position = .7; r.color_ramp.elements[1].color = [min(1, v * 1.4) for v in c[:3]] + [1]
        f = n.new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .35; x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; l.new(a.outputs[0], r.inputs[0]); l.new(r.outputs[0], p.inputs['Base Color'])
        g = n.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 160; b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .16; l.new(co.outputs['Object'], g.inputs['Vector']); l.new(g.outputs[0], b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal'])
        p.inputs['Sheen Weight'].default_value = .6
    elif tex:
        t = n.new('ShaderNodeTexImage'); t.image = tex; u = n.new('ShaderNodeUVMap'); u.uv_map = 'pattern'; l.new(u.outputs[0], t.inputs[0]); l.new(t.outputs[0], p.inputs['Base Color'])
    if glow: p.inputs['Emission Color'].default_value = c; p.inputs['Emission Strength'].default_value = glow
    t = n.new('ShaderNodeTexImage'); t.name = 'BAKE'; return m
wood = mat('walnut', 0x7a4322, 'gloss', .35, 'wood'); dark = mat('mahogany', 0x522317, 'gloss', .32, 'wood'); floor_ = mat('boards', 0x5f3820, 'gloss', .4, 'wood', scale=.8)
wall_ = mat('paper', 0x1b5d62, 'matte', .85, image('paper', paper())); carpet = mat('rug', 0x7d1c34, 'matte', .95, image('rug', rug()))
teal = mat('teal', 0x15616b, 'matte', .8, 'velvet'); wine = mat('wine', 0x8c1f3a, 'matte', .8, 'velvet'); plum = mat('plum', 0x4b2350, 'matte', .85, 'velvet'); cream = mat('cream', 0xeadbc0, 'matte', .8, 'velvet')
ivory = mat('ivory', 0xe9d9ba, 'matte', .6); ceil = mat('ceiling', 0xcdb994, 'matte', .8); brass = mat('brass', 0xd9a550, 'brass', .28, metal=1); black = mat('black', 0x17131c, 'gloss', .35)
leather = mat('leather', 0x7b4526, 'gloss', .5, 'velvet'); green = mat('green', 0x1d6f4c, 'gloss', .3); china = mat('china', 0xf2ece0, 'gloss', .2); blue = mat('blue', 0x2b4f8c, 'gloss', .4); red = mat('red', 0xa62a34, 'gloss', .4)
shade = mat('shade', 0xffcf86, 'glow', .8, glow=5); lit = mat('lit', 0xffb860, 'glow', .8, glow=2.2)

# ---------- shapes ----------
GROUP = {}      # object -> atlas
MOVE = {}       # moving part -> (origin, open offset, open rotation)
cur = ['furn']
def add(me, m, name='part', shade_smooth=False):
    o = bpy.data.objects.new(name, me); COL.objects.link(o)
    for x in (m if isinstance(m, (list, tuple)) else [m]): me.materials.append(x)
    if shade_smooth:
        for f in me.polygons: f.use_smooth = True
    GROUP[o] = cur[0]; return o
def new(bm, m, smooth=False, **k):
    me = bpy.data.meshes.new('m')
    if all(e.is_manifold for e in bm.edges):     # closed shapes must face outward, or they bake black
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.normal_update(); bm.to_mesh(me); bm.free(); return add(me, m, shade_smooth=smooth, **k)
def box(m, x, y, z, w, d, h, b=.012, rot=None, seg=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    if b: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(b, w * .45, d * .45, h * .45), segments=seg, affect='EDGES', profile=.5)
    if rot: bmesh.ops.rotate(bm, matrix=Matrix.Rotation(rot[1], 3, rot[0]), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(x, y, z), verts=bm.verts); return new(bm, m)
def lathe(m, x, y, z, prof, seg=28, axis=None, smooth=True):
    bm = bmesh.new(); rings = [[bm.verts.new((r * math.cos(a * math.tau / seg), r * math.sin(a * math.tau / seg), h)) for a in range(seg)] for r, h in prof]
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    for r, flip in ((rings[0], 1), (rings[-1], 0)): bm.faces.new(r[::-1] if flip else r)
    if axis: bmesh.ops.rotate(bm, matrix=Matrix.Rotation(axis[1], 3, axis[0]), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(x, y, z), verts=bm.verts); o = new(bm, m, smooth)
    if smooth:
        o.data.set_sharp_from_angle(angle=.7)
    return o
def cyl(m, x, y, z, r, h, axis=None, seg=20): return lathe(m, x, y, z, [(r * .9, -h / 2), (r, -h / 2 + min(.012, h * .2)), (r, h / 2 - min(.012, h * .2)), (r * .9, h / 2)], seg, axis)
def rod(m, a, b, r=.018, seg=10):
    a, b = Vector(a), Vector(b); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=(b - a).length)
    bmesh.ops.rotate(bm, matrix=(b - a).to_track_quat('Z', 'Y').to_matrix(), verts=bm.verts); bmesh.ops.translate(bm, vec=(a + b) / 2, verts=bm.verts); return new(bm, m, True)
def cushion(m, x, y, z, w, d, h, puff=.35, rot=None, tuft=0):
    n = 14; bm = bmesh.new(); top, bot = [], []
    for sgn, arr in ((1, top), (-1, bot)):
        for i in range(n + 1):
            row = []
            for j in range(n + 1):
                u, v = i / n * 2 - 1, j / n * 2 - 1; e = max(0, 1 - abs(u) ** 5) ** .4 * max(0, 1 - abs(v) ** 5) ** .4
                q = h / 2 * (1 - puff + puff * (1 - (u * u + v * v) / 2)) * e
                if tuft and sgn > 0: q -= tuft * sum(math.exp(-((u - a) ** 2 * (w / d) ** 2 + (v - b) ** 2) / .03) for a in (-.5, 0, .5) for b in (-.4, .4))
                row.append(bm.verts.new((u * w / 2 * (1 - .03 * (1 - e)), v * d / 2 * (1 - .03 * (1 - e)), sgn * q)))
            arr.append(row)
    for arr, f in ((top, 0), (bot, 1)):
        for i in range(n):
            for j in range(n):
                q = (arr[i][j], arr[i + 1][j], arr[i + 1][j + 1], arr[i][j + 1]); bm.faces.new(q[::-1] if f else q)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if rot:
        for ax, a in rot: bmesh.ops.rotate(bm, matrix=Matrix.Rotation(a, 3, ax), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(x, y, z), verts=bm.verts); return new(bm, m, True)
def drape(m, x0, x1, y, z0, z1, folds=7, amp=.045, gather=0):
    nx, nz = folds * 8, 14; bm = bmesh.new(); g = []
    for i in range(nx + 1):
        row = []
        for k in range(nz + 1):
            t = k / nz; pinch = 1 - gather * math.exp(-((t - .38) / .12) ** 2); u = i / nx; x = x0 + (x1 - x0) * u * pinch if x1 > x0 or 1 else 0
            row.append(bm.verts.new((x, y + amp * math.sin(u * folds * math.tau) * (1.15 - .4 * t), z0 + (z1 - z0) * t)))
        g.append(row)
    for i in range(nx):
        for k in range(nz): bm.faces.new((g[i][k], g[i + 1][k], g[i + 1][k + 1], g[i][k + 1]))
    o = new(bm, m, True); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; return o
def plane(m, pts, uv=None):
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new(p) for p in pts]); l = bm.loops.layers.uv.new('pattern')
    for q, t in zip(f.loops, uv or [(0, 0), (1, 0), (1, 1), (0, 1)]): q[l].uv = t
    return new(bm, m)
def movable(name, objs, pivot, slide=(0, 0, 0), turn=None):
    for o in objs: GROUP[o] = 'move'
    MOVE[name] = dict(objs=objs, pivot=Vector(pivot), slide=Vector(slide), turn=turn)
def frame(m, axis, at, a0, a1, z0, z1, t=.05, d=.03, inward=1):
    # A raised rectangular moulding on a wall. axis 'x': wall spans x at y=at; axis 'y': wall spans y at x=at.
    for (u, z, w, h) in ((a0, (z0 + z1) / 2, t, z1 - z0), (a1, (z0 + z1) / 2, t, z1 - z0), ((a0 + a1) / 2, z0, a1 - a0 + t, t), ((a0 + a1) / 2, z1, a1 - a0 + t, t)):
        if axis == 'x': box(m, u, at + inward * d / 2, z, w, d, h, .009)
        else: box(m, at + inward * d / 2, u, z, d, w, h, .009)

# ---------- the room ----------
cur[0] = 'room'
box(floor_, 0, 0, -.05, 2 * W, 2 * D, .1, 0)
for k in range(1, 15): box(black, -W + k * 2 * W / 15, 0, .0005, .006, 2 * D, .002, 0)
rx, ry = 1.72, 1.22
box(wine, 0, -.12, .006, 2 * rx + .02, 2 * ry + .02, .012, .004)
plane(carpet, [(-rx, -.12 - ry, .0135), (rx, -.12 - ry, .0135), (rx, -.12 + ry, .0135), (-rx, -.12 + ry, .0135)])
def wallpanel(axis, at, a0, a1, inward, z0=1.06, z1=H - .28, hole=None):
    k = 1.15
    def quad(u0, u1, v0, v1):
        P = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        if (axis == 'x') == (inward < 0): pass
        else: P = P[::-1]
        plane(wall_, [(u, at, v) if axis == 'x' else (at, u, v) for u, v in P], [(u * k, v * k) for u, v in P])
    if hole:
        h0, h1, v0, v1 = hole; quad(a0, h0, z0, z1); quad(h1, a1, z0, z1); quad(h0, h1, v1, z1)
        if v0 > z0: quad(h0, h1, z0, v0)
    else: quad(a0, a1, z0, z1)
WIN = (-1.2, 1.2, 1.10, 2.42)
wallpanel('x', D, -W, W, -1, hole=WIN); wallpanel('x', -D, -W, W, 1, hole=(-.56, .56, 0, 2.3)); wallpanel('y', -W, -D, D, 1); wallpanel('y', W, -D, D, -1)
def dado(axis, at, a0, a1, inward):
    L = a1 - a0; n = max(1, round(L / .62)); s = L / n; mid = (a0 + a1) / 2
    def b(m, u, z, w, d, h, off, bev=.01): 
        q = at + inward * off
        box(m, *((u, q, z) if axis == 'x' else (q, u, z)), *((w, d, h) if axis == 'x' else (d, w, h)), bev)
    b(dark, mid, .52, L, .04, 1.04, .02, 0); b(wood, mid, .09, L, .07, .18, .035); b(wood, mid, 1.03, L, .1, .07, .05); b(brass, mid, 1.075, L, .03, .018, .03, .005); b(wood, mid, .245, L, .055, .02, .028)
    for i in range(n):
        u = a0 + s * (i + .5); b(wood, u, .62, s - .13, .03, .62, .05, .022); b(dark, u, .62, s - .25, .022, .5, .066, .01); b(wood, u, .62, s - .31, .024, .44, .072, .02)
    for i in range(n + 1): b(wood, min(a1 - .03, max(a0 + .03, a0 + s * i)), .6, .055, .05, .82, .045, .012)
dado('x', D, -W, W, -1); dado('y', -W, -D, D, 1); dado('y', W, -D, D, -1); dado('x', -D, -W, -.66, 1); dado('x', -D, .66, W, 1)
for y, s in ((D, -1), (-D, 1)):
    box(wood, 0, y + s * .06, H - .24, 2 * W, .12, .12, .03); box(brass, 0, y + s * .125, H - .30, 2 * W, .02, .02, .006)
for x, s in ((-W, 1), (W, -1)):
    box(wood, x + s * .06, 0, H - .24, .12, 2 * D, .12, .03); box(brass, x + s * .125, 0, H - .30, .02, 2 * D, .02, .006)
# Barrel ceiling with ribs.
def vault(m, r0, y0, y1, lift):
    n = 20; bm = bmesh.new(); g = [[bm.verts.new((-W * r0 + 2 * W * r0 * i / n, y, H - .2 + .42 * (1 - (2 * i / n - 1) ** 2) ** .8 - lift)) for y in (y0, y1)] for i in range(n + 1)]
    for a, b in zip(g, g[1:]): bm.faces.new((a[0], a[1], b[1], b[0]))
    return new(bm, m, True)
vault(ceil, 1, -D, D, 0)
for y in (-1.55, 0, 1.55):
    o = vault(wood, .985, y - .05, y + .05, .035); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .05
for s in (-1, 1):
    n = 20; bm = bmesh.new(); c = bm.verts.new((0, s * D, H - .3)); e = [bm.verts.new((-W + 2 * W * i / n, s * D, H - .2 + .42 * (1 - (2 * i / n - 1) ** 2) ** .8)) for i in range(n + 1)]
    for a, b in zip(e, e[1:]): bm.faces.new((c, a, b) if s < 0 else (c, b, a))
    new(bm, ceil)
# Window: deep frame, mullions, brass latch.
x0, x1, z0, z1 = WIN
for (x, z, w, h) in ((x0, (z0 + z1) / 2, .12, z1 - z0 + .24), (x1, (z0 + z1) / 2, .12, z1 - z0 + .24), (0, z0 - .02, 2.5, .13), (0, z1 + .04, 2.5, .13)): box(wood, x, D - .02, z, w, .2, h, .025)
for (x, z, w, h) in ((-.4, 1.76, .045, 1.32), (.4, 1.76, .045, 1.32), (0, 2.08, 2.4, .04)): box(wood, x, D + .03, z, w, .07, h, .01)
frame(brass, 'x', D - .115, x0 + .035, x1 - .035, z0 + .05, z1 - .03, .014, .014, -1)
# Corridor door with a lit frosted pane and a bright gap below.
for s in (-1, 1): box(wood, s * .61, -D + .05, 1.18, .13, .16, 2.36, .025)
box(wood, 0, -D + .05, 2.36, 1.35, .16, .14, .025); box(dark, 0, -D + .01, 1.16, 1.12, .05, 2.24, .01)
frame(wood, 'x', -D + .035, -.42, .42, .22, .98, .06, .035); frame(wood, 'x', -D + .035, -.42, .42, 1.16, 2.1, .06, .035); frame(brass, 'x', -D + .035, -.35, .35, 1.23, 2.03, .016, .02)
box(lit, 0, -D + .04, 1.63, .66, .012, .76, 0); box(wood, 0, -D + .055, 1.63, .66, .02, .025, .005); box(wood, 0, -D + .055, 1.63, .025, .02, .76, .005)
box(wood, 0, -D + .05, .6, .62, .03, .56, .025); box(lit, 0, -D + .045, .012, 1.0, .02, .022, 0)
box(brass, .47, -D + .05, 1.08, .06, .02, .24, .01); rod(brass, (.47, -D + .10, 1.10), (.34, -D + .10, 1.10), .015); rod(brass, (.47, -D + .04, 1.10), (.47, -D + .10, 1.10), .014)

# ---------- window seat ----------
cur[0] = 'furn'
box(wood, 0, 1.92, .16, 3.1, .74, .32, .02); box(brass, 0, 1.545, .3, 3.1, .012, .022, .004)
for i in range(5): box(dark, -1.24 + i * .62, 1.545, .15, .5, .02, .2, .01)
box(teal, 0, 2.17, .72, 3.06, .16, .66, .06, seg=4)
for i in range(6): cushion(teal, -1.275 + i * .51, 2.08, .74, .50, .62, .12, .6, [('X', math.pi / 2)], .0)
for i in range(9): lathe(brass, -1.02 + (i % 5) * .51, 2.01, .62 if i < 5 else .86, [(.004, -.008), (.016, -.004), (.012, .006), (.002, .01)], 10, ('X', math.pi / 2))
seat = [cushion(teal, x, 1.86, .40, 1.0, .62, .19, .22, None, .016) for x in (-1.02, 0, 1.02)]
movable('Seat', [seat[1]], (0, 2.0, .34), turn=('X', math.radians(-52)))
cushion(wine, -1.22, 1.93, .66, .46, .46, .17, .75, [('X', math.radians(68)), ('Z', math.radians(24))]); cushion(cream, 1.18, 1.95, .65, .42, .42, .16, .75, [('X', math.radians(66)), ('Z', math.radians(-30))])
for s in (-1, 1): box(wood, s * 1.60, 1.9, .42, .1, .8, .84, .03); box(wood, s * 1.60, 1.88, .87, .15, .84, .06, .025)
rod(brass, (-1.72, D - .2, 2.62), (1.72, D - .2, 2.62), .022)
for s in (-1, 1): lathe(brass, s * 1.75, D - .2, 2.62, [(.01, -.05), (.04, -.02), (.04, .02), (.01, .05)], 14, ('Y', math.pi / 2))
box(wine, 0, D - .2, 2.66, 3.3, .16, .26, .05, seg=4)
for i in range(33): box(brass, -1.6 + i * .1, D - .285, 2.525, .025, .012, .05, .004)
drape(wine, 1.62, 1.02, D - .2, .95, 2.6, 6, .05, .35)
movable('Curtain', [drape(wine, -1.62, -.98, D - .2, .95, 2.6, 6, .05, 0)], (-1.62, D - .2, 0), slide=(-.18, 0, 0), turn='squash')
# Side tables: a lamp on the left, a gramophone on the right.
for s in (-1, 1):
    x = s * 2.28; box(dark, x, 1.92, .36, .86, .66, .72, .02); box(wood, x, 1.92, .74, .94, .74, .05, .02); box(brass, x, 1.545, .70, .94, .01, .018, .004)
    for z in (.22, .5): box(wood, x, 1.58, z, .74, .02, .25, .02); lathe(brass, x, 1.555, z, [(.006, -.02), (.02, -.012), (.014, .004), (.01, .012)], 12, ('X', math.pi / 2))
L = [lathe(brass, -2.28, 1.9, .77, [(.13, 0), (.13, .02), (.05, .05), (.03, .1), (.05, .16), (.025, .22), (.018, .36)], 24), lathe(shade, -2.28, 1.9, 1.05, [(.20, 0), (.205, .005), (.12, .25), (.115, .25)], 28), lathe(brass, -2.28, 1.9, 1.045, [(.206, 0), (.21, .008), (.206, .016)], 28)]
movable('Lamp', L, (-2.28, 1.9, .77), turn=('Y', math.radians(-24)))
box(dark, 2.28, 1.94, .85, .5, .46, .17, .02); cyl(black, 2.26, 1.92, .95, .19, .02); cyl(red, 2.26, 1.92, .963, .06, .012)
lathe(brass, 2.42, 2.06, 1.22, [(.016, -.26), (.02, -.12), (.05, .0), (.12, .10), (.25, .17), (.27, .175), (.25, .165), (.10, .08), (.03, -.02)], 28, ('X', math.radians(38)))

# ---------- writing desk, left wall ----------
X = -W
box(wood, X + .37, -.35, .80, .74, 1.75, .06, .02); box(leather, X + .38, -.35, .833, .5, 1.2, .008, .003)
for y in (-1.06, .36):
    box(dark, X + .35, y, .39, .62, .36, .78, .02)
    for z in (.18, .42, .65): box(wood, X + .67, y, z, .02, .3, .2, .015); lathe(brass, X + .69, y, z, [(.006, -.02), (.02, -.01), (.012, .008), (.006, .014)], 12, ('Y', math.pi / 2))
box(dark, X + .12, -.35, .5, .04, 1.1, .5, .01)
dr = [box(wood, X + .69, -.35, .70, .025, .92, .13, .012), box(dark, X + .42, -.35, .645, .5, .86, .015, 0), box(dark, X + .42, -.78, .69, .5, .015, .09, 0), box(dark, X + .42, .08, .69, .5, .015, .09, 0), rod(brass, (X + .73, -.5, .70), (X + .73, -.2, .70), .011)]
for k in range(4): dr.append(box(ivory, X + .45 + .02 * k, -.42 + .06 * k, .657 + .008 * k, .2, .3, .006, 0, ('Z', .3 * k - .4)))
dr.append(box(red, X + .5, -.24, .688, .05, .05, .01, .004)); movable('Letters', dr, (X + .4, -.35, .7), slide=(.40, 0, 0))
box(ivory, X + .4, -.42, .842, .24, .32, .006, 0, ('Z', .2)); box(ivory, X + .38, -.33, .849, .22, .3, .006, 0, ('Z', -.12)); rod(brass, (X + .33, -.55, .86), (X + .5, -.4, .86), .006)
lathe(black, X + .25, -.08, .835, [(.05, 0), (.055, .05), (.03, .07), (.03, .085)], 16)
# Banker's lamp.
lathe(brass, X + .22, .28, .83, [(.09, 0), (.09, .015), (.03, .04), (.014, .08), (.014, .33)], 20); rod(brass, (X + .22, .28, 1.15), (X + .30, .28, 1.17), .012)
bm = bmesh.new(); n = 14
g = [[bm.verts.new((X + .30 + .10 * math.cos(math.pi * i / n), .28 + y, 1.13 + .10 * math.sin(math.pi * i / n))) for y in (-.17, .17)] for i in range(n + 1)]
for a, b in zip(g, g[1:]): bm.faces.new((a[0], a[1], b[1], b[0]))
o = new(bm, green, True); o.modifiers.new('s', 'SOLIDIFY').thickness = .01; box(shade, X + .30, .28, 1.135, .13, .3, .02, .008)
# Shelf of books above the desk, one volume tilts out.
box(wood, X + .15, -.72, 1.45, .3, .98, .04, .015); 
for y in (-1.17, -.27): box(brass, X + .12, y, 1.38, .2, .02, .11, .008)
y = -1.17; bk = [teal, wine, ivory, plum, leather, blue, green, red]; i = 0
while y < -.42:
    t = .045 + .035 * random.random(); h = .24 + .12 * random.random(); d = .17 + .05 * random.random(); m = bk[i % 8]; q = [box(m, X + .03 + d / 2, y + t / 2, 1.47 + h / 2, d, t, h, .008), box(brass, X + .032 + d, y + t / 2, 1.47 + h * .78, .004, t * .86, .012, 0), box(brass, X + .032 + d, y + t / 2, 1.47 + h * .2, .004, t * .86, .012, 0)]
    if i in (5, 6): MOVE.setdefault('_b', []).extend(q)
    y += t + .004; i += 1
movable('Books', MOVE.pop('_b'), (X + .22, -.8, 1.47), slide=(.05, 0, 0), turn=('Y', math.radians(38)))
# Wall clock that swings open on its hinge.
ck = [lathe(brass, X + .03, .62, 1.72, [(.22, 0), (.235, .02), (.235, .05), (.2, .07), (.195, .05)], 36, ('Y', math.pi / 2)), lathe(ivory, X + .065, .62, 1.72, [(.20, 0), (.20, .006)], 36, ('Y', math.pi / 2))]
for k in range(12): a = k * math.pi / 6; ck.append(box(black, X + .076, .62 + math.sin(a) * .165, 1.72 + math.cos(a) * .165, .004, .012 if k % 3 else .02, .03, 0, None))
ck += [rod(black, (X + .08, .62, 1.72), (X + .08, .70, 1.80), .008, 6), rod(black, (X + .083, .62, 1.72), (X + .083, .55, 1.85), .006, 6), cyl(brass, X + .083, .62, 1.72, .015, .012, ('Y', math.pi / 2))]
movable('Clock', ck, (X + .03, .86, 1.72), turn=('Z', math.radians(72)))
# Stool.
lathe(wine, X + 1.12, -.42, .44, [(.16, -.04), (.21, -.02), (.215, .02), (.17, .055), (.05, .07)], 26); cyl(wood, X + 1.12, -.42, .385, .2, .04)
for a in range(4): q = a * math.pi / 2 + .78; rod(wood, (X + 1.12 + .13 * math.cos(q), -.42 + .13 * math.sin(q), .38), (X + 1.12 + .19 * math.cos(q), -.42 + .19 * math.sin(q), 0), .02)

# ---------- sleeper berth, right wall ----------
X = W
box(wood, X - .5, -.15, .22, 1.0, 2.36, .44, .025); box(brass, X - 1.005, -.15, .40, .012, 2.36, .02, .004)
for y in (-.92, -.15, .62): box(dark, X - 1.005, y, .2, .02, .66, .26, .015)
for y in (-1.36, 1.06): box(wood, X - .5, y, .62, 1.02, .08, 1.24, .03); box(dark, X - .5, y + (.05 if y < 0 else -.05), .82, .72, .02, .56, .015); box(brass, X - .5, y, 1.25, 1.02, .09, .02, .006)
box(cream, X - .5, -.15, .52, .93, 2.28, .2, .07, seg=4); cushion(ivory, X - .5, .76, .70, .72, .46, .19, .7, [('X', .14)]); cushion(wine, X - .56, .55, .74, .46, .34, .15, .75, [('X', .7)])
bl = bmesh.new(); n = 18; g = []
for i in range(n + 1):
    u = i / n; row = []
    for k in range(17):
        v = k / 16; q = v * 1.36; y0 = -1.24 + 1.42 * u
        px, pz = (X - .06 - q * .74 / .80, .655) if q < .92 else (X - 1.04, .655 - (q - .92))
        if .84 < q < 1.0: px += .02
        row.append(bl.verts.new((max(px, X - 1.045), y0, pz + .016 * math.sin(u * 23 + v * 5) + .012 * math.sin(v * 19 + u * 7))))
    g.append(row)
for i in range(n):
    for k in range(16): bl.faces.new((g[i][k], g[i][k + 1], g[i + 1][k + 1], g[i + 1][k]))
o = new(bl, plum, True); o.modifiers.new('s', 'SOLIDIFY').thickness = .03; fold = cushion(cream, X - .51, .17, .68, .93, .2, .07, .5)
movable('Blanket', [o, fold], (X - .5, -1.24, .62), turn=('X', math.radians(34)))
# Luggage rack and a small shelf.
for k in range(5): rod(brass, (X - .08 - k * .13, -1.3, 2.05), (X - .08 - k * .13, 1.0, 2.05), .014)
for y in (-1.3, -.15, 1.0): rod(brass, (X, y, 2.05), (X - .64, y, 2.05), .017); rod(brass, (X, y, 1.80), (X - .5, y, 2.05), .012)
def case(m, x, y, z, w, d, h):
    o = [box(m, x, y, z + h / 2, w, d, h, .035, seg=3)]
    for q in (-.3, .3): o.append(box(brass, x - w / 2 - .004, y + q * d, z + h / 2, .014, .05, h * .96, .004)); o.append(box(dark, x, y + q * d, z + h / 2, w * 1.01, .035, h * 1.01, .01))
    o.append(rod(brass, (x - w / 2 - .035, y - .08, z + h * .62), (x - w / 2 - .035, y + .08, z + h * .62), .011)); return o
case(leather, X - .33, -.82, 2.07, .5, .74, .24); case(teal, X - .33, .0, 2.07, .46, .6, .3); lathe(wine, X - .33, .62, 2.07, [(.19, 0), (.2, .02), (.2, .2), (.19, .22)], 26)
box(wood, X - .13, .72, 1.52, .26, .56, .035, .012)
for y in (.5, .94): box(brass, X - .1, y, 1.46, .17, .018, .1, .006)
sh = [box(dark, X - .14, .80, 1.60, .17, .24, .13, .014), box(brass, X - .23, .80, 1.60, .008, .04, .05, .004), box(wood, X - .14, .80, 1.672, .19, .26, .018, .008)]
movable('Shelf', sh, (X - .14, .80, 1.54), slide=(-.07, 0, 0), turn=('Z', math.radians(-40))); lathe(blue, X - .13, .58, 1.54, [(.03, 0), (.05, .04), (.035, .1), (.02, .13), (.03, .15)], 18)
bg = [box(leather, X - .55, -.98, .80, .34, .5, .26, .07, seg=4), box(dark, X - .55, -.98, .93, .30, .46, .02, .008), box(brass, X - .725, -.98, .86, .012, .06, .05, .004), *[box(dark, X - .73, -.98 + q, .79, .012, .035, .22, .004) for q in (-.15, .15)], rod(dark, (X - .55, -1.1, 1.02), (X - .55, -.86, 1.02), .014), rod(dark, (X - .55, -1.12, .92), (X - .55, -1.1, 1.02), .012), rod(dark, (X - .55, -.84, .92), (X - .55, -.86, 1.02), .012)]
movable('Bag', bg, (X - .55, -.98, .67), slide=(-.05, 0, .02), turn=('Y', math.radians(-26)))

# ---------- wardrobe, left of the corridor door ----------
Y = -D; cx = -1.86; w = 1.72
for x in (cx - w / 2 + .03, cx + w / 2 - .03): box(wood, x, Y + .36, 1.2, .06, .7, 2.4, .02)
box(dark, cx, Y + .03, 1.2, w, .04, 2.4, 0); box(wood, cx, Y + .36, .06, w, .7, .12, .015); box(wood, cx, Y + .36, 2.42, w + .1, .78, .09, .03); box(brass, cx, Y + .752, 2.40, w + .1, .012, .02, .004); box(wood, cx, Y + .36, 1.92, w - .1, .66, .04, .01)
box(wood, cx + .18, Y + .36, .98, .04, .66, 1.86, .01); rod(brass, (cx - w / 2 + .05, Y + .36, 1.82), (cx + .17, Y + .36, 1.82), .016)
for z in (.55, .98, 1.40): box(wood, cx + .51, Y + .36, z, .62, .66, .03, .008)
for z, m in ((.57, cream), (1.0, teal), (1.42, wine)):
    for k in range(3): box([m, ivory, plum][k], cx + .5, Y + .36, z + .035 + k * .055, .44, .42, .05, .02, seg=3)
def coat(m, x, s=1):
    prof = [(.17, 0), (.21, .1), (.17, .55), (.18, .85), (.20, 1.0), (.12, 1.08), (.05, 1.13)]; o = lathe(m, 0, 0, 0, prof, 22)
    for v in o.data.vertices: a = math.atan2(v.co.y, v.co.x); k = 1 + .07 * math.sin(a * 7) * max(0, 1 - v.co.z); v.co = Vector((v.co.x * .62 * k + x, v.co.y * 1.25 * k + Y + .36, v.co.z + .64))
    r = [o]
    for q in (-1, 1): r.append(rod(m, (x, Y + .36 + q * .2, 1.60), (x, Y + .36 + q * .27, 1.02), .062, 14))
    r += [rod(brass, (x, Y + .36, 1.76), (x, Y + .36, 1.84), .008, 8)]; r += [lathe(brass, x + .115, Y + .44, z, [(.004, -.006), (.014, 0), (.004, .008)], 10, ('Y', math.pi / 2)) for z in (1.1, 1.25, 1.4)]; return r
coat(teal, cx - .62); coat(plum, cx - .38); movable('Coat', coat(leather, cx - .08), (cx - .08, Y + .36, 1.82), slide=(.10, .16, 0), turn=('X', math.radians(20)))
hb = lathe(cream, cx - .3, Y + .40, 1.94, [(.2, 0), (.205, .01), (.205, .24), (.2, .25)], 30); lathe(wine, cx - .3, Y + .40, 2.0, [(.208, 0), (.21, .005), (.21, .04), (.208, .045)], 30)
movable('Hat box', [lathe(wine, cx - .3, Y + .40, 2.17, [(.21, 0), (.22, .005), (.22, .06), (.2, .075), (.02, .08)], 30), box(brass, cx - .3, Y + .40, 2.262, .12, .035, .03, .012)], (cx - .3, Y + .2, 2.18), slide=(0, .06, .05), turn=('X', math.radians(46))); case(leather, cx + .45, Y + .38, 1.94, .4, .5, .26)
def boot(x): 
    return [lathe(leather, x, Y + .33, .13, [(.055, 0), (.065, .05), (.06, .22), (.075, .3), (.07, .305)], 18), cushion(leather, x, Y + .43, .18, .13, .27, .12, .5), box(black, x, Y + .40, .135, .13, .32, .025, .01)]
boot(cx - .64); movable('Boots', boot(cx - .44) , (cx - .44, Y + .3, .13), slide=(.06, .08, 0), turn=('X', math.radians(-32)))

# ---------- tea cart, right of the corridor door ----------
cx, cy = 1.72, Y + .42
for a in (-.42, .42):
    for b in (-.24, .24): rod(brass, (cx + a, cy + b, .1), (cx + a, cy + b, .92), .016); lathe(black, cx + a, cy + b, .06, [(.05, -.012), (.06, -.008), (.06, .008), (.05, .012)], 18, ('X', math.pi / 2))
for z in (.3, .78): box(wood, cx, cy, z, .92, .56, .035, .012); [rod(brass, (cx - .44, cy + q, z + .1), (cx + .44, cy + q, z + .1), .009) for q in (-.27, .27)]
rod(brass, (cx + .43, cy - .24, .92), (cx + .56, cy - .24, .97), .014); rod(brass, (cx + .43, cy + .24, .92), (cx + .56, cy + .24, .97), .014); rod(brass, (cx + .56, cy - .25, .97), (cx + .56, cy + .25, .97), .016)
tp = lathe(china, cx + .16, cy - .02, .80, [(.05, 0), (.10, .03), (.135, .10), (.11, .17), (.06, .195)], 28); rod(china, (cx + .05, cy - .02, .87), (cx - .06, cy - .02, .97), .02, 12); lathe(blue, cx + .16, cy - .02, .885, [(.132, 0), (.138, .008), (.134, .02)], 28)
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=.001); bm.free()
for k in range(7): a, b = math.pi * (k / 7 - .5), math.pi * ((k + 1) / 7 - .5); rod(china, (cx + .28 + .08 * math.cos(a), cy - .02, .895 + .06 * math.sin(a)), (cx + .28 + .08 * math.cos(b), cy - .02, .895 + .06 * math.sin(b)), .012, 8)
movable('Teapot', [lathe(china, cx + .16, cy - .02, .99, [(.066, 0), (.05, .02), (.015, .03), (.02, .05), (.004, .06)], 22)], (cx + .16, cy - .02, .99), slide=(-.02, .16, .10), turn=('X', math.radians(-50)))
for q in (-.02, .13): lathe(china, cx - .16, cy + q - .08, .80, [(.055, 0), (.06, .006), (.03, .01), (.045, .05), (.043, .05)], 18)
lathe(teal, cx - .32, cy + .06, .80, [(.085, 0), (.088, .01), (.088, .17), (.08, .18)], 24); lathe(brass, cx - .32, cy + .06, .87, [(.089, 0), (.091, .01), (.089, .05)], 24)
movable('Tin', [lathe(brass, cx - .32, cy + .06, .975, [(.09, 0), (.092, .01), (.09, .04), (.03, .055), (.015, .075)], 24)], (cx - .32, cy + .06, .975), slide=(0, .14, .08), turn=('X', math.radians(-55)))
ty = [box(brass, cx - .08, cy, .335, .6, .4, .02, .008)] + [box(brass, cx - .08, cy + q, .355, .6, .015, .04, .005) for q in (-.2, .2)] + [lathe(m, cx + a, cy + b, .345, [(.05, 0), (.07, .03), (.055, .05), (.01, .065)], 18) for m, a, b in ((cream, -.25, .05), (wine, -.08, -.06), (leather, .08, .07))]
movable('Tray', ty, (cx, cy, .34), slide=(0, .26, 0))

# ---------- lamps ----------
cur[0] = 'furn'
def sconce(x, y, nx, ny):
    box(brass, x + nx * .02, y + ny * .02, 1.95, .1 if ny else .03, .1 if nx else .03, .26, .012); c = (x + nx * .13, y + ny * .13); rod(brass, (x, y, 1.9), (*c, 1.88), .012)
    lathe(brass, *c, 1.86, [(.02, -.03), (.05, 0), (.055, .02)], 18); lathe(shade, *c, 1.89, [(.06, 0), (.085, .06), (.09, .14), (.07, .24)], 22)
    return (c[0] + nx * .05, c[1] + ny * .05, 2.02)
lamps = [sconce(-W, 1.3, 1, 0), sconce(W, 1.45, -1, 0), sconce(.86, -D, 0, 1), sconce(-.86, -D, 0, 1)]
lathe(brass, 0, 0, H + .12, [(.05, .08), (.17, .06), (.2, .0), (.21, -.03)], 30); lathe(shade, 0, 0, H - .04, [(.02, -.02), (.12, 0), (.19, .06), (.2, .13)], 30)
def point(p, power, color, r=.06):
    l = bpy.data.lights.new('l', 'POINT'); l.energy = power; l.color = color; l.shadow_soft_size = r; o = bpy.data.objects.new('l', l); o.location = p; COL.objects.link(o)
warm = (1, .60, .28)
for p in lamps: point(p, 15, warm)
point((-2.28, 1.72, 1.35), 14, warm, .09); point((-W + .36, .28, 1.05), 3.2, (1, .7, .4), .05); point((0, 0, H - .22), 30, (1, .68, .38), .16); point((0, -D + .5, 1.6), 5, warm, .3)
sun = bpy.data.lights.new('moon', 'SUN'); sun.energy = 5.2; sun.color = (.42, .62, 1); sun.angle = .012; o = bpy.data.objects.new('moon', sun); o.rotation_euler = Vector((.42, -.95, -.80)).to_track_quat('-Z', 'Y').to_euler(); COL.objects.link(o)
ar = bpy.data.lights.new('sky', 'AREA'); ar.energy = 26; ar.color = (.40, .58, 1); ar.shape = 'RECTANGLE'; ar.size = 2.3; ar.size_y = 1.3; o = bpy.data.objects.new('sky', ar); o.location = (0, D + .12, 1.76); o.rotation_euler = (-math.pi / 2, 0, 0); COL.objects.link(o)
wd = bpy.data.worlds.new('w'); S.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.02, .03, .06, 1)

# ---------- bake / preview ----------
S.render.engine = 'CYCLES'; C = S.cycles; C.device = 'CPU'; C.samples = SPP; C.max_bounces = 6; C.diffuse_bounces = 5; C.use_denoising = True; C.sample_clamp_indirect = 3; S.view_settings.view_transform = 'Standard'
for o in list(GROUP):
    if o.modifiers:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
        o.select_set(False)
print('objects', len(GROUP), 'tris', sum(len(f.vertices) - 2 for o in GROUP for f in o.data.polygons))
if MODE == 'preview':
    S.view_settings.view_transform = 'AgX'; S.view_settings.exposure = .3
    c = bpy.data.cameras.new('c'); c.lens_unit = 'FOV'; c.angle = math.radians(82); k = bpy.data.objects.new('c', c); COL.objects.link(k); S.camera = k; S.render.resolution_x, S.render.resolution_y = 960, 540
    for i, (p, t) in enumerate([((1.2, -1.9, 1.9), (-.5, 1.4, .9)), ((-1.3, 1.5, 1.95), (.7, -1.5, .9))]):
        k.location = p; k.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = f'{OUT}/preview{i}.png'; bpy.ops.render.render(write_still=True)
    sys.exit()
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cabin_bake.py')).read())
