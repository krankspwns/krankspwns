# python gear.py OUT      finer gear for the two Guardians on the HD map -> OUT/gear.dat
# Same joints and rest pose as tools/vault/{golden,obsidian}.py: these pieces are bolted onto the shipped models, and the
# boxes in CUT say which of the old ones they replace. Each part: joint, material, positions, normals, colours, wear, indices.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1]; __file__ = os.path.join(HERE, '../build.py')
TOP = open(__file__).read().split('kind=sys.argv[-1]')[0]; GUARD = open(os.path.join(HERE, 'guardians.py')).read()
import json, struct
import numpy as np
import bpy
from mathutils.bvhtree import BVHTree
exec(GUARD[GUARD.index('def load(path):'):GUARD.index('head, blob = {}, []')]); from mathutils import Matrix
PARTS, blob = {}, []
def gearwheel(n, r, root, hub, d, m, spokes=0, y=0, tip=.36, hole=0):      # toothed wheel standing in the xz plane, front at y
    outline = []
    for i in range(n):
        for a, q in ((-.50, root), (-.30, root), (-tip * .5, r), (tip * .5, r), (.30, root)): t = (i + a) * tau / n; outline.append((q * sin(t), q * cos(t)))
    k = len(outline); inner = [(hub * sin((i + .0) * tau / k - .5 * tau / n), hub * cos(i * tau / k - .5 * tau / n)) for i in range(k)]
    pts = [(x, yy, z) for yy in (y, y + d) for loop in (outline, inner) for x, z in loop]; faces = []
    for i in range(k):
        j = (i + 1) % k; faces += [(i, j, k + j, k + i), (2 * k + j, 2 * k + i, 3 * k + i, 3 * k + j), (i, 2 * k + i, 2 * k + j, j), (k + j, 3 * k + j, 3 * k + i, k + i)]
    o = mesh('Wheel', pts, faces, Z, m, Z, min(.011, d * .2)); b.ops.object.select_all(action='DESELECT'); o.select_set(True); b.context.view_layer.objects.active = o
    b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.select_all(action='SELECT'); b.ops.mesh.normals_make_consistent(inside=False); b.ops.object.mode_set(mode='OBJECT')
    for i in range(spokes):
        a = i * tau / spokes; w = hub * .10; q = hub * 1.04; e = hole
        plate([(q * sin(a - .10), q * cos(a - .10)), (q * sin(a + .10), q * cos(a + .10)), (e * sin(a + .30), e * cos(a + .30)), (e * sin(a - .30), e * cos(a - .30))], y + d * .15, d * .7, m, .008)
    return o
def dome(p, r, depth, m, n=40, k=14, name='Lens'):      # smooth cap facing -y
    pts = [(p[0], p[1] - depth, p[2])]; faces = []
    for j in range(1, k + 1):
        t = j / k * pi / 2; pts += [(p[0] + r * sin(t) * cos(i * tau / n), p[1] - depth * cos(t), p[2] + r * sin(t) * sin(i * tau / n)) for i in range(n)]
    for i in range(n): faces.append((0, 1 + i, 1 + (i + 1) % n))
    for j in range(k - 1):
        for i in range(n): u, v = 1 + j * n + i, 1 + j * n + (i + 1) % n; faces.append((u, u + n, v + n, v))
    return mesh(name, pts, faces, Z, m)
