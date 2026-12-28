# The trial island: a ruined sky temple, modelled, lit and baked for phones.
# python island.py OUT preview|bake [samples]        needs the `bpy` and `pillow` wheels
import bpy, bmesh, math, sys, os, random, json, time
import numpy as np
from mathutils import Vector, Matrix, noise as mnoise
from math import sin, cos, pi, tau, radians
OUT = os.path.abspath(sys.argv[1]); MODE = sys.argv[2]; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 24
HERE = os.path.dirname(os.path.abspath(__file__)); random.seed(11); RNG = np.random.default_rng(11)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; COL = S.collection
SUN = Vector((-.52, .62, .52)).normalized()
# ---------- materials: light only cares about broad colour; detail is layered in the game ----------
def lin(h): return [(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in ((h >> k & 255) / 255 for k in (16, 8, 0))]
MATS = {}
def mat(name, rough=.8, metal=0, tex=None, scale=2.2, glow=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']; p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    a = n.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; c = a.outputs[0]
    if tex and MODE == 'preview':
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{OUT}/{tex}.webp', check_existing=True); u = n.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; l.new(u.outputs[0], t.inputs[0]); x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; l.new(t.outputs[0], x.inputs[6]); l.new(c, x.inputs[7]); c = x.outputs[2]
    l.new(c, p.inputs['Base Color'])
    if glow: l.new(c, p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = glow
    t = n.new('ShaderNodeTexImage'); t.name = 'BAKE'; m['uv'] = scale; MATS[name] = m; return m
stone = mat('stone', .85, tex='stone'); gold = mat('gold', .3, .6); bark = mat('bark', .9, tex='bark'); turf = mat('turf', .95, tex='moss', scale=1.5); gem = mat('crystal', .2, glow=1.6)
LIME, WARM, DUSK, LAPIS, ROCK = 0xf6ead6, 0xeccfa8, 0xb9a9b4, 0x2c5c93, 0x9a8b92
OBJ = []; M = [Matrix()]; tint = [LIME]; solid = []      # solid: [x, y, radius] things you bump into
exec(open(os.path.join(HERE, '../../last-train/cabin.py')).read().split('# ---------- shapes ----------')[1].split('def cushion')[0].replace('angle=.7', 'angle=1.0'))
turned = lathe
def lathe(m, x, y, z, prof, seg=28, axis=None, smooth=True):       # round out turned gold
    if m == gold and smooth and len(prof) >= 6 and not axis:
        p = [Vector((*q, 0)) for q in prof]; p = [p[0]] + p + [p[-1]]; out = []
        for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
            for t in (0, .33, .67): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        prof = [(max(.004, q.x), q.y) for q in out] + [prof[-1]]; seg = max(seg, 24)
    return turned(m, x, y, z, prof, seg, axis, smooth)
def add(me, m, name='part', shade_smooth=False, uv=False):
    k = random.uniform(.84, 1.06) if m == stone else 1; w = random.uniform(-.03, .03) if m == stone else 0; c = lin(tint[0] if m != gold else 0xf3b548); me.transform(M[0])
    a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.tile([c[0] * k * (1 + w), c[1] * k, c[2] * k * (1 - w), 1], len(me.vertices)).astype(np.float32))
    o = bpy.data.objects.new(name, me); COL.objects.link(o); me.materials.append(m)
    if shade_smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if not uv:
        s = m['uv']; u = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap'); ox, oy = random.random(), random.random()
        for f in me.polygons:
            n = f.normal; i = max(range(3), key=lambda q: abs(n[q])); q, r = ((1, 2), (0, 2), (0, 1))[i]
            for li in f.loop_indices: v = me.vertices[me.loops[li].vertex_index].co; u.data[li].uv = (v[q] / s + ox, v[r] / s + oy)
    OBJ.append(o); GROUP[o] = 0; return o
class at:       # build inside a local frame: x along the ring, y outward
    def __init__(s, x, y, z=0, a=0, tilt=None): s.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Z') @ (Matrix.Rotation(tilt[1], 4, tilt[0]) if tilt else Matrix())
    def __enter__(s): s.o = M[0]; M[0] = s.o @ s.m
    def __exit__(s, *a): M[0] = s.o
def ring(a, r, z=0, **k): a = radians(a); return at(r * cos(a), r * sin(a), z, a - pi / 2, **k)
class col:
    def __init__(s, c): s.c = c
    def __enter__(s): s.o = tint[0]; tint[0] = s.c
    def __exit__(s, *a): tint[0] = s.o
def prism(m, pts, z0, z1, b=.02, jit=0, smooth=False):      # any convex outline, standing up
    bm = bmesh.new(); lo = [bm.verts.new((x, y, z0)) for x, y in pts]; hi = [bm.verts.new((x, y, z1 + (random.uniform(-jit, jit) if jit else 0))) for x, y in pts]; n = len(pts)
    bm.faces.new(hi); bm.faces.new(lo[::-1])
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
    if b: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.verts[0] in hi or e.verts[1] in hi], offset=b, segments=1, affect='EDGES', profile=.5)
    return new(bm, m, smooth)
