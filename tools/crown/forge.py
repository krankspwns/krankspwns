"""Crown Clash weapons: python tools/crown/forge.py OUT [name ...] [--quick]   (needs bpy 4.2+)
Then: python tools/crown/pack-forge.py OUT [name ...]. One unit = 100 CSS px; every pivot matches the game's.
"""
import sys, math, random
from math import sin, cos, pi, tau
from pathlib import Path
import bpy as b, numpy as np
from mathutils import Vector, noise as mn
args = sys.argv[1:]; quick = '--quick' in args; args = [a for a in args if not a.startswith('--')]
out = Path(args[0]); out.mkdir(exist_ok=True, parents=True); chosen = args[1:]
b.ops.wm.read_factory_settings(use_empty=True); s = b.context.scene
s.render.engine = 'CYCLES'; c = s.cycles; c.samples = 24 if quick else 24; c.max_bounces = 7; c.transparent_max_bounces = 24; c.sample_clamp_indirect = 3; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.seed = 3
s.render.threads_mode = 'FIXED'; s.render.threads = 1; s.render.film_transparent = True; c.film_transparent_glass = True; s.render.use_persistent_data = True
s.view_settings.view_transform = 'Khronos PBR Neutral'; s.render.image_settings.color_mode = 'RGBA'

# ---------- a small photo studio: dark room, cool floor, warm ceiling, three strip lamps
w = s.world = b.data.worlds.new('Studio'); w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs[1].default_value = -1
nt.links.new(geo.outputs['Incoming'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mp.inputs[0]); nt.links.new(mp.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
el = ramp.color_ramp.elements; el[0].color = (.95, .82, .66, 1); el[1].color = (.05, .09, .22, 1)      # Incoming points back at the eye, so low = up
for p, col in ((.36, (.42, .42, .50, 1)), (.50, (.075, .09, .14, 1)), (.68, (.06, .08, .15, 1))): e = el.new(p); e.color = col
bg.inputs[1].default_value = .9
def lamp(p, energy, x, y, col):
    b.ops.object.light_add(type='AREA', location=p); o = b.context.object; o.rotation_euler = (-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); d = o.data; d.shape = 'RECTANGLE'; d.size, d.size_y, d.energy, d.color = x, y, energy, col
lamp((-3, -4.5, 4), 360, 3.4, 1.2, (1, .93, .82)); lamp((3.6, -3, -2.2), 130, .8, 3.4, (.45, .70, 1)); lamp((1, 3, 3.4), 520, 4, 1, (1, .70, .36)); lamp((-3.5, 2.4, -1), 260, 1, 3, (.36, .62, 1)); lamp((.6, -6, .8), 60, 2.4, .5, (1, 1, 1))
b.ops.object.camera_add(location=(0, -9, 0)); cam = s.camera = b.context.object; cam.rotation_euler = (pi / 2, 0, 0); cam.data.type = 'ORTHO'
b.ops.object.empty_add(); rig = b.context.object
b.ops.object.empty_add(); still = b.context.object

# ---------- materials
class Mat:
    def __init__(m, name):
        m.m = b.data.materials.new(name); m.m.use_nodes = True; m.t = m.m.node_tree; m.p = m.t.nodes['Principled BSDF']; m.i = m.p.inputs; m.h = None
    def n(m, kind, **kw):
        q = m.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items():
            if k in q.inputs: q.inputs[k].default_value = v
            else: setattr(q, k, v)
        return q
    def l(m, a, z): m.t.links.new(a, z)
    def math(m, op, a, z=0.0, clamp=False):
        q = m.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, z)): m.l(v, q.inputs[i]) if hasattr(v, 'links') else setattr(q.inputs[i], 'default_value', v)
        return q.outputs[0]
    def mix(m, f, a, z):
        q = m.n('MixRGB')
        for i, v in enumerate((f, a, z)):
            if hasattr(v, 'links'): m.l(v, q.inputs[i])
            else: q.inputs[i].default_value = v if i == 0 else (*v, 1) if len(v) == 3 else v
        return q.outputs[0]
    @property
    def at(m): return m.n('TexCoord').outputs['Object']
    def noise(m, scale, detail=4, rough=.55, at=None): q = m.n('TexNoise', Scale=scale, Detail=detail, Roughness=rough); m.l(at or m.at, q.inputs['Vector']); return q.outputs['Fac']
    def ramp(m, f, *stops):
        q = m.n('ValToRGB'); e = q.color_ramp.elements; m.l(f, q.inputs[0])
        while len(e) < len(stops): e.new(.5)
        for k, (p, col) in zip(e, stops): k.position = p; k.color = (*col, 1) if hasattr(col, '__len__') else (col, col, col, 1)
        return q.outputs[0]
    def bump(m, height, strength, dist=.01): q = m.n('Bump', Strength=strength, Distance=dist); m.l(height, q.inputs['Height']); m.h and m.l(m.h, q.inputs['Normal']); m.h = q.outputs[0]; m.l(m.h, m.i['Normal']); return m
    def set(m, **kw):
        for k, v in kw.items(): k = k.replace('_', ' '); m.l(v, m.i[k]) if hasattr(v, 'links') else setattr(m.i[k], 'default_value', (*v, 1) if hasattr(v, '__len__') and len(v) == 3 else v)
        return m
def aged(name, rgb, rough=.24, metal=1., dark=.14, wear=1.35, hammer=0, etch=0, scratch=.25, coat=0, reach=.09):
    """Worn surface: soot in the creases, bright rubbed corners, uneven polish and fine scratches."""
    m = Mat(name); ao = m.n('AmbientOcclusion', samples=3, Distance=reach); grime = m.math('POWER', ao.outputs['AO'], 1.7); spots = m.noise(9, 6)
    g = m.math('MULTIPLY', grime, m.math('ADD', .62, m.math('MULTIPLY', spots, .7)), True); body = m.mix(g, [v * dark for v in rgb], rgb)
    edge = m.ramp(m.n('NewGeometry').outputs['Pointiness'], (.515, 0.), (.57, 1.)); body = m.mix(m.math('MULTIPLY', edge, .75), body, [min(1, v * wear + .06) for v in rgb])
    m.set(Base_Color=body, Metallic=metal, Coat_Weight=coat, Coat_Roughness=.06)
    st = m.n('Mapping'); st.inputs['Scale'].default_value = (3, 60, 60); m.l(m.at, st.inputs[0]); fine = m.noise(4, 2, at=st.outputs[0])
    m.set(Roughness=m.math('ADD', rough - .07, m.math('MULTIPLY', m.math('ADD', spots, m.math('MULTIPLY', fine, .6)), .16)))
    if scratch: m.bump(fine, scratch, .003)
    if hammer: v = m.n('TexVoronoi', Scale=hammer, feature='SMOOTH_F1', Smoothness=.6); m.l(m.at, v.inputs['Vector']); m.bump(v.outputs['Distance'], .55, .02)
    if etch:   # curling chased scrollwork
        q = m.n('TexWave', wave_type='RINGS', rings_direction='SPHERICAL', Scale=etch, Distortion=9.0, Detail=1.0); q.inputs['Detail Scale'].default_value = 1.1; m.l(m.at, q.inputs['Vector']); m.bump(m.ramp(q.outputs['Fac'], (.36, 0.), (.5, 1.), (.64, 0.)), .8, .010)
    return m