for kind in ('golden', 'obsidian'):
    exec(TOP); PLAIN_BALL, PLAIN_TOR, PLAIN_FINISH = ball, tor, finish
    def finish(o, name, p, m, rot=(0, 0, 0), bevel=0, smooth=True):      # one bevel cut is plenty at this size
        o = PLAIN_FINISH(o, name, p, m, rot, bevel, smooth)
        for v in o.modifiers:
            if v.type == 'BEVEL': v.segments = 1
        return o
    def ball(p, size, m, n=24, name='Joint'):                             # rivets are half buried: drop what nobody sees
        b.ops.mesh.primitive_ico_sphere_add(subdivisions=1 if max(size) < .04 else 2, radius=1); o = b.context.object; o.scale = size; return finish(o, name, p, m)
    def tor(p, r, w, m, rot=(0, 0, 0), n=32):
        b.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=w, major_segments=n, minor_segments=5); return finish(b.context.object, 'Rim', p, m, rot)
    EYE = mat('Eye', 'FFFFFF'); CORE = mat('Core', 'FFFFFF'); J = {}
    def joint(name, p=(0, 0, 0), parent=None, rot=(0, 0, 0)):
        global origin
        o = empty(name, p, parent); o.rotation_euler = rot; J[name] = o; origin = o; return o
    chest = joint('Chest', (0, 0, 0), root)
    if kind == 'golden':
        # chest: a bolted well with a wheel train inside it and the lock's heart at the middle
        lathe((0, -.93, 2.43), [(-.02, .60), (.10, .615), (.155, .585), (.17, .53), (.10, .492), (-.02, .485)], brass, 44, F); lathe((0, -.95, 2.43), [(.12, .50), (.16, .505), (.17, .488), (.15, .47)], pale, 44, F)
        cyl((0, -1.085, 2.43), .485, .07, black, F, 40, .004)
        for i in range(12): a = i * tau / 12 + .13; ball((.553 * sin(a), -1.09, 2.43 + .553 * cos(a)), (.030, .024, .030), pale, 10)
        for a, r, n in ((.6, .150, 11), (2.7, .165, 12), (4.75, .140, 10)):       # small wheels in the corners
            with_ = (.345 * sin(a), 2.43 + .345 * cos(a)); g = gearwheel(n, r, r * .80, r * .52, .04, brass, 0, -1.150); g.location = (with_[0], 0, with_[1]); cyl((with_[0], -1.140, with_[1]), r * .30, .07, slate, F, 12, .008); tor((with_[0], -1.152, with_[1]), r * .52, .010, pale, F, 20)
        for s in [-1, 1]:                                                        # studs along the belt
            for j in range(3): box((s * (.50 + .16 * j), -.655 + .20 * j * .5, 1.70), (.10, .07, .11), brass, .018)
        joint('Gear', (0, -1.16, 2.43), chest)                                   # turns, slowly at rest and hard when it charges
        gearwheel(18, .468, .405, .325, .085, gold, 6, -.02, .40, .235); tor((0, -.028, 0), .365, .014, pale, F, 48)
        for i in range(18): a = (i + .5) * tau / 18; ball((.365 * sin(a), -.032, .365 * cos(a)), (.013, .010, .013), brass, 6)
        origin = chest; lathe((0, -1.10, 2.43), [(0, .262), (.10, .268), (.135, .25), (.14, .225), (.09, .205)], pale, 40, F); dome((0, -1.18, 2.43), .214, .075, CORE)
        for i in range(6): a = (i + .5) * tau / 6; ball((.247 * sin(a), -1.228, 2.43 + .247 * cos(a)), (.017, .013, .017), brass, 8)
        # helmet: deeper glass, ridged cowl, vents in the cheeks
        joint('Helmet', (0, -.55, 3.44), chest); shape = [(-.71, .32), (-.37, .23), (0, .109), (.37, .23), (.71, .32), (.68, -.085), (.48, -.416), (0, -.705), (-.48, -.416), (-.68, -.085)]
        S_ = [(x * .845, (z + .14) * .845 - .14) for x, z in shape]; n = 26; pts, faces, ids = [], [], {}
        def top(x):
            for (a, c), (d, e) in zip(S_[:4], S_[1:5]):
                if a <= x <= d: return c + (e - c) * (x - a) / (d - a)
        def low(x):
            q = [S_[0], S_[9], S_[8], S_[7], S_[6], S_[5], S_[4]]
            for (a, c), (d, e) in zip(q[1:5], q[2:6]):
                if a <= x <= d: return c + (e - c) * (x - a) / (d - a)
            return q[1][1] if x < 0 else q[5][1]
        for i in range(n + 1):
            x = -.575 + 1.15 * i / n
            for j in range(15): z = low(x) + (top(x) - low(x)) * j / 14; pts.append((x, -.914 + .54 * x * x - .012 * sin(pi * j / 14), z))
        for i in range(n):
            for j in range(14): u = i * 15 + j; faces.append((u, u + 15, u + 16, u + 1))
        mesh('Visor', pts, faces, Z, EYE)
        for s in [-1, 1]:
            for j in range(4):                                                   # brow of overlapping scales
                x0, x1 = .05 + .155 * j, .235 + .155 * j; lift = lambda x: .155 + .355 * x
                plate([(s * x0, lift(x0) + .085), (s * x1, lift(x1) + .10), (s * x1, lift(x1) - .015), (s * (x0 + .02), lift(x0) - .035)], -.985 + .012 * j, .10, [gold, pale][j % 2], .012, .54)
            for j in range(3): x = .60 - .055 * j; z = -.30 - .10 * j; box((s * x, -.895 + .54 * x * x, z), (.025, .05, .10), spark, .006, (0, s * .75, s * .55))
            for j in range(5): a = .35 + .30 * j; ball((s * .845 * cos(a), -.10, .845 * sin(a) * .93 + .02), (.026, .026, .026), brass, 8)
        for j in range(6):                                                       # a raised ridge over the crown of the head
            a = .20 + .26 * j; ob = box((0, -.88 * cos(a) + .04, .82 * sin(a) + .02), (.13 - .008 * j, .17, .085), [pale, gold][j % 2], .022, (-a + pi / 2, 0, 0))
        plate([(-.075, .30), (0, .50), (.075, .30), (0, .215)], -.99, .08, brass, .012); dome((0, -.99, .325), .052, .035, CORE, 20, 6)
        for s in [-1, 1]:                                                        # shoulders: a second lame, wheel and studs
            joint('Shoulder ' + str(s), (s * 1.384, 0, 3.012), chest, (0, s * .3, 0))
            lathe(Z, [(-.30, .80), (-.27, .845), (-.20, .872), (-.155, .862)], gold, 40); tor((0, 0, -.285), .835, .022, pale, Z, 48)
            for i in range(20): a = i * tau / 20; ball((.888 * sin(a), -.888 * cos(a), -.056), (.020, .020, .020), brass, 6)
            for j in (-1, 0, 1):
                a = .55 * j; ob = plate([(-.11, .20), (0, .36), (.11, .20), (.075, .10), (-.075, .10)], -.90, .07, pale, .012); ob.rotation_euler.z = a
            g = gearwheel(14, .375, .315, .245, .06, gold, 0, 0); g.rotation_euler.z = s * pi / 2; g.location = (s * .865, 0, .236)
            tor((s * .895, 0, .236), .20, .016, pale, X, 32)
            arm = joint('Upper arm ' + str(s), (s * 1.42, 0, 2.94), chest, (-.34 if s < 0 else .056, -s * .5, 0))
            for z in (-.46, -.53, -.74, -.81): tor((0, 0, z), .425, .024, brass if z in (-.46, -.81) else slate, Z, 28)
            joint('Gauntlet ' + str(s), (0, 0, -.91), arm, (-.833 if s < 0 else -.70, s * .295, s * .08))
            for i in range(16): a = i * tau / 16; ball((.775 * sin(a), -.775 * cos(a), -.90), (.022, .022, .022), pale, 6)
            for j in (-1, 0, 1): ob = plate([(-.10, -.50), (0, -.42), (.10, -.50), (.10, -.76), (0, -.84), (-.10, -.76)], -.765, .07, [gold, pale, gold][j + 1], .014); ob.rotation_euler.z = .34 * j
            g = gearwheel(12, .295, .245, .185, .05, gold, 0, 0); g.rotation_euler.z = s * pi / 2; g.location = (s * .80, 0, -.625)
        CUT = [['Chest', 'Armor', [-.6, 1.94, 1.11, .6, 2.92, 2]], ['Chest', 'Energy', [-.3, 2.2, 1.0, .3, 2.7, 2]], ['Helmet', 'Energy', [-.62, -.6, .5, .62, .4, 1.5]]]
    else:
        chest = J['Chest']; steel, bone = mat('Iridescent steel', 'ACA8F0', .72, .22), mat('Quartz', 'C790FF', .42, .23); night, indigo = mat('Black glass', '18132B', .39, .25), mat('Indigo', '544399', .57, .26); lilac = mat('Ion', 'B956FF', .21, .23, 'AD22FF', 2.1); beam = mat('Starlight', '63F4FF', .15, .2, '38DFFF', 3)
        def claw(p, l, w, rot, m): ob = lathe(p, [(0, w * .8), (l * .25, w), (l * .62, w * .62), (l, .006)], m, 6, rot, .62); [setattr(f, 'use_smooth', False) for f in ob.data.polygons]; return ob
        lathe((0, -1.06, 2.46), [(-.04, .575), (.05, .60), (.10, .575), (.115, .52), (.06, .475), (-.04, .465)], indigo, 40, F)
        for i in range(8): a = (i + .5) * tau / 8; claw((.60 * sin(a), -1.06, 2.46 + .60 * cos(a)), .30, .070, Vector((-sin(a) * .8, -.62, -cos(a) * .8)).to_track_quat('Z', 'Y').to_euler(), steel)
        dome((0, -1.10, 2.46), .345, .215, CORE)
        joint('Gear', (0, -1.17, 2.46), chest)                                   # a ring of floating runes
        tor(Z, .432, .017, steel, F, 48)
        for i in range(12):
            a = i * tau / 12; m = beam if i % 3 == 0 else lilac; c, k = cos(a), sin(a); r = .432
            if i % 3 == 0: box((r * k, -.030, r * c), (.034, .030, .115), m, .008, (0, a, 0)); box((r * k, -.030, r * c), (.095, .026, .026), m, .008, (0, a, 0))
            elif i % 3 == 1: box((r * k, -.028, r * c), (.022, .026, .085), m, .006, (0, a + .5, 0))
            else: box((r * k, -.028, r * c), (.050, .026, .050), m, .006, (0, a + pi / 4, 0))
        origin = chest
        for s in [-1, 1]:
            for j in range(3): claw((s * (.92 - .11 * j), -.86 + .02 * j, 2.86 - .20 * j), .26, .075, (.75, s * 1.0, 0), steel)
        joint('Helmet', (0, -.534, 3.52), chest)
        lathe((0, -.66, -.078), [(0, .475), (.09, .50), (.15, .475), (.16, .425), (.10, .385), (0, .375)], night, 44, F); tor((0, -.80, -.078), .452, .013, lilac, F, 48)
        for i in range(16):                                                      # thorned lashes round the socket
            a = (i + .5) * tau / 16; up = cos(a); claw((.485 * sin(a), -.755, -.078 + .485 * up), .15 + .10 * max(0, up), .042, Vector((sin(a), -.55, up)).to_track_quat('Z', 'Y').to_euler(), [steel, bone][i % 2])
        for s in [-1, 1]:
            for j in range(3): claw((s * (.55 + .11 * j), -.58 + .10 * j, -.42 - .06 * j), .34 - .05 * j, .075, Vector((s * .35, -.35, -1)).to_track_quat('Z', 'Y').to_euler(), [steel, indigo, steel][j])
        joint('Iris', (0, -.91, -.078), J['Helmet']); dome((0, .14, 0), .375, .315, EYE, 56, 20)
        for s in [-1, 1]:
            joint('Shoulder ' + str(s), (s * 1.39, 0, 3.02), chest, (0, s * .38, 0))
            for i in range(9): a = (i - 4) * .33; claw((.93 * sin(a), -.93 * cos(a), -.13), .24, .062, Vector((sin(a), -cos(a), -.75)).to_track_quat('Z', 'Y').to_euler(), steel)
            tor((0, 0, .20), .905, .016, lilac, Z, 48)
            arm = joint('Upper arm ' + str(s), (s * 1.38, 0, 2.97), chest, (-.08, -s * .54, 0))
            for z in (-.38, -.52, -.66): tor((0, 0, z), .405, .026, [steel, night, steel][int((-.38 - z) / .139)], Z, 24)
            joint('Gauntlet ' + str(s), (0, 0, -.91), arm, (-.91 if s > 0 else -.56, s * .24, 0))
            for i in range(10): a = i * tau / 10; claw((.735 * sin(a), -.735 * cos(a), -.90), .17, .045, Vector((sin(a), -cos(a), -.5)).to_track_quat('Z', 'Y').to_euler(), steel)
        CUT = [['Chest', 'Energy', [-.36, 2.0, 1.12, .36, 2.9, 2]], ['Chest', 'Armor', [-.40, 2.05, 1.15, .40, 2.87, 2]], ['Iris', '*', [-2, -2, -2, 2, 2, 2]]]
    # ---- gather ----
    b.context.view_layer.update(); dg = b.context.evaluated_depsgraph_get(); got = {}; V, T3, at_ = [], [], 0; flip = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
    for o in [o for o in sc.objects if o.type == 'MESH']:
        me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); m = o.data.materials[0]; p = m.node_tree.nodes.get('Principled BSDF'); lit = p.inputs['Emission Strength'].default_value > 0 and any(p.inputs['Emission Color'].default_value[:3])
        part = 'eye' if m == EYE else 'core' if m == CORE else 'Energy' if lit else 'Armor'; L = flip @ o.parent.matrix_world.inverted() @ o.matrix_world; W = flip @ o.matrix_world; c = p.inputs['Base Color'].default_value[:3]; N3 = L.to_3x3().inverted().transposed()
        d = got.setdefault((o.parent.name, part), dict(P=[], N=[], W=[], M=[], C=[], I=[])); seen = {}
        for t in me.loop_triangles:
            for li in t.loops:
                v = me.loops[li].vertex_index; n = tuple(round(q, 2) for q in me.corner_normals[li].vector); key = (v, n)
                if key not in seen: seen[key] = len(d['P']); d['P'].append((L @ me.vertices[v].co)[:]); d['N'].append((N3 @ Vector(n)).normalized()[:]); d['W'].append((W @ me.vertices[v].co)[:]); d['M'].append((W.to_3x3().inverted().transposed() @ Vector(n)).normalized()[:]); d['C'].append(c)
                d['I'].append(seen[key])
    for _, P, _, I in load(os.path.join(HERE, f'../../../public/models/vault/{kind}.glb')): V += P.tolist(); T3 += (I + at_).tolist(); at_ += len(P)
    for d in got.values(): V += [list(p) for p in d['W']]; T3 += (np.array(d['I']).reshape(-1, 3) + at_).tolist(); at_ += len(d['W'])
    tree = BVHTree.FromPolygons(V, T3); PARTS[kind] = {'cut': CUT, 'parts': []}; tri = 0
    for (name, part), d in sorted(got.items()):
        n = len(d['P']); wear = np.zeros((n, 2), 'u1'); memo = {}
        if part == 'Armor':
            for i, (p, m) in enumerate(zip(d['W'], d['M'])):
                key = tuple(round(q, 2) for q in p + m)
                if key not in memo:
                    p, m = np.array(p), np.array(m); o, inner = Vector(p + m * .012), Vector(p - m * .02)
                    memo[key] = (np.mean([1 if (h := tree.ray_cast(o, Vector(r), 1.2)[3]) is None else min(1, h / 1.2) ** .6 for r in cone(m)]), np.mean([1 if (h := tree.ray_cast(inner, Vector(r), .16)[3]) is None else h / .16 for r in cone(-m)]))
                wear[i] = [int(255 * memo[key][0]), int(255 * (1 - memo[key][1]))]
        small_ = lambda c: np.round(np.clip(np.array(c), 0, 1) ** .5 * 255).astype('u1'); at0 = J[name].location
        blob += [np.round(np.array(d['P']) * 8192).astype('<i2').tobytes(), np.array(d['I'], '<u2').tobytes(), np.round(np.array(d['N']) * 127).astype('i1').tobytes(), small_(d['C']).tobytes(), wear.tobytes()]; blob.append(b'\0' * (-sum(map(len, blob[-5:])) % 4)); tri += len(d['I']) // 3
        PARTS[kind]['parts'].append([name, part, n, len(d['I']), [round(q, 4) for q in (at0.x, at0.z, -at0.y)]])
    print(kind, tri, 'triangles', [(p[0], p[1], p[2]) for p in PARTS[kind]['parts']], flush=True)
import gzip
h = json.dumps(PARTS, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); z = gzip.compress(struct.pack('<I', len(h)) + h + b''.join(blob), 9, mtime=0); open(f'{OUT}/gear.dat', 'wb').write(z); print('gear.dat', len(z) >> 10, 'KB')