def slab(r0, r1, a0, a1, z0, z1, m=None, gap=.018, b=.022, jit=.008, seg=2):
    pts = [(r * cos(a), r * sin(a)) for r, w in ((r1 - gap, range(seg + 1)), (r0 + gap, range(seg, -1, -1))) for a in (a0 + gap / r + (a1 - a0 - 2 * gap / r) * i / seg for i in w)]; return prism(m or stone, pts, z0, z1, b, jit)
def wall_block(x, y, z, w, d, h, b=.03): return box(stone, x, y, z, w - .012, d + random.uniform(-.02, .02), h - .012, b, seg=1)
def courses(w, d, z0, z1, h=.42, y=0, bw=.95):   # masonry in broken courses, centred on x
    n = max(1, round((z1 - z0) / h)); h = (z1 - z0) / n
    for j in range(n):
        k = max(1, round(w / bw)); cuts = [-w / 2] + [-w / 2 + w * (i + (.5 if j % 2 else 0) + random.uniform(-.12, .12)) / k for i in range(0 if j % 2 else 1, k)] + [w / 2]
        for a, c in zip(cuts, cuts[1:]):
            if c - a > .05: wall_block((a + c) / 2, y, z0 + (j + .5) * h, c - a, d, h)
def tube(m, pts, rad, seg=9, rough=.0, v=1.4):
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); rows = []; t = 0; prev = None
    for i, (p, r) in enumerate(zip(pts, rad)):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); q = d.to_track_quat('Z', 'Y') if prev is None else prev.rotation_difference(d) @ Q; Q = q; prev = d; t += (pts[i] - pts[i - 1]).length if i else 0; row = []
        for k in range(seg + 1):
            a = (k % seg) * tau / seg; e = q @ Vector((cos(a), sin(a), 0)); w = r * (1 + rough * mnoise.noise(Vector((cos(a) * 2, sin(a) * 2, t * .9)))); row.append((bm.verts.new(p + e * w) if k < seg else row[0][0], k / seg * max(1, round(tau * rad[0] / v)), t / v))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for k in range(seg):
            f = bm.faces.new((a[k][0], a[k + 1][0], b[k + 1][0], b[k][0]))
            for lp, s in zip(f.loops, (a[k], a[k + 1], b[k + 1], b[k])): lp[uvl].uv = s[1:]
    return new(bm, m, True, uv=True)
# ---------- ground ----------
T0 = time.time(); PLAT, R0, R1, A0, A1 = 1.25, 7.5, 11.3, 24, 156
def onplat(x, y, m=0): a = math.degrees(math.atan2(y, x)); return math.hypot(x, y) > R0 - m and A0 < a < A1
def paved(x, y):
    r = math.hypot(x, y); n = mnoise.noise(Vector((x * .35, y * .35, 3))) * 1.5
    if abs(x) < 1.9 and -11.6 < y < 0 or abs(x) < 2.0 and y > 0: return True
    return r < 4.5 + n * .5 or (7.0 + n * .4 < r < 9.2 + n * .5 and not (x < -3.4 and y > -3.6))
def height(x, y):
    r = math.hypot(x, y); h = -.07 + .09 * mnoise.noise(Vector((x * .8, y * .8, 0)))
    if not paved(x, y): h += .10 + .10 * max(0, mnoise.noise(Vector((x * .4, y * .4, 9)))) + .30 * math.exp(-((x + 6.1) ** 2 + (y - 1.2) ** 2) / 5) + .22 * math.exp(-((x - 7.4) ** 2 + (y - .2) ** 2) / 3)
    return h if r < 11 else h - (r - 11) * .5
bm = bmesh.new(); rows = []; NA = 132
for r in [2.75] + list(np.linspace(3.1, 11.7, 34)): rows.append([bm.verts.new((r * cos(a * tau / NA), r * sin(a * tau / NA), height(r * cos(a * tau / NA), r * sin(a * tau / NA)))) for a in range(NA)])
for a, b in zip(rows, rows[1:]):
    for k in range(NA): bm.faces.new((a[k], b[k], b[(k + 1) % NA], a[(k + 1) % NA]))
with col(0xffffff): new(bm, turf, True)
rs = [3.12, 3.95, 4.85, 5.75, 6.6, 7.5, 8.4, 9.3, 10.2, 11.0]
for i, (a, b) in enumerate(zip(rs, rs[1:])):
    n = round(tau * (a + b) / 2 / (1.05 + .25 * (i % 2))); off = random.random()
    for k in range(n):
        a0, a1 = (k + off) * tau / n, (k + 1 + off) * tau / n; am = (a0 + a1) / 2; x, y = (a + b) / 2 * cos(am), (a + b) / 2 * sin(am)
        if not paved(x, y) or onplat(x, y, .3) or (random.random() < .07 and abs(x) > 1.2): continue
        z = random.uniform(-.02, .035); parts = [(a, b, a0, a1)]
        if random.random() < .22: q = random.uniform(.35, .65); parts = [(a, a + (b - a) * q, a0, a1), (a + (b - a) * q, b, a0, a1)] if random.random() < .5 else [(a, b, a0, a0 + (a1 - a0) * q), (a, b, a0 + (a1 - a0) * q, a1)]
        for p in parts:
            with col(random.choice([LIME, LIME, WARM, DUSK])): slab(*p, -.14, z + random.uniform(-.012, .012), jit=.014)