def light(name, rgb, power=3., core=.22):
    m = Mat(name); lw = m.n('LayerWeight', Blend=.45); col = m.mix(lw.outputs['Facing'], [v + (1 - v) * core for v in rgb], rgb); m.set(Base_Color=[v * .3 for v in rgb], Roughness=.2, Emission_Color=col, Emission_Strength=power); m.tint = (m.t.nodes[-1], core); return m
def enamel(name, rgb): 
    m = aged(name, rgb, .20, .35, .25, 1.5, coat=1., scratch=.08); return m
gold = aged('gold', (1, .60, .17), .20, dark=.10); chased = aged('chased', (1, .56, .15), .24, dark=.08, etch=3.2); pale = aged('pale', (1, .80, .46), .17); bronze = aged('bronze', (.50, .27, .12), .32, dark=.12, hammer=11)
steel = aged('steel', (.62, .69, .80), .22, dark=.10); forged = aged('forged', (.30, .35, .44), .34, dark=.12, hammer=8); black = aged('black', (.045, .052, .075), .36, metal=.9, dark=.3, wear=3.2); mirror = aged('mirror', (.80, .87, .96), .12, dark=.3, scratch=.12)
def leather(name, rgb):
    m = Mat(name); a = m.noise(26, 5); m.set(Base_Color=m.mix(a, [v * .35 for v in rgb], [v * 1.4 for v in rgb]), Roughness=.58, Specular_IOR_Level=.35); return m.bump(m.noise(70, 3), .5, .006)
hide = leather('hide', (.20, .055, .028)); wrap = leather('wrap', (.15, .012, .022))
def wood():
    m = Mat('oak'); st = m.n('Mapping'); st.inputs['Scale'].default_value = (4, 4, 22); m.l(m.at, st.inputs[0]); g = m.noise(3, 6, .6, st.outputs[0]); m.set(Base_Color=m.ramp(g, (.3, (.05, .020, .009)), (.55, (.20, .088, .036)), (.75, (.34, .17, .075))), Roughness=.5); return m.bump(g, .5, .01)
oak = wood()
def jewel(name, rgb): m = Mat(name); lw = m.n('LayerWeight', Blend=.35); m.set(Base_Color=rgb, Roughness=.03, Coat_Weight=1., Transmission_Weight=.35, IOR=1.7, Emission_Color=m.mix(lw.outputs['Facing'], [v * .8 for v in rgb], [min(1, v + .55) for v in rgb]), Emission_Strength=.75); return m

# ---------- shapes
def add(verts, faces, m, bevel=0, smooth=True, parent=None, sub=0, sharp=.6):
    me = b.data.meshes.new('part'); me.from_pydata([tuple(map(float, v)) for v in verts], [], faces); me.validate(); o = b.data.objects.new('part', me); s.collection.objects.link(o); o.parent = parent or rig; me.materials.append(m.m)
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for f in me.polygons: f.use_smooth = smooth
    if smooth and not bevel: me.set_sharp_from_angle(angle=sharp)
    if bevel: q = o.modifiers.new('b', 'BEVEL'); q.width = bevel; q.segments = 3; q.limit_method = 'ANGLE'; q.angle_limit = .5; q.harden_normals = True
    if sub: q = o.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = sub
    return o
AX = {'x': (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))), 'y': (Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0))), 'z': (Vector((0, 0, 1)), Vector((1, 0, 0)), Vector((0, 1, 0)))}
def lathe(prof, m, axis='x', at=(0, 0, 0), n=72, turn=0, flute=None, **kw):
    """Revolve [(along, radius), …]; n=8 gives an octagon; flute(angle, along) scales the radius."""
    a, u, v = AX[axis]; at = Vector(at); V = []; F = []
    for h, r in prof:
        for i in range(n): t = tau * i / n + turn; k = r * (flute(t, h) if flute else 1); V.append(at + a * h + u * (k * cos(t)) + v * (k * sin(t)))
    for j in range(len(prof) - 1):
        for i in range(n): p, q = j * n + i, j * n + (i + 1) % n; F.append((p, q, q + n, p + n))
    if prof[0][1] > 1e-4: F.append(list(range(n)))
    if prof[-1][1] > 1e-4: F.append([(len(prof) - 1) * n + i for i in range(n)])
    return add(V, F, m, **kw)
def bead(at, r, m, sc=(1, 1, 1), parent=None, seg=20): return add([(at[0] + r * sc[0] * sin(p) * cos(t), at[1] + r * sc[1] * sin(p) * sin(t), at[2] + r * sc[2] * cos(p)) for p in [pi * i / seg for i in range(seg + 1)] for t in [tau * j / seg for j in range(seg)]], [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(seg) for j in range(seg)], m, parent=parent)
def band(x, r, wd, m, axis='x', at=(0, 0, 0), k=.3, n=72, **kw): e = wd * k; return lathe([(x - wd / 2, r - e), (x - wd / 2 + e * .3, r - e * .3), (x - wd / 2 + e, r), (x + wd / 2 - e, r), (x + wd / 2 - e * .3, r - e * .3), (x + wd / 2, r - e)], m, axis, at, n, **kw)
def tube(pts, r, m, ring=10, close=False, parent=None, fade=False):
    P = [Vector(p) for p in pts]; V = []; F = []; N = len(P); R = r if hasattr(r, '__len__') else [r] * N; up = Vector((0, -1, .01))
    for i, p in enumerate(P):
        d = (P[(i + 1) % N] - P[i - 1]) if close else (P[min(N - 1, i + 1)] - P[max(0, i - 1)]); d.normalize(); u = up - d * up.dot(d); u.normalize(); up = u; v = d.cross(u); V += [p + (u * cos(tau * j / ring) + v * sin(tau * j / ring)) * R[i] for j in range(ring)]
    for i in range(N if close else N - 1):
        for j in range(ring): a, z = i * ring, (i + 1) % N * ring; F.append((a + j, a + (j + 1) % ring, z + (j + 1) % ring, z + j))
    if not close: F += [list(range(ring)), [(N - 1) * ring + j for j in range(ring)]]
    o = add(V, F, m, parent=parent)
    if fade:
        q = o.data.attributes.new('along', 'FLOAT', 'POINT'); a, z = P[0], P[-1]
        for v in o.data.vertices: q.data[v.index].value = min(1, (v.co - a).length / (z - a).length)
    return o
def ring(r, t, m, axis='x', at=(0, 0, 0), n=72): a, u, v = AX[axis]; return tube([Vector(at) + u * (r * cos(tau * i / n)) + v * (r * sin(tau * i / n)) for i in range(n)], t, m, close=True)
def plate(pts, y, depth, m, bevel=.012, dome=0):
    """Flat relief facing the camera (-y) cut from an outline in x, z."""
    n = len(pts); V = [(x, y + depth / 2, z) for x, z in pts] + [(x, y - depth / 2, z) for x, z in pts]; return add(V, [list(range(n)), [2 * n - 1 - i for i in range(n)]] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], m, bevel=bevel)
def loft(sections, m, **kw):
    n = len(sections[0]); V = [p for q in sections for p in q]; F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(sections) - 1) for i in range(n)]; return add(V, F + [list(range(n)), [(len(sections) - 1) * n + i for i in range(n)]], m, **kw)
def gem(at, r, m, facing=(0, -1, 0), n=8, depth=.55, parent=None):
    f = Vector(facing).normalized(); u = f.orthogonal().normalized(); v = f.cross(u); at = Vector(at); V = []
    for rr, d, o in ((1, 0, 0), (.98, .16, 0), (.80, .36, .5), (.50, depth, 0)): V += [at + (u * cos(tau * (i + o) / n) + v * sin(tau * (i + o) / n)) * r * rr + f * r * d for i in range(n)]
    F = [tuple(j * n + i for i in range(n)) if j == 0 else tuple(3 * n + i for i in range(n)) for j in (0, 3)]
    for i in range(n): k = (i + 1) % n; F += [(i, k, n + k, n + i), (n + i, n + k, 2 * n + i), (2 * n + i, n + k, 2 * n + k), (2 * n + i, 2 * n + k, 3 * n + k), (2 * n + i, 3 * n + k, 3 * n + i)]
    return add(V, F, m, smooth=False, parent=parent)
def helix(r, h, w, m, turns, t0=0, axis='x', at0=0, hand=1, lift=.018, squash=.5):
    """Flat cord or strap wound round a grip."""
    a, u, v = AX[axis]; N = int(turns * 28); V = []; F = []; R = 10
    for i in range(N + 1):
        t = hand * tau * turns * i / N + t0; o = u * cos(t) + v * sin(t); c0 = a * (at0 + h * i / N) + o * r
        for j in range(R): q = tau * j / R; V.append(c0 + a * (w / 2 * cos(q)) + o * (lift * squash * 2 * sin(q)))
    return add(V, [(i * R + j, i * R + (j + 1) % R, (i + 1) * R + (j + 1) % R, (i + 1) * R + j) for i in range(N) for j in range(R)], m)
rivets = lambda x, r, n, size, m, axis='x', turn=0, sc=(1, 1, 1): [bead([[x, r * cos(t), r * sin(t)], [r * sin(t), x, r * cos(t)], [r * cos(t), r * sin(t), x]]['xyz'.index(axis)], size, m, sc, seg=12) for t in [tau * i / n + turn for i in range(n)]]

# ---------- cameras and passes
def shoot(name, i): s.render.filepath = str(out / f'{name}-{i}.png'); b.ops.render.render(write_still=True)
def clear():
    for r in (rig, still):
        for o in list(r.children): b.data.objects.remove(o, do_unlink=True)
        r.rotation_euler = (0, 0, 0)