# the pool
with col(LIME): 
    for k in range(18): slab(2.55, 3.1, k * tau / 18, (k + 1) * tau / 18, -.3, .30, b=.05, jit=0, seg=4)
with col(LAPIS):
    for k in range(36): slab(2.40, 2.56, k * tau / 36, (k + 1) * tau / 36, -.7, .20, gap=.008, b=.012, jit=0, seg=2)
def hoop(r, z, w=.03, h=.02, a0=0, a1=tau, m=gold, seg=72): 
    n = max(4, round(seg * (a1 - a0) / tau)); 
    bm = bmesh.new(); rr = [[bm.verts.new((q * cos(a), q * sin(a), zz)) for q, zz in ((r - w / 2, z), (r - w / 2, z + h), (r + w / 2, z + h), (r + w / 2, z))] for a in (a0 + (a1 - a0) * i / n for i in range(n + 1))]
    for a, b in zip(rr, rr[1:]):
        for i in range(3): bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    bm.normal_update(); return new(bm, m)
hoop(2.83, .295, .07, .014); hoop(2.48, .195, .05, .012)
with col(0x3f86a8):
    bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=48, radius=2.45); bmesh.ops.translate(bm, vec=(0, 0, -.62), verts=bm.verts); new(bm, stone)
solid.append([0, 0, 3.1])
# ---------- temple terrace ----------
ROW = 7
for j in range(3):
    h0, h1 = j * PLAT / 3 - (.2 if j == 0 else 0), (j + 1) * PLAT / 3; n = 15 + j % 2; 
    for k in range(n):
        a0, a1 = radians(A0 + (A1 - A0) * k / n), radians(A0 + (A1 - A0) * (k + 1) / n); 
        with col(random.choice([LIME, WARM, LIME, DUSK])): slab(R0 + (.06 if j else -.04) + random.uniform(-.015, .015), R0 + .8, a0, a1, h0, h1 - .006, gap=.008, b=.035, jit=0, seg=3)
for k in range(22):
    a0, a1 = radians(A0 - .4 + (A1 - A0 + .8) * k / 22), radians(A0 - .4 + (A1 - A0 + .8) * (k + 1) / 22)
    if random.random() > .06: slab(R0 - .10, R0 + .5, a0, a1, PLAT, PLAT + .10, gap=.006, b=.03, jit=.004, seg=2)
with col(LAPIS):
    for k in range(66):
        if random.random() > .10: slab(R0 + .02, R0 + .12, radians(A0 + 2 * k), radians(A0 + 2 * k + 2), PLAT - .27, PLAT - .06, gap=.006, b=.01, jit=0, seg=1)
hoop(R0 + .035, PLAT - .05, .06, .03, radians(A0), radians(A1)); hoop(R0 + .035, PLAT - .31, .06, .025, radians(A0), radians(A1))
for i, (a, b) in enumerate(((R0 + .5, 8.7), (8.7, 9.6), (9.6, 10.5), (10.5, R1))):
    n = round(radians(A1 - A0) * b / 1.25)
    for k in range(n):
        with col(random.choice([LIME, WARM, DUSK, LIME])): slab(a, b, radians(A0 + (A1 - A0) * k / n), radians(A0 + (A1 - A0) * (k + 1) / n), PLAT - .15, PLAT + random.uniform(-.01, .02) + .06, jit=.008)
for a in (A0, A1):      # the terrace ends in tumbled masonry
    with ring(a, 0):
        for r in np.arange(R0 + .3, R1 - .2, .62):
            for j in range(3): wall_block(0, r + (.3 if j % 2 else 0), (j + .5) * PLAT / 3, .30, .62, PLAT / 3)
STEP = 6
for i in range(STEP):    # the central stair, worn in the middle
    y0 = 5.35 + i * .36; h = PLAT / STEP * (i + 1) + .05
    for k in range(4): 
        with col(random.choice([LIME, WARM])): box(stone, -1.35 + .9 * k, y0 + (R0 + .2 - y0) / 2, h / 2 - .05, .89, R0 + .2 - y0, h + .1, .035, seg=1)
for s in (-1, 1):
    with at(s * 2.08, 0):
        for j, (y0, h) in enumerate(((5.0, .55), (5.9, 1.0), (6.8, 1.46))): box(stone, 0, (y0 + R0 + .1) / 2, h / 2, .44, R0 + .1 - y0, h, .05, seg=2)
        box(stone, 0, 5.32, .66, .58, .66, .22, .05); lathe(gold, 0, 5.32, .77, [(.05, 0), (.17, .02), (.13, .07), (.10, .12), (.20, .22), (.26, .36), (.22, .50), (.10, .60), (.03, .70), (.012, .82)], 28); solid.append([s * 2.08, 5.35, .42])
        for y in (5.8, 6.5, 7.1): solid.append([s * 2.08, y, .34])
# ---------- columns and arches ----------
def column(h=3.3, r=.31, broken=0, seg=20):
    box(stone, 0, 0, .10, .98, .98, .20, .03); lathe(stone, 0, 0, .2, [(.45, 0), (.49, .05), (.45, .11), (.38, .13), (.37, .17), (.41, .21), (.38, .26), (r, .29)], 28); H = broken or h - .62
    bm = bmesh.new(); n = seg * 4; rows = []                                         # fluted shaft
    for t in np.linspace(0, 1, 5):
        z = .48 + (H - .48) * t; q = r * (1 - .13 * t * t); rows.append([bm.verts.new(((q * (1 - .085 * abs(sin(k * pi / 4)) ** .8)) * cos(k * tau / n), (q * (1 - .085 * abs(sin(k * pi / 4)) ** .8)) * sin(k * tau / n), z + (random.uniform(-.0, .16) + .22 * sin(k * tau / n) if broken and t == 1 else 0))) for k in range(n)])
    for a, b in zip(rows, rows[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bm.faces.new(rows[-1]); bm.faces.new(rows[0][::-1]); o = new(bm, stone, True); o.data.set_sharp_from_angle(angle=.6)
    lathe(gold, 0, 0, .485, [(r + .012, 0), (r + .03, .02), (r + .03, .05), (r + .01, .07)], 32)
    if not broken:
        q = r * .87; lathe(gold, 0, 0, H - .03, [(q, 0), (q + .04, .025), (q, .05)], 32); lathe(stone, 0, 0, H, [(q, 0), (q + .02, .06), (q + .06, .16), (q + .15, .26), (q + .16, .31)], 28)
        for k in range(8):                                                              # curled leaves
            a = k * tau / 8 + pi / 8
            with at(cos(a) * (q + .03), sin(a) * (q + .03), H + .02, a - pi / 2):
                tube(gold, [Vector((0, 0, 0)), Vector((0, .03, .11)), Vector((0, .09, .2)), Vector((0, .17, .24)), Vector((0, .2, .19))], [.035, .05, .045, .032, .016], 6)
        box(stone, 0, 0, H + .37, .92, .92, .12, .03); box(stone, 0, 0, H + .48, .80, .80, .14, .02)
def arch(s, rise, depth=.62, thick=.42, top=.5, w=None, n=9, skip=(), face=True):    # springs at local z = 0
    ri = s; ro = s + thick
    for k in range(n):
        if k in skip: continue
        a0, a1 = pi - pi * k / n, pi - pi * (k + 1) / n; key = k == n // 2; R = ro + (.12 if key else 0); d = depth + (.12 if key else 0)
        bm = bmesh.new(); g = .006; v = []
        for y in (-d / 2, d / 2):
            for r, a in ((ri - (.05 if key else 0), a0 - g / ri), (R, a0 - g / R), (R, (a0 + a1) / 2), (R, a1 + g / R), (ri - (.05 if key else 0), a1 + g / ri), (ri, (a0 + a1) / 2)): v.append(bm.verts.new((r * cos(a), y, r * sin(a) * rise)))
        bm.faces.new(v[:6]); bm.faces.new(v[6:][::-1])
        for i in range(6): j = (i + 1) % 6; bm.faces.new((v[i], v[6 + i], v[6 + j], v[j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.022, segments=1, affect='EDGES')
        with col(random.choice([LIME, WARM, LIME])): new(bm, stone)
    if face:
        w = w or ro + .1; H = ro * rise + top; pts = [(-w, 0), (-w, H), (w, H), (w, 0)] + [((ri + .08) * cos(a), (ri + .08) * sin(a) * rise) for a in np.linspace(0, pi, 21)]
        bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, -depth * .38, z)) for x, z in pts]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, depth * .76, 0), verts=[q for q in e['geom'] if isinstance(q, bmesh.types.BMVert)]); bmesh.ops.triangulate(bm, faces=bm.faces); new(bm, stone)
def cornice(w, z, d=.7, frieze=True, x=0, gaps=0):
    if frieze:
        with col(LAPIS):
            n = max(2, round(w / .34))
            for k in range(n):
                if random.random() > gaps: box(stone, x - w / 2 + (k + .5) * w / n, 0, z + .13, w / n - .02, d * .92, .22, .02, seg=1)
        for y in (-1, 1): box(gold, x, y * d * .47, z + .012, w, .035, .03, .005, seg=1); box(gold, x, y * d * .47, z + .25, w, .035, .03, .005, seg=1)
        z += .26
    n = max(1, round(w / .8))
    for k in range(n):
        if random.random() > gaps: box(stone, x - w / 2 + (k + .5) * w / n, 0, z + .07, w / n - .01, d + .16, .14, .03, seg=1); box(stone, x - w / 2 + (k + .5) * w / n, 0, z + .20, w / n - .01, d + .38, .13, .035, seg=1)