def frame(px, py, scale, z=0, up=1.5): s.render.resolution_x, s.render.resolution_y = int(px * up), int(py * up); cam.data.ortho_scale = scale; cam.location = (0, -9, z)
JOBS = {}
def job(f): JOBS[f.__name__] = f; return f
TIERS = [((.020, .075, .36), (.03, .72, 1)), ((.46, .014, .030), (1, .30, .02)), ((.17, .022, .46), (.42, .34, 1))]
def turns(name, poses, move=lambda q: setattr(rig, 'rotation_euler', q)):
    for i in ([0, len(poses) // 2] if quick and len(poses) > 1 else range(len(poses))): move(poses[i]); shoot(name, i)

@job
def hammer():
    frame(320, 480, 4, 1); deep, hot = TIERS[0]; blue = enamel('blue', deep); glow = light('rune', hot, 4); ruby = jewel('ruby', (.75, .02, .06))
    O = lambda p, m, **k: lathe(p, m, 'x', n=8, turn=pi / 8, **k)
    O([(-.74, .50), (-.70, .54), (.70, .54), (.74, .50)], forged, bevel=.03)
    for k in (1, -1):
        O([(k * .56, .55), (k * .58, .585), (k * .68, .585), (k * .70, .55)], chased, bevel=.014); O([(k * .71, .47), (k * .72, .52), (k * .755, .52), (k * .765, .47)], glow)
        O([(k * .77, .52), (k * .82, .625), (k * .94, .655), (k * .99, .655), (k * 1.02, .61)], gold, bevel=.018); O([(k * 1.0, .60), (k * 1.03, .61), (k * 1.10, .575), (k * 1.125, .52)], steel, bevel=.014)
        O([(k * 1.10, .44), (k * 1.135, .43), (k * 1.14, .30)], forged); ring(.40, .016, gold, at=(k * 1.128, 0, 0), n=8 * 6); rivets(k * .905, .655 * .96, 8, .034, pale, turn=pi / 8)
        rivets(k * .63, .575 * .96, 16, .020, pale, turn=pi / 16)
        for a in range(5): t = pi / 2 + tau * a / 5; tube([(k * 1.142, .10 * cos(t), .10 * sin(t)), (k * 1.142, .26 * cos(t + .12), .26 * sin(t + .12)), (k * 1.142, .34 * cos(t), .34 * sin(t))], .014, glow)
    # front and rear plaques: sapphire field, raised crown, rune channel
    for y in (1, -1):
        sh = [(-.43, -.17), (-.43, .17), (-.30, .34), (.30, .34), (.43, .17), (.43, -.17), (.30, -.34), (-.30, -.34)]; q = [(x * y, z) for x, z in sh]
        plate(q, -y * .505, .09, gold, .02); plate([(x * .86, z * .84) for x, z in q], -y * .545, .05, blue, .012)
        cr = [(-.21, .13), (-.25, -.13), (-.115, -.025), (0, -.215), (.115, -.025), (.25, -.13), (.21, .13)]; plate([(x * y, -z - .02) for x, z in cr], -y * .585, .055, pale, .014); plate([(-.21 * y, -.20), (.21 * y, -.20), (.21 * y, -.155), (-.21 * y, -.155)][::1], -y * .585, .06, gold, .01)
        for x, z in ((-.25, .11), (0, .195), (.25, .11)): bead((x, -y * .60, z), .032, pale)
        gem((0, -y * .61, -.03), .05, ruby, (0, -y, 0))
        for x in (-.485, .485): tube([(x, -y * .548, -.17), (x, -y * .548, .17)], .013, glow)
    for x in (-.45, -.15, .15, .45):
        for zz in (1, -1): tube([(x - .07, -.10, zz * .500), (x, 0, zz * .500), (x - .07, .10, zz * .500)], .012, glow)
    lathe([(.50, .30), (.54, .31), (.62, .25), (.72, .215), (.86, .19), (.93, .175)], chased, 'z'); band(.93, .205, .075, pale, 'z')
    for k in (1, -1): plate([(k * .10, .9), (k * .13, 1.02), (0, 1.36), (-k * .13, 1.02), (-k * .10, .9)], k * -.145, .05, gold, .012); gem((0, -k * .172, 1.05), .045, glow, (0, -k, 0))
    lathe([(.9, .125), (1.4, .118), (1.9, .118), (2.5, .125)], black, 'z'); helix(.128, 1.14, .125, hide, 9.4, axis='z', at0=1.32, lift=.022)
    helix(.142, 1.14, .020, pale, 9.4, .9, 'z', 1.32, lift=.010)
    for z in (1.30, 2.49): band(z, .168, .075, gold, 'z'); band(z + .055, .150, .03, black, 'z')
    lathe([(2.56, .12), (2.60, .20), (2.70, .215), (2.76, .19), (2.79, .12)], chased, 'z', flute=lambda t, h: 1 + .06 * cos(8 * t)); gem((0, 0, 2.775), .115, ruby, (0, 0, 1)); rivets(2.67, .205, 8, .022, pale, 'z')
    turns('hammer', [(0, 0, math.radians(i * 4)) for i in range(15)])

def tiered(name, build, poses, **k):
    for tier, (deep, hot) in enumerate(TIERS, 1):
        if quick and tier == 3: continue
        build(enamel('en', deep), light('glow', hot, 4), hot); turns(f'{name}-{tier}', poses); clear()
@job
def swords():
    frame(400, 208, 2.5)
    def build(blue, glow, hot):
        def half(x): return .150 + .012 * sin((x + .3) * 6) * (x < .2) if x < .72 else .150 * (1 - ((x - .72) / .46) ** 1.6)
        X = list(np.linspace(-.44, .72, 26)) + list(np.linspace(.76, 1.18, 20))
        def sec(x):
            h = max(half(x), .0008); t = .040 * min(1, h / .10); g = max(0, min(1, (.70 - x) / .12)); f = .030 * g; d = t * (1 - .62 * g)
            up = [(h, 0), (h * .72, -t * .62), (f + .012, -t), (f, -d)]; return [(x, y, z) for z, y in up] + [(x, y, -z) for z, y in up[::-1]] + [(x, -y, -z) for z, y in up[1:]] + [(x, -y, z) for z, y in up[::-1][:-1]]
        loft([sec(x) for x in X], mirror, sharp=.12)
        for y in (1, -1):
            tube([(-.40, -y * .021, 0), (.63, -y * .021, 0)], .009, glow)
            for i in range(7): x = -.27 + i * .125; tube([(x, -y * .028, -.017), (x + .028 * (1 if i % 2 else -1), -y * .030, 0), (x, -y * .028, .017)], .006, glow, 6)
        # swept eagle-wing guard, every feather its own blade of gold
        for k in (1, -1):
            for j in range(6):
                u = j / 5; a = 1.12 + .60 * u; L = .47 - .040 * j - .05 * (j == 0); p0 = Vector((-.50 - .030 * j, 0, k * .055)); d = Vector((cos(a), 0, k * sin(a))); side = Vector((-d.z, 0, d.x)) * k; S = []
                for q in np.linspace(0, 1, 9): wd = .050 * (sin(pi * min(1, .28 + q * .72)) ** .7) + .002; ctr = p0 + d * (L * q) + side * (.055 * q * q); S.append([ctr + side * (wd * cos(t)) + Vector((0, (.022 - .012 * q) * sin(t) * (1 + .5 * abs(cos(t))) - (.018 * j if False else 0), 0)) for t in np.linspace(0, tau, 12, endpoint=False)])
                loft(S, chased if j % 2 else gold); tube([p0 + d * (L * q) + side * (.055 * q * q) + Vector((0, -.026 + .012 * q, 0)) for q in np.linspace(.1, .92, 8)], .007, pale, 6)
        lathe([(-.60, .095), (-.57, .125), (-.45, .115), (-.40, .075)], gold); 
        for y in (1, -1): lathe([(y * -.06, .165), (y * -.10, .17), (y * -.125, .15), (y * -.13, .12)], gold, 'y', (-.52, 0, 0)); ring(.150, .013, pale, 'y', (-.52, -y * .118, 0)); lathe([(y * -.12, .128), (y * -.15, .115), (y * -.185, .075), (y * -.20, 0)], blue, 'y', (-.52, 0, 0)); gem((-.52, -y * .165, 0), .072, glow, (0, -y, 0), 6)
        lathe([(-1.06, .058), (-.86, .066), (-.61, .060)], black); helix(.064, .43, .062, hide, 7, at0=-1.05, lift=.013); helix(.072, .43, .010, pale, 7, .9, at0=-1.05, lift=.006)
        band(-.615, .088, .035, pale); band(-1.065, .086, .035, pale); lathe([(-1.09, .06), (-1.12, .098), (-1.16, .098), (-1.19, .06)], chased); gem((-1.17, 0, 0), .062, glow, (-1, 0, 0))
    tiered('swords', build, [(i * .127 - .21, 0, 0) for i in range(10)])
@job
def cannon():
    frame(400, 208, 2.5); s.render.image_settings.color_mode = 'RGBA'
    def build(blue, glow, hot):
        lathe([(-.66, .02), (-.655, .055), (-.62, .078), (-.58, .055), (-.565, .05), (-.55, .16), (-.52, .235), (-.47, .285)], bronze); lathe([(-.47, .285), (-.40, .298), (-.05, .290), (.0, .275)], bronze); lathe([(-.02, .262), (.45, .235), (.80, .222)], bronze)
        for x, r, wd, m in ((-.46, .325, .075, gold), (-.385, .310, .03, black), (.0, .318, .07, gold), (.075, .283, .03, pale), (.44, .268, .05, gold), (.79, .262, .04, pale)): band(x, r, wd, m)
        band(-.20, .314, .23, blue, k=.12); band(-.325, .316, .018, glow); band(-.075, .316, .018, glow); rivets(-.46, .325, 14, .021, pale); rivets(0, .318, 14, .019, pale)
        # flared lion-mouth muzzle with a lit bore
        lathe([(.79, .235), (.86, .245), (.94, .30), (1.00, .335), (1.045, .330), (1.05, .285), (1.03, .215), (.95, .195), (.80, .19)], chased); lathe([(1.03, .212), (.95, .196), (.80, .19)], black, n=96); lathe([(.84, .188), (.845, .10)], black); lathe([(.842, .105), (.82, .06), (.82, 0)], glow); ring(.306, .015, pale, at=(1.048, 0, 0))
        for i in range(12): t = tau * i / 12; tube([(.13, .268 * cos(t), .268 * sin(t)), (.28, .262 * cos(t), .262 * sin(t)), (.41, .244 * cos(t), .244 * sin(t))], [.004, .021, .004], gold)
        for y in (1, -1):   # dolphins, trunnion and royal badge
            lathe([(y * -.28, .10), (y * -.36, .10), (y * -.38, .08)], gold, 'y', (-.20, 0, -.02)); lathe([(y * -.36, .072), (y * -.40, .06), (y * -.415, 0)], blue, 'y', (-.20, 0, -.02)); gem((-.20, -y * .395, -.02), .036, glow, (0, -y, 0))
            tube([(-.36, -y * .07, .29), (-.32, -y * .09, .38), (-.20, -y * .10, .40), (-.08, -y * .09, .37), (-.05, -y * .07, .29)], [.026, .030, .024, .030, .026], gold)
        lathe([(.30, .035), (.335, .05), (.36, .03)], pale, 'z', (-.47, 0, 0)); tube([(-.47, 0, .34), (-.50, .01, .41), (-.46, 0, .47)], .014, hide)
    def wheel(blue, glow, hot):
        lathe([(-.115, .335), (-.10, .355), (.10, .355), (.115, .335), (.10, .30), (-.10, .30)][:5], oak, 'y'); [None for _ in ()]
        o = rig.children[-1]; b.data.objects.remove(o, do_unlink=True)
        ring(.335, .052, oak, 'y'); band(0, .398, .13, black, 'y', k=.12, n=72); b.data.objects.remove(rig.children[-1], do_unlink=True)
        n = 72; V = []; F = []
        for r, y in ((.375, -.075), (.396, -.065), (.396, .065), (.375, .075)): V += [(r * cos(tau * i / n), y, r * sin(tau * i / n)) for i in range(n)]
        for j in range(4): F += [(j * n + i, j * n + (i + 1) % n, (j + 1) % 4 * n + (i + 1) % n, (j + 1) % 4 * n + i) for i in range(n)]
        add(V, F, steel); ring(.292, .013, gold, 'y', (0, -.05, 0)); rivets(-.075, .386, 12, .013, pale, 'y')
        for i in range(10): t = tau * i / 10; d = Vector((cos(t), 0, sin(t))); tube([d * .08, d * .14, d * .22, d * .30], [.026, .036, .025, .030], oak); bead(d * .278 + Vector((0, -.03, 0)), .022, gold)
        lathe([(.06, .12), (-.04, .135), (-.08, .128), (-.10, .095), (-.14, .085), (-.155, .06)], gold, 'y'); ring(.112, .010, pale, 'y', (0, -.088, 0)); gem((0, -.15, 0), .058, glow)
    for tier, (deep, hot) in enumerate(TIERS, 1):
        build(enamel('en', deep), light('glow', hot, 4), hot); rig.rotation_euler = (0, 0, -.37); shoot(f'barrel-{tier}', 0); clear(); wheel(enamel('en', deep), light('glow', hot, 4), hot); shoot(f'wheel-{tier}', 0); clear()
@job
def ufo():
    frame(400, 208, 2.5)
    def build(blue, glow, hot):
        hull = aged('hull', (.60, .66, .76), .22, dark=.12, scratch=.15)
        lathe([(.17, .50), (.135, .62), (.085, .82), (.04, .97), (.0, 1.005)], hull, 'z', n=144); lathe([(-.03, 1.0), (-.065, .93), (-.12, .76), (-.17, .60), (-.19, .50)], hull, 'z', n=144); lathe([(.03, .985), (.022, 1.03), (-.022, 1.03), (-.03, .985)], gold, 'z', n=144)
        lathe([(.10, .795), (.128, .70), (.148, .62)], blue, 'z', n=96); lathe([(-.115, .80), (-.158, .69), (-.18, .60)], blue, 'z', n=96)
        lathe([(.165, .56), (.215, .555), (.235, .52), (.225, .48)], chased, 'z'); ring(.575, .013, glow, 'z', (0, 0, .165)); ring(.51, .018, pale, 'z', (0, 0, .23))
        for i in range(16):
            t = tau * i / 16; u = Vector((cos(t), sin(t), 0)); tube([u * .60 + Vector((0, 0, .158)), u * .80 + Vector((0, 0, .098)), u * .975 + Vector((0, 0, .032))], .0075, black); tube([u * .60 + Vector((0, 0, -.178)), u * .95 + Vector((0, 0, -.062))], .0085, black)
        for i in range(8):
            t = tau * (i + .5) / 8; u = Vector((cos(t), sin(t), 0)); p = u * .885 + Vector((0, 0, .072)); f = (u * .28 + Vector((0, 0, 1))).normalized()
            for r, h, m in ((.082, 0, gold), (.060, .012, black)): add([p + f * h + (f.orthogonal().normalized() * cos(q) + f.cross(f.orthogonal().normalized()) * sin(q)) * r * rr + f * hh for rr, hh in ((1, -.02), (1, .012), (.86, .026)) for q in [tau * j / 24 for j in range(24)]], [(a * 24 + j, a * 24 + (j + 1) % 24, a * 24 + 24 + (j + 1) % 24, a * 24 + 24 + j) for a in range(2) for j in range(24)] + [list(range(48, 72))], m)
            bead(p + f * .022, .050, glow, (1, 1, .6)); q = u * .70 + Vector((0, 0, -.165)); lathe([(.02, .075), (-.03, .07), (-.045, .052)], gold, 'z', q); bead(q + Vector((0, 0, -.035)), .046, glow, (1, 1, .8))
            u2 = Vector((cos(tau * i / 8), sin(tau * i / 8), 0)); bead(u2 * .40 + Vector((0, 0, .26)), .020, pale)
        for i in range(48): t = tau * i / 48; bead((1.028 * cos(t), 1.028 * sin(t), 0), .015, glow if i % 2 else pale, seg=8)
        lathe([(-.18, .52), (-.215, .50), (-.235, .42), (-.225, .36)], chased, 'z'); lathe([(-.20, .38), (-.25, .33), (-.26, .26), (-.245, .22)], black, 'z', flute=lambda t, h: 1 + .04 * cos(24 * t)); ring(.30, .020, glow, 'z', (0, 0, -.262)); lathe([(-.23, .22), (-.285, .17), (-.31, .09), (-.315, 0)], glow, 'z')
        # glass canopy with its pilot
        glass = Mat('glass'); lw = glass.n('LayerWeight', Blend=.30); tr = glass.n('BsdfTransparent'); tr.inputs[0].default_value = (.82, .94, 1, 1); gl = glass.n('BsdfGlossy'); gl.inputs['Roughness'].default_value = .03; mx = glass.n('MixShader'); f = glass.math('ADD', glass.math('MULTIPLY', lw.outputs['Facing'], .75), .10, True); glass.l(f, mx.inputs[0]); glass.l(tr.outputs[0], mx.inputs[1]); glass.l(gl.outputs[0], mx.inputs[2]); glass.l(mx.outputs[0], glass.t.nodes['Material Output'].inputs[0])
        lathe([(.22 + .36 * sin(a), .485 * cos(a)) for a in np.linspace(0, pi / 2, 20)], glass, 'z')
        skin = Mat('skin'); skin.set(Base_Color=(.20, .62, .16), Roughness=.32, Coat_Weight=.6, Subsurface_Weight=.25); eye = Mat('eye'); eye.set(Base_Color=(.004, .004, .012), Roughness=.04, Coat_Weight=1.)
        bead((0, 0, .36), .165, skin, (1.06, .94, .84), still); bead((0, 0, .245), .10, skin, (1.1, .9, .9), still)
        for k in (1, -1): bead((k * .070, -.125, .355), .062, eye, (.72, .55, 1.08), still).rotation_euler = (0, 0, 0); bead((k * .052, -.166, .388), .013, light('spark', (1, 1, 1), 5), parent=still); tube([(k * .07, 0, .48), (k * .09, 0, .53)], [.012, .010], skin, parent=still); bead((k * .092, 0, .54), .022, glow, parent=still)
        tube([(-.030, -.158, .302), (0, -.163, .294), (.030, -.158, .302)], .006, eye, parent=still)
    def move(q): rig.rotation_euler = q; still.rotation_euler = (q[0], 0, 0)
    for tier, (deep, hot) in enumerate(TIERS, 1):
        if quick and tier == 2: continue
        build(enamel('en', deep), light('glow', hot, 3.2), hot); turns(f'ufo-{tier}', [(-.23, 0, tau * i / 80) for i in range(10)], move); clear()
@job
def katana():
    frame(360, 240, 4.52, up=2)
    m = Mat('blade'); sp = m.n('SeparateXYZ'); m.l(m.n('UVMap').outputs[0] if False else m.at, sp.inputs[0]); at = m.n('Attribute', attribute_name='edge').outputs['Fac']; wob = m.noise(5.5, 3); wave = m.math('ADD', at, m.math('MULTIPLY', m.math('SUBTRACT', wob, .5), .34)); grain = m.noise(16, 6)
    m.set(Base_Color=m.ramp(wave, (.44, (.34, .39, .50)), (.50, (.93, .96, 1)), (.62, (.78, .84, .93))), Metallic=1., Roughness=m.ramp(wave, (.42, .13), (.52, .34), (.70, .16))); m.bump(grain, .05, .003)
    mid = lambda x: (lambda i: .001 * i * i - .006 * i)((x + .81) / .133)
    X = list(np.linspace(-.80, 1.74, 60)) + list(np.linspace(1.76, 2.02, 16)); S = []; E = []
    for x in X:
        z = mid(x); k = max(0, (x - 1.74) / .28); top = z + .100 - .018 * (x + .8) / 2.8 + .02 * k; bot = z - .112 + .020 * (x + .8) / 2.8 + (.19 * k ** 1.7); bot = min(bot, top - .002); ridge = top - (top - bot) * .34; th = .034 * min(1, (top - bot) / .12)
        S.append([(x, 0, bot), (x, -th, ridge), (x, -th * .72, top), (x, th * .72, top), (x, th, ridge)]); E += [1, 0, 0, 0, 0]
    o = loft(S, m, sharp=.10); me = o.data; at = me.attributes.new('edge', 'FLOAT', 'POINT')
    lo = {}; 
    for v in me.vertices: x = v.co.x; k = min(range(len(X)), key=lambda i: abs(X[i] - x)); bot, ridge = S[k][0][2], S[k][1][2]; at.data[v.index].value = max(0, min(1, (ridge - v.co.z) / max(1e-4, ridge - bot)))
    glow = light('soul', (1, .16, .20), 2.6)
    for y in (1, -1): tube([(x, -y * .031, mid(x) + .070 - .012 * (x + .8) / 2.8) for x in np.linspace(-.66, 1.45, 30)], .0085, glow, 8)
    lathe([(-.80, .10), (-.79, .125), (-.66, .118), (-.65, .10)], gold, flute=lambda t, h: 1 - .42 * abs(cos(t)))
    # openwork iron and gold guard, silk-wrapped grip over ray skin
    lathe([(-.905, .30), (-.90, .315), (-.85, .315), (-.845, .30)], black, flute=lambda t, h: 1 + .06 * cos(4 * t)); ring(.312, .020, gold, at=(-.875, 0, 0)); [bead((-.875, .22 * cos(t), .22 * sin(t)), .055, chased, (.72, 1, 1)) for t in [tau * i / 8 for i in range(8)]]
    band(-.93, .15, .035, gold); band(-.825, .15, .03, gold)
    ray = aged('ray', (.88, .83, .72), .45, metal=0., dark=.35, hammer=34); red = leather('silk', (.42, .012, .030)); flat = lambda t, h: 1 - .22 * abs(cos(t)); lathe([(-1.98, .112), (-1.7, .104), (-1.2, .106), (-.94, .118)], ray, flute=flat)
    for k in (1, -1):
        for off in (0, pi): helix(.110, 1.0, .078, red, 4.5, off, at0=-1.965, hand=k, lift=.013)
    band(-1.0, .138, .07, gold); lathe([(-1.95, .135), (-2.02, .145), (-2.07, .125), (-2.09, .06)], chased, flute=flat); ring(.142, .010, pale, at=(-1.955, 0, 0)); [bead((-1.47 + .05 * i, -.128, .02 * (i - 1)), .028, gold, (1.2, .5, .8)) for i in range(3)]
    tube([(-2.02, -.05, -.10), (-2.06, -.06, -.20), (-2.03, -.05, -.30)], .014, red)
    turns('katana', [(.36 * cos(tau * i / 8), 0, -.14) for i in range(8)])
@job
def ice():
    frame(360, 240, 2.23); m = Mat('ice'); lw = m.n('LayerWeight', Blend=.42); cl = m.noise(3.4, 7, .62); v = m.n('TexVoronoi', Scale=4.2, feature='DISTANCE_TO_EDGE'); m.l(m.at, v.inputs['Vector']); crack = m.ramp(v.outputs['Distance'], (0., 1.), (.035, 0.)); body = m.ramp(cl, (.32, (.010, .09, .40)), (.50, (.06, .42, .85)), (.70, (.70, .95, 1)))
    m.set(Base_Color=m.mix(m.math('MULTIPLY', crack, .7), body, (1, 1, 1)), Roughness=m.ramp(cl, (.35, .05), (.8, .30)), Coat_Weight=1., Coat_Roughness=.03, IOR=1.31, Transmission_Weight=.45, Emission_Color=m.mix(lw.outputs['Facing'], (.01, .10, .42), (.55, .92, 1)), Emission_Strength=.34); m.bump(m.noise(6, 5), .28, .02)
    core = light('core', (.35, .90, 1), 3.4); frost = Mat('frost'); frost.set(Base_Color=(.88, .97, 1), Roughness=.75, Emission_Color=(.5, .8, 1), Emission_Strength=.25); frost.bump(frost.noise(50, 4), .9, .01)
    def shard(p0, p1, r, m, n=6, at=.30, tail=.10, turn=0):
        p0, p1 = Vector(p0), Vector(p1); d = (p1 - p0); L = d.length; d.normalize(); u = d.orthogonal().normalized(); w2 = d.cross(u); V = []; J = [1, .84, 1.06, .90, 1.10, .86]
        for q, k in ((0, tail), (at * .55, .74), (at, 1), (at + .16, .93), (.80, .42)): V += [p0 + d * (L * q) + (u * cos(tau * i / n + turn) + w2 * sin(tau * i / n + turn)) * (r * k * (J[i % 6] if n == 6 and L < 1.5 else 1)) for i in range(n)]
        V.append(p1); F = [tuple(range(n))] + [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(4) for i in range(n)] + [(4 * n + i, 4 * n + (i + 1) % n, 5 * n) for i in range(n)]; return add(V, F, m, smooth=False, bevel=.008 if r > .1 else 0)
    shard((-.80, 0, 0), (1.04, 0, 0), .225, m, turn=.2); shard((-.7, 0, 0), (.9, 0, 0), .07, core)
    for i in range(6):
        t = tau * i / 6 + .5; o = Vector((0, cos(t), sin(t))); o2 = Vector((0, cos(t + tau / 12), sin(t + tau / 12))); shard(Vector((-.62, 0, 0)) + o * .05, Vector((-.02, 0, 0)) + o * .33, .082, m); shard(Vector((-.72, 0, 0)) + o2 * .05, Vector((-.34, 0, 0)) + o2 * .36, .062, m); shard(Vector((-.70, 0, 0)) + o * .03, Vector((-1.05, 0, 0)) + o * .20, .058, m)
        bead(Vector((-.60, 0, 0)) + o2 * .12, .06, frost, (1.3, 1, 1), seg=12)
    turns('ice', [(tau * i / 48, 0, 0) for i in range(8)])
def rock(r, seed, m, lumps=.30, craters=9, depth=.10):
    import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1); me = b.data.meshes.new('rock'); bm.to_mesh(me); bm.free(); rnd = random.Random(seed); C = [(Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(), rnd.uniform(.20, .44)) for _ in range(craters)]; off = Vector((seed * 3.1, 1.7, 4.4)); hot = me.attributes.new('hot', 'FLOAT', 'POINT')
    for v in me.vertices:
        n = v.co.normalized(); warp = n + .22 * mn.noise_vector(n * 1.7 + off); d, p = mn.voronoi(warp * 2.1 + off); e = d[1] - d[0]; k = 1 + lumps * mn.noise(n * 1.15 + off) + .10 * mn.fractal(n * 3 + off, 1, 2, 5) + .025 * mn.fractal(n * 11 + off, 1, 2, 4)
        for c0, rad in C: q = (n - c0).length / rad; k += depth * (-.9 * (1 - q * q) if q < 1 else .55 * math.exp(-((q - 1) / .16) ** 2)) if q < 1.6 else 0
        crack = math.exp(-(e / .055) ** 2); k -= .085 * crack + .10 * max(0, .13 - e); hot.data[v.index].value = max(0, min(1, math.exp(-(e / .075) ** 2) * (.72 + .8 * mn.noise(n * 2.3 + off * 2)))); v.co = n * r * k
    o = b.data.objects.new('rock', me); s.collection.objects.link(o); o.parent = rig; me.materials.append(m.m)
    for f in me.polygons: f.use_smooth = True
    return o
@job
def meteors():
    frame(360, 240, 3.36); m = Mat('lava'); h = m.n('Attribute', attribute_name='hot').outputs['Fac']; g = m.noise(7, 8, .65); ao = m.n('AmbientOcclusion', samples=6, Distance=.3).outputs['AO']
    m.set(Base_Color=m.mix(ao, (.012, .006, .006), m.ramp(g, (.3, (.045, .032, .032)), (.6, (.16, .11, .095)), (.8, (.30, .20, .16)))), Roughness=.78, Emission_Color=m.ramp(h, (.12, (.45, .015, 0.)), (.45, (1, .16, .008)), (.95, (1, .72, .24))), Emission_Strength=m.math('MULTIPLY', m.math('POWER', h, 1.5), 7)); m.bump(g, .9, .035)
    rock(.84, 7, m); turns('meteors', [(tau * i / 8, .18, .33) for i in range(8)])
@job
def comet():
    # A small furious star: boiling plasma, dark spots and licking flame. Noise travels a circle so frame 8 meets frame 0.
    frame(360, 240, 3.42); mats = []
    def plasma(name, scale, lo, power, edge):
        m = Mat(name); mp = m.n('Mapping'); m.l(m.at, mp.inputs[0]); mats.append(mp.inputs['Location']); a = m.noise(scale, 8, .62, mp.outputs[0]); v = m.n('TexVoronoi', Scale=scale * 1.7, feature='F1'); m.l(mp.outputs[0], v.inputs['Vector']); f = m.math('SUBTRACT', m.math('MULTIPLY', a, 1.5), m.math('MULTIPLY', v.outputs['Distance'], .45)); m.set(Base_Color=(0, 0, 0), Emission_Color=m.ramp(f, (lo, (.60, .025, .0)), (lo + .14, (1, .20, .01)), (lo + .30, (1, .58, .08)), (lo + .46, (1, .95, .62))), Emission_Strength=power)
        if edge: lw = m.n('LayerWeight', Blend=.5); sz = m.n('SeparateXYZ'); m.l(m.n('TexCoord').outputs['Generated'], sz.inputs[0]); k = m.math('SUBTRACT', 1, m.n('Attribute', attribute_name='along').outputs['Fac'], True); m.set(Alpha=m.math('MULTIPLY', m.math('MULTIPLY', m.math('POWER', m.math('SUBTRACT', 1, lw.outputs['Facing']), 1.6), m.math('POWER', k, 1.15)), m.math('ADD', a, .62), True))
        return m
    core = plasma('core', 2.3, .20, 1.25, False); flame = plasma('flame', 1.9, .10, 1.2, True); rock(.60, 4, core, .10, 0); rnd = random.Random(5)
    for i in range(90):
        d = Vector((rnd.gauss(0, 1), rnd.gauss(0, .8), rnd.gauss(0, 1))).normalized(); t = Vector((0, 1, 0)).cross(d).normalized(); L = rnd.uniform(.26, .58); tube([d * .50 + (d * (L * q) + t * (.16 * sin(q * 4 + i) * q)) for q in np.linspace(0, 1, 9)], [.20 * (1 - q) ** .7 * (.7 + q) + .001 for q in np.linspace(0, 1, 9)], flame, 12, fade=True)
    def move(a):
        for q in mats: q.default_value = (.26 * cos(a), .1 * sin(a), .26 * sin(a))
        rig.rotation_euler = (.16 * cos(a), .13 * sin(a), 0)
    turns('comet', [tau * i / 8 for i in range(8)], move)
@job
def cards():
    frame(360, 240, 3.24); red = jewel('ruby', (.80, .015, .06)); blue = jewel('sapphire', (.03, .16, .85)); velvet = Mat('velvet'); velvet.set(Base_Color=(.20, .006, .05), Roughness=.9, Sheen_Weight=1.); velvet.bump(velvet.noise(20, 3), .4, .02)
    rad = lambda h: .72 + .16 * max(0, h + .45); n = 192; V = []; F = []; H = 9
    def rim(t): k = (t * 12 / tau) % 1; tall = 1 if int(t * 12 / tau) % 2 == 0 else .52; p = 1 - abs(2 * k - 1); return -.18 + (.62 * tall) * p ** 1.7
    for side in (0, 1):
        for j in range(H):
            for i in range(n): t = tau * i / n; h = -.46 + (rim(t) + .46) * j / (H - 1); r = rad(h) - .035 * side; V.append((r * cos(t), r * sin(t), h))
    for side in (0, 1): F += [(side * H * n + j * n + i, side * H * n + j * n + (i + 1) % n, side * H * n + (j + 1) * n + (i + 1) % n, side * H * n + (j + 1) * n + i) for j in range(H - 1) for i in range(n)]
    top = (H - 1) * n; F += [(top + i, top + (i + 1) % n, H * n + top + (i + 1) % n, H * n + top + i) for i in range(n)]; add(V, F, chased, sharp=.5)
    tube([(rad(rim(t)) * cos(t), rad(rim(t)) * sin(t), rim(t)) for t in [tau * i / 384 for i in range(384)]], .018, pale, 8, True)
    lathe([(-.62, .70), (-.61, .755), (-.55, .775), (-.49, .755), (-.47, .735)], gold, 'z', n=96); lathe([(-.33, .735), (-.32, .785), (-.27, .79), (-.25, .755)], gold, 'z', n=96); [bead((.79 * cos(t), .79 * sin(t), -.55), .030, pale, seg=10) for t in [tau * i / 48 for i in range(48)]]
    lathe([(-.50, .68), (-.10, .64), (.16, .44), (.22, .16), (.16, 0)], velvet, 'z', flute=lambda t, h: 1 + .05 * cos(12 * t))
    for i in range(12):
        t = tau * i / 12; u = Vector((cos(t), sin(t), 0)); gem(u * .755 + Vector((0, 0, -.40)), .082 if i % 2 else .068, red if i % 2 else blue, u); ring_at = u * .762 + Vector((0, 0, -.40)); a = u.cross(Vector((0, 0, 1))); tube([ring_at + (a * cos(q) + Vector((0, 0, 1)) * sin(q)) * (.094 if i % 2 else .080) for q in [tau * k / 24 for k in range(24)]], .014, pale, 8, True)
        t = tau * (i + .5) / 12; h = rim(t) + .055; u = Vector((cos(t), sin(t), 0)); r = rad(h); bead(u * r + Vector((0, 0, h)), .062 if i % 2 == 0 else .045, pale)
        if i % 2 == 0: gem(u * (rad(.02) + .008) + Vector((0, 0, .04)), .058, red, u + Vector((0, 0, -.15)), 6); bead(u * r + Vector((0, 0, h + .075)), .030, gold)
    turns('cards', [(.169, .069 * sin(tau * i / 8), tau * i / 48) for i in range(8)])
@job
def ninja():
    frame(360, 240, 3.19); glow = light('star', (.60, .36, 1), 3); night = aged('night', (.10, .08, .22), .28, metal=.8, dark=.3, wear=2.4, etch=2.2)
    for j in range(4):
        q = -j * pi / 2; R = lambda x, y, z: (x * cos(q) - z * sin(q), y, x * sin(q) + z * cos(q)); out_ = [(-.11, .16), (-.235, .41), (-.41, .52), (-.10, .80), (.085, 1.0), (.115, .62), (.30, .36), (.16, .11)]; mid_ = [(x * .62 - .01, z * .72 + .09) for x, z in out_]; n = len(out_)
        for y in (1, -1): add([R(x, 0, z) for x, z in out_] + [R(x, -y * .062, z) for x, z in mid_], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))], mirror, smooth=False); add([R(x * .60 - .012, -y * .070, z * .66 + .14) for x, z in out_] + [R(x * .52 - .012, -y * .078, z * .58 + .18) for x, z in out_], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))], night, smooth=False)
        for y in (1, -1): tube([R(-.05, -y * .082, .34), R(-.02, -y * .082, .52), R(.02, -y * .080, .70)], [.018, .013, .004], glow, 8)
    for y in (1, -1): lathe([(0, .30), (-y * .07, .30), (-y * .095, .27), (-y * .095, .19), (-y * .06, .17)], chased, 'y'); ring(.285, .017, pale, 'y', (0, -y * .08, 0)); ring(.18, .015, glow, 'y', (0, -y * .085, 0)); rivets(-y * .10, .232, 8, .020, pale, 'y')
    turns('ninja', [(.24, pi * i / 14, 0) for i in range(8)])
for name in chosen or JOBS: clear(); JOBS[name]()