CR = 10.15; ANG = [33, 49, 65, 115, 131, 147]
for i, a in enumerate(ANG):
    with ring(a, CR, PLAT + .06): column(broken=1.55 if i == 0 else 0)
    solid.append([CR * cos(radians(a)), CR * sin(radians(a)), .52])
for a, b in ((49, 65), (115, 131), (131, 147)):
    c = 2 * CR * sin(radians(b - a) / 2) / 2; r = CR * cos(radians(b - a) / 2)
    with ring((a + b) / 2, r, PLAT + 3.29): 
        arch(c - .40, .82, w=c, top=.22, skip=(6, 7) if a == 131 else (), face=a != 131)
        if a != 131: cornice(2 * c - .02, (c - .40 + .42) * .82 + .22, gaps=.06)
# the great gate frames the view
with ring(90, 10.0, PLAT + .06):
    for s in (-1, 1):
        with at(s * 2.12, 0):
            box(stone, 0, 0, .16, 1.32, 1.22, .32, .05); courses(1.06, .98, .32, 3.7, .48, bw=.7); box(stone, 0, 0, 3.80, 1.26, 1.16, .20, .04); box(gold, 0, -.60, 3.80, 1.0, .02, .05, .005, seg=1)
            for q in (-.36, .36): lathe(stone, q, -.56, .32, [(.17, 0), (.18, .06), (.13, .1), (.12, .16), (.115, 2.9), (.13, 2.95), (.18, 3.1), (.19, 3.3)], 16)
            with col(LAPIS): box(stone, 0, -.50, 2.0, .34, .05, 1.9, .02)
            for z in (1.35, 2.0, 2.65): lathe(gold, 0, -.525, z, [(.12, 0), (.12, .02), (.07, .035), (.065, .02), (.0, .02)], 8, axis=('X', pi / 2), smooth=False)
        solid.append([s * 2.12, 10.0, .78])
    with at(0, 0, 3.9): arch(1.62, 1.0, depth=.92, thick=.52, w=2.72, top=.18, n=13)
    H = 3.9 + 2.14 + .18; cornice(5.5, H, d=1.02)
    with col(LIME):         # stepped pediment and sun disc
        for w, z in ((4.1, .60), (2.8, .92), (1.7, 1.24)): box(stone, 0, 0, H + z, w, .9, .32, .05)
    lathe(gold, 0, -.50, H + 1.02, [(.62, 0), (.62, .06), (.52, .09), (.5, .05), (.36, .05), (.33, .10), (.0, .16)], 40, axis=('X', pi / 2))
    for k in range(16): 
        q = k * tau / 16
        with at(cos(q) * .74, -.50, H + 1.02 + sin(q) * .74, 0, tilt=('Y', -q)): box(gold, .02, 0, 0, .30 if k % 2 else .20, .05, .06, .015, seg=1)
    for s in (-1, 1): lathe(gold, s * 2.3, 0, H + .5, [(.18, 0), (.2, .04), (.1, .1), (.09, .2), (.2, .34), (.2, .5), (.05, .72), (.01, .95)], 20)
# two springs fall from the terrace into round basins
FALLS = []
for a in (55, 125):
    with ring(a, R0 - .72):
        lathe(stone, 0, 0, -.05, [(.86, 0), (.92, .05), (.92, .13), (.84, .17), (.84, .40), (.94, .45), (.94, .54), (.76, .54), (.74, .20), (.01, .18)], 40)
        lathe(gold, 0, 0, .49, [(.80, 0), (.80, .012), (.88, .012), (.88, 0)], 40)
        box(stone, 0, .62, 1.02, .62, .34, .30, .05); box(gold, 0, .40, 1.02, .40, .22, .05, .015); box(gold, 0, .30, .99, .40, .03, .05, .01)
        p = M[0] @ Vector((0, .28, 1.0)); q = M[0] @ Vector((0, .02, .40)); FALLS.append([*p, *q]); solid.append([M[0].translation.x, M[0].translation.y, .95])
# ---------- what fell ----------
def drum(x, y, r, l, a, z=None):
    with at(x, y, z if z is not None else r * .93, a, tilt=('X', pi / 2 + random.uniform(-.08, .08))):
        bm = bmesh.new(); n = 60; rr = [[bm.verts.new((r * (1 - .085 * abs(sin(k * pi / 3)) ** .8) * cos(k * tau / n), r * (1 - .085 * abs(sin(k * pi / 3)) ** .8) * sin(k * tau / n), z + .06 * mnoise.noise(Vector((k * .3, z * 9, x))))) for k in range(n)] for z in (-l / 2, l / 2)]
        for k in range(n): bm.faces.new((rr[0][k], rr[0][(k + 1) % n], rr[1][(k + 1) % n], rr[1][k]))
        bm.faces.new(rr[1]); bm.faces.new(rr[0][::-1]); new(bm, stone, True).data.set_sharp_from_angle(angle=.6)
for x, y, l, a in ((6.0, 5.0, 1.15, .5), (4.55, 5.5, .8, 1.9), (7.6, -4.6, 1.3, 2.5), (-4.5, -6.6, .9, .7)): drum(x, y, .32, l, a); solid.append([x, y, .55])
with at(5.5, 6.15, .12, .8, tilt=('Y', .35)): box(stone, 0, 0, .3, .92, .92, .24, .04); box(stone, 0, 0, .1, .7, .7, .2, .04)
def rock(x, y, z, s, m=None, c=ROCK, sub=2):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); o = Vector((x * 3.1, y * 2.7, z))
    for v in bm.verts:
        v.co *= 1 + .38 * mnoise.noise(v.co * 1.1 + o) + .16 * mnoise.noise(v.co * 2.6 + o)
        for ax in ((1, .3, .2), (-.4, 1, .3), (.2, -.5, 1), (-.8, -.6, .1)): q = Vector(ax).normalized(); e = v.co.dot(q) - .78; v.co -= q * max(0, e) * .9
        v.co = Vector((v.co.x * s, v.co.y * s * .85, v.co.z * s * .7))
    bmesh.ops.translate(bm, vec=(x, y, z), verts=bm.verts)
    with col(c): return new(bm, stone)
for _ in range(46):
    a = random.uniform(0, tau); r = random.uniform(4.6, 10.8); x, y = r * cos(a), r * sin(a)
    if abs(x) > 2.4 and not onplat(x, y, .4): rock(x, y, height(x, y) + .02, random.uniform(.07, .26), c=random.choice([ROCK, LIME, DUSK]), sub=1)
for x, y, s in ((-9.3, -2.9, .8), (-8.9, 3.4, .75), (9.6, -1.4, .85), (8.9, 2.5, .95), (6.4, 1.6, .5), (-3.9, 5.1, .5), (4.0, -8.6, .45)): rock(x, y, height(x, y) + s * .12, s, sub=3); solid.append([x, y, s * .85])
# ---------- balustrade and entrance ----------
for a in range(-60, 21, 9):
  for s in (1, -1):
    A = a if s > 0 else 180 - a
    if a > 18: continue
    with ring(A, 11.0):
        box(stone, 0, 0, .10, .5, .5, .24, .03); box(stone, 0, 0, .55, .36, .36, .7, .03); box(stone, 0, 0, .95, .48, .48, .12, .03)
        if a % 18 == 12 or a % 2 == 0: lathe(gold, 0, 0, 1.0, [(.05, 0), (.12, .02), (.08, .07), (.15, .16), (.17, .25), (.12, .34), (.03, .40)], 18)
    if a >= 9 or random.random() < .16: continue
    L = 2 * 11 * sin(radians(4.5))
    with ring(A + 4.5 * s, 11 * cos(radians(4.5))):
        box(stone, 0, 0, .13, L - .4, .34, .18, .03, seg=1)
        if random.random() > .12: box(stone, 0, 0, .88, L - .3, .36, .13, .04, seg=2)
        for q in (-.42, -.14, .14, .42):
            if random.random() > .08: lathe(stone, q, 0, .2, [(.09, 0), (.09, .06), (.05, .1), (.085, .24), (.09, .32), (.045, .48), (.05, .55), (.09, .60), (.09, .65)], 10)
for i in range(9):          # a causeway towards the citadel
    y = -11.6 - i * .95
    for k in range(3): 
        with col(random.choice([LIME, WARM, DUSK])): box(stone, -1.25 + 1.25 * k, y, -.10 + random.uniform(-.01, .01), 1.22, .92, .24, .025, seg=1)
    box(stone, 0, y, -.42, 4.2, .94, .4, .02, seg=1)
for s in (-1, 1):
    for i in range(3):
        with at(s * 2.1, -11.8 - i * 3.6): box(stone, 0, 0, .5, .5, .5, 1.05, .04); box(stone, 0, 0, 1.07, .62, .62, .12, .03); (lathe(gold, 0, 0, 1.13, [(.05, 0), (.16, .02), (.10, .09), (.2, .22), (.22, .34), (.14, .46), (.03, .56)], 20) if i else None)
        if i < 2: 
            box(stone, s * 2.1, -13.6 - i * 3.6, .86, .3, 3.1, .14, .04); box(stone, s * 2.1, -13.6 - i * 3.6, .1, .3, 3.1, .2, .03)
            for q in np.arange(-1.35, 1.4, .3): lathe(stone, s * 2.1, -13.6 - i * 3.6 + q, .18, [(.085, 0), (.05, .1), (.085, .26), (.045, .46), (.085, .62)], 10)
    # tall lantern piers at the threshold
    with at(s * 2.75, -10.35):
        box(stone, 0, 0, .2, 1.0, 1.0, .42, .05); courses(.74, .74, .4, 2.5, .42, bw=.8); box(stone, 0, 0, 2.58, .98, .98, .18, .04); box(gold, 0, 0, 2.69, .8, .8, .05, .01, seg=1)
        for q in (-1, 1):
            for w in (-1, 1): box(gold, q * .27, w * .27, 3.05, .05, .05, .7, .01, seg=1)
        with col(0xffb45a): box(gem, 0, 0, 3.0, .30, .30, .5, .08)
        lathe(gold, 0, 0, 3.38, [(.44, 0), (.46, .05), (.3, .18), (.12, .30), (.06, .36), (.09, .43), (.02, .56)], 4, smooth=False)
    solid.append([s * 2.75, -10.35, .68])
# ---------- blossom tree ----------
TREE = Vector((-6.1, 1.2, .1)); TIPS = []
def limb(p, d, r, l, depth):
    n = 6; pts, rad = [p.copy()], [r]; q = p.copy(); d = d.normalized()
    for i in range(n): d = (d + Vector((random.gauss(0, .17), random.gauss(0, .17), random.gauss(.02, .12)))).normalized(); q = q + d * l / n; pts.append(q.copy()); rad.append(r * (1 - .42 * (i + 1) / n))
    tube(bark, pts, rad, max(5, 13 - 3 * depth), .28)
    if depth >= 3 or r < .045: TIPS.append(q.copy()); return
    if depth: TIPS.append(pts[4].copy())
    k = 3 if depth < 2 else 2; ph = random.random() * tau
    for j in range(k):
        a = ph + j * tau / k + random.gauss(0, .25); side = Vector((cos(a), sin(a), 0)); up = .62 if depth == 0 else .30; limb(pts[-1 if j else -2], d * .55 + side * .85 + Vector((0, 0, up - .32 * depth)), rad[-1] * .80, l * random.uniform(.70, .84), depth + 1)
base = TREE; pts = [base + Vector(v) for v in ((0, 0, -.1), (.02, 0, .25), (.12, -.05, .8), (.32, -.1, 1.4), (.42, -.18, 2.0), (.36, -.2, 2.9))]; tube(bark, pts, [1.05, .78, .60, .53, .50, .47], 18, .34)
ph = .4
for j in range(4): a = ph + j * tau / 4 + random.gauss(0, .2); limb(pts[-1 - (j % 2)], Vector((cos(a) * .95, sin(a) * .95, .62)), .31, 2.75, 1)
for j in range(9):
    a = j * tau / 9 + random.gauss(0, .15); L = random.uniform(1.3, 2.7); rp = []; 
    for t in np.linspace(0, 1, 8): b = a + .5 * sin(t * 4 + j); x, y = base.x + cos(b) * (.45 + L * t), base.y + sin(b) * (.45 + L * t); rp.append(Vector((x, y, max(height(x, y), 0) + .52 * (1 - t) ** 2.2 - .10 * t)))
    tube(bark, rp, list(np.linspace(.30, .05, 8)), 9, .3)
solid.append([TREE.x, TREE.y, .85])
# ---------- crystals ----------
def shard(x, y, z, r, h, lean, a, c):
    with at(x, y, z, a, tilt=('X', lean)):
        bm = bmesh.new(); n = 6; q = [random.uniform(.8, 1.1) for _ in range(n)]; rr = [[bm.verts.new((r * s * q[k] * cos(k * tau / n), r * s * q[k] * sin(k * tau / n), zz + (random.uniform(-.06, .06) * h if i == 1 else 0))) for k in range(n)] for i, (s, zz) in enumerate(((.78, -.2), (1, h * .72)))]; t = bm.verts.new((r * .12, 0, h))
        for k in range(n): bm.faces.new((rr[0][k], rr[0][(k + 1) % n], rr[1][(k + 1) % n], rr[1][k])); bm.faces.new((rr[1][k], rr[1][(k + 1) % n], t))
        with col(c): new(bm, gem)
for cx, cy, n, s in ((7.5, .1, 9, 1.0), (-8.6, -4.7, 5, .55), (5.2, -6.9, 4, .45), (8.7, 4.0, 4, .5)):
    for i in range(n): a = i * 2.4; d = .28 * s * i ** .6; shard(cx + cos(a) * d, cy + sin(a) * d, height(cx, cy), s * (.34 - .022 * i), s * (2.5 - .2 * i) * random.uniform(.85, 1.1), .10 + .075 * i, a - pi / 2 + pi, random.choice([0x9a5cf5, 0xb06cf7, 0x8468f2, 0xc47cf5]))
    solid.append([cx, cy, .85 * s + .15])
# ---------- the rock below ----------
bm = bmesh.new(); rows = []; n = 72
for i, (r, z) in enumerate(((11.7, -.42), (11.95, -.9), (11.3, -2.0), (10.4, -3.2), (8.6, -5.4), (6.1, -8.2), (3.4, -11.2), (.6, -14))):
    row = []
    for k in range(n): a = k * tau / n; q = Vector((cos(a) * 3, sin(a) * 3, z * .35)); w = r * (1 + (.0 if i == 0 else .10 * mnoise.noise(q) + .05 * mnoise.noise(q * 2.7))); row.append(bm.verts.new((w * cos(a), w * sin(a), z + (.5 * mnoise.noise(q * 1.7) if i > 1 else 0))))
    rows.append(row)
for a, b in zip(rows, rows[1:]):
    for k in range(n): bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n]))
bmesh.ops.triangulate(bm, faces=bm.faces)
with col(ROCK): cliff = new(bm, stone)
# ---------- leaves: positions shared by the bake and the game ----------
C = TREE + Vector((.3, -.1, 5.2)); leaf = []
for t in TIPS:
    for _ in range(50):
        p = t + Vector((RNG.normal(0, .74), RNG.normal(0, .74), RNG.normal(.42, .52))); o = ((p - C) * Vector((1, 1, 1.5)) if False else Vector((p.x - C.x, p.y - C.y, (p.z - C.z) * 1.5 + .8))).normalized(); leaf.append((p, o))
print('MODEL', len(OBJ), 'parts', sum(len(o.data.polygons) for o in OBJ), 'faces', len(TIPS), 'tips', len(leaf), 'leaves', round(time.time() - T0), 's', flush=True)
lm = bpy.data.materials.new('leaf'); lm.use_nodes = True; nn, ll = lm.node_tree.nodes, lm.node_tree.links; nn.clear(); o_ = nn.new('ShaderNodeOutputMaterial'); mx = nn.new('ShaderNodeMixShader'); d_ = nn.new('ShaderNodeBsdfDiffuse'); t_ = nn.new('ShaderNodeBsdfTranslucent'); d_.inputs[0].default_value = t_.inputs[0].default_value = (.95, .42, .58, 1); ll.new(d_.outputs[0], mx.inputs[1]); ll.new(t_.outputs[0], mx.inputs[2]); ll.new(mx.outputs[0], o_.inputs[0])
bm = bmesh.new()
for p, o in leaf:        # each card casts as a scatter of petals, which gives dappled light
    for _ in range(4): q = p + Vector(RNG.normal(0, .17, 3)); u = Vector(RNG.normal(0, 1, 3)).normalized(); v = u.cross(o).normalized() if abs(u.dot(o)) < .95 else Vector((0, 0, 1)); w = .105; bm.faces.new([bm.verts.new(q + (u * a + v * b) * w) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
me = bpy.data.meshes.new('leaves'); bm.to_mesh(me); bm.free(); me.materials.append(lm); LEAF = bpy.data.objects.new('leaves', me); COL.objects.link(LEAF)
# ---------- light ----------
su = bpy.data.lights.new('sun', 'SUN'); su.energy = 5.6; su.color = (1, .77, .52); su.angle = .012; so = bpy.data.objects.new('sun', su); so.rotation_euler = SUN.to_track_quat('Z', 'Y').to_euler(); COL.objects.link(so)
w = S.world = bpy.data.worlds.new('w'); w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; bg = n['Background']; tc = n.new('ShaderNodeTexCoord'); sx = n.new('ShaderNodeSeparateXYZ'); rp = n.new('ShaderNodeValToRGB'); mr = n.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1
l.new(tc.outputs['Generated'], sx.inputs[0]); l.new(sx.outputs[2], mr.inputs[0]); l.new(mr.outputs[0], rp.inputs[0]); l.new(rp.outputs[0], bg.inputs[0]); e = rp.color_ramp.elements; e[0].position = 0; e[0].color = (.42, .36, .55, 1); e[1].position = 1; e[1].color = (.22, .34, .78, 1); q = e.new(.52); q.color = (.95, .66, .58, 1); q = e.new(.68); q.color = (.50, .46, .82, 1); bg.inputs[1].default_value = 1.05
S.render.engine = 'CYCLES'; Cy = S.cycles; Cy.device = 'CPU'; Cy.samples = SPP; Cy.use_denoising = True; Cy.max_bounces = 5; Cy.diffuse_bounces = 4; Cy.sample_clamp_indirect = 4; Cy.use_adaptive_sampling = True
if MODE == 'preview':
    S.render.resolution_x, S.render.resolution_y = 844, 390; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
    cd = bpy.data.cameras.new('c'); cd.sensor_fit = 'VERTICAL'; cd.angle = radians(68); co = bpy.data.objects.new('c', cd); COL.objects.link(co); S.camera = co
    for i, (p, t) in enumerate((((.3, -9.4, 1.5), (0, 2, 2.3)), ((5.2, -4.5, 1.5), (-5, 3, 2.4)), ((-2.4, 4.6, 1.5), (5, 9, 2.6)), ((-3.2, 8.6, 2.75), (3, -8, .6)))):
        co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = f'{OUT}/pre{i}.png'; bpy.ops.render.render(write_still=True)
    print('PREVIEW', round(time.time() - T0), 's')
else: f = 'pano.py' if MODE == 'pano' else 'island_bake.py'; exec(compile(open(os.path.join(HERE, f)).read(), f, 'exec'))
