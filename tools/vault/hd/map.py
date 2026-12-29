# The HD map: same floor plan and collisions as public/vault/map.js, modelled in finer stone and lit offline.
# python map.py AREA OUT preview|bake [samples]     AREA: court verdant astral glacier inferno
# OUT needs map.json (positions dumped from map.js). Needs the `bpy` and `pillow` wheels.
import ast, sys, os
AREA, OUT_, MODE_, SPP_ = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 16
FILE = AREA; MARK = AREA.endswith('-mark'); AREA = AREA.removesuffix('-mark')      # a garden, or the landmark at the back of it
HD = os.path.dirname(os.path.abspath(__file__)); TRIAL = os.path.join(HD, '../trial'); MODE = 'bake'; __file__ = os.path.join(TRIAL, 'island.py'); sys.argv = ['x', OUT_, 'bake', str(SPP_)]
src = ast.parse(open(__file__).read()); keep = {'OUT', 'HERE', 'COL',  'M', 'tint', 'solid', 'MATS', 'OBJ', 'LIME', 'stone', 'gold', 'bark', 'turf', 'gem', 'RNG', 'S', 'turned', 'TIPS', 'T0'}
def wanted(n):
    if isinstance(n, (ast.Import, ast.ImportFrom, ast.FunctionDef, ast.ClassDef)): return True
    if isinstance(n, ast.Assign): t = n.targets[0]; t = t.elts[0] if isinstance(t, ast.Tuple) else t; return isinstance(t, ast.Name) and t.id in keep
    return isinstance(n, ast.Expr) and any(k in ast.unparse(n) for k in ('read_factory_settings', "exec(open(os.path.join(HERE, '../../last-train/cabin.py'))", 'random.seed'))
exec(compile(ast.Module([n for n in src.body if wanted(n)], []), 'island.py', 'exec')); TIPS = []; MODE = MODE_; SPP = SPP_; GROUP = globals().get('GROUP', {})
GAME = json.load(open(f'{OUT}/map.json')); random.seed(sum(map(ord, FILE))); RNG = np.random.default_rng(sum(map(ord, AREA)))
SUN = Vector((-.55, -.67, .50)).normalized(); COURT = AREA in ('court', 'vault'); ICE = AREA == 'glacier'; FIRE = AREA == 'inferno'
LEVEL = GAME['levels']; far_from = lambda x, y, pts, d: all(math.hypot(x - p['x'], y + p['z']) > d for p in pts)
TONES = {'court': [LIME, LIME, WARM, DUSK], 'vault': [LIME, LIME, WARM], 'verdant': [LIME, WARM, 0xd9dcc0, LIME], 'astral': [LIME, 0xdccbe9, DUSK, 0xf0dcea], 'glacier': [0xdfeaf4, 0xbfd3e6, 0xa9bfd8, 0xeef6fb], 'inferno': [0x6a565c, 0x584a54, 0x7d6058, 0x8c6b5a]}[AREA]
PALE = {'inferno': 0x76616a, 'glacier': 0xd3e2f0}.get(AREA, LIME); ACCENT = {'inferno': 0x8f2f1c, 'verdant': 0x1f7a68, 'astral': 0x5a3a9c}.get(AREA, LAPIS); CRAG = {'inferno': 0x4a3d47, 'glacier': 0x8ba4c4, 'verdant': 0x8f9088}.get(AREA, ROCK)
tone = lambda: col(random.choice(TONES)); pale = lambda: col(PALE); tint[0] = PALE
# Small turned pieces need far fewer sides than they have pixels.
_lathe, _tube = lathe, tube
def lathe(m, x, y, z, prof, n=16, *k, **q): big = max(p[0] for p in prof); return _lathe(m, x, y, z, prof, min(n, 8 if big < .13 else 9 if big < .30 else 12 if big < .7 else n), *k, **q)
def tube(m, pts, rad, n=8, *k, **q): return _tube(m, pts, rad, min(n, 5 if max(rad) < .16 else n), *k, **q)
def plane(m, x, y): v = M[0].inverted() @ Vector((x, y, 0)); return v.x, v.y
def disc(r0, r1, z, tiles, m=None, wob=.012, h=.14, off=0, ok=None, seg=2, gap=.018):
    n = max(6, round(tau * (r0 + r1) / 2 / tiles))
    for k in range(n):
        a0, a1 = (k + off) * tau / n, (k + 1 + off) * tau / n; am = (a0 + a1) / 2; rm = (r0 + r1) / 2; p = M[0] @ Vector((rm * cos(am), rm * sin(am), 0))
        if ok and not ok(p.x, p.y): continue
        with tone(): slab(r0, r1, a0, a1, z - h, z + random.uniform(-wob, wob * .4), m, jit=wob * .4, seg=seg, gap=gap)
def steps(r, n, run, rise, piece=1.35):        # round flight, exactly on the game's treads
    for i in range(n):
        q = r - i * run; k = max(10, round(tau * q / piece)); off = random.random()
        for j in range(k):
            with tone(): slab(q - run - .22, q, (j + off) * tau / k, (j + 1 + off) * tau / k, i * rise - .12, (i + 1) * rise, gap=.007, b=.024, jit=0, seg=3)
    return r - n * run + run, n * rise
def emblem(r, z, glow=True):
    with col(ACCENT): 
        for k in range(12): slab(.02, r, k * tau / 12, (k + 1) * tau / 12, z - .1, z + .004, gap=.006, b=.008, jit=0, seg=3)
    hoop(r + .03, z - .02, .09, .032); hoop(r * .62, z - .01, .05, .018)
    for k in range(8):
        a = k * tau / 8
        with at(0, 0, z, a): prism(gold, [(-.10 if k % 2 else -.15, r * .18), (.10 if k % 2 else .15, r * .18), (0, r * (.78 if k % 2 else .97))], -.02, .012, .004)
def urn(x, y, z, s=1): lathe(gold, x, y, z, [(.05 * s, 0), (.17 * s, .02 * s), (.13 * s, .07 * s), (.10 * s, .12 * s), (.20 * s, .22 * s), (.26 * s, .36 * s), (.22 * s, .50 * s), (.10 * s, .60 * s), (.03 * s, .70 * s), (.012 * s, .82 * s)], 16)
def orb(x, y, z, s=1): lathe(gold, x, y, z, [(.12 * s, 0), (.07 * s, .06 * s), (.155 * s, .15 * s), (.165 * s, .25 * s), (.10 * s, .35 * s), (.01, .40 * s)], 9)
def rail(L, holes=.05):        # one balustrade panel, centred on x
    box(stone, 0, 0, .08, L, .40, .26, .03, seg=1); box(stone, 0, 0, .90, L, .42, .15, .04, seg=1); n = max(2, round(L / .42))
    for k in range(n):
        if random.random() > holes: lathe(stone, (k + .5) * L / n - L / 2, 0, .2, [(.09, 0), (.05, .1), (.10, .27), (.045, .5), (.09, .63)], 7)
def post_(s=1, top=True): box(stone, 0, 0, .10, .62, .62, .30, .04, seg=1); box(stone, 0, 0, .58, .46, .46, .72, .03, seg=1); box(stone, 0, 0, 1.0, .62, .62, .14, .04, seg=1); top and orb(0, 0, 1.06, 1.15)
def fence(r, a0, a1, gap=lambda a: False, holes=.05, step=2.0, z=0):
    n = max(1, round(radians(a1 - a0) * r / step)); L = 2 * r * sin(radians(a1 - a0) / n / 2)
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        with ring(a, r, z): post_(top=i % 2 == 0)
        if i < n and not gap(a):
            with ring(a + (a1 - a0) / n / 2, r * cos(radians(a1 - a0) / n / 2), z): rail(L - .46, holes)
def lantern(h=1.6, c=0xffb45a, s=1):
    lathe(stone, 0, 0, 0, [(.22 * s, 0), (.22 * s, .10), (.12 * s, .16), (.09 * s, .3), (.07 * s, h - .3), (.13 * s, h - .1), (.16 * s, h)], 10); w = .13 * s
    for q in (-1, 1):
        for v in (-1, 1): box(gold, q * w, v * w, h + .20 * s, .03, .03, .40 * s, .006, seg=1)
    with col(c): box(gem, 0, 0, h + .19 * s, .17 * s, .17 * s, .32 * s, .04, seg=1)
    lathe(gold, 0, 0, h + .39 * s, [(.24 * s, 0), (.25 * s, .03), (.13 * s, .12 * s), (.04 * s, .2 * s), (.05 * s, .24 * s), (.01, .32 * s)], 4, smooth=False)
def grid(R, height_, m, step=.55, inner=0):     # soft ground that follows a height function
    bm = bmesh.new(); rows = []; n = max(40, round(tau * R / 1.1))
    for r in np.linspace(max(inner, .05), R, max(6, round((R - inner) / step))): rows.append([bm.verts.new((r * cos(k * tau / n), r * sin(k * tau / n), height_(r * cos(k * tau / n), r * sin(k * tau / n)))) for k in range(n)])
    for a, b in zip(rows, rows[1:]):
        for k in range(n): bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n]))
    with col(0xffffff): return new(bm, m, True)
def crag(R, depth, seed, top=-.42):
    bm = bmesh.new(); rows = []; n = max(48, round(R * 4.5)); prof = ((1, 0), (1.02, .035), (.965, .13), (.90, .22), (.74, .38), (.53, .58), (.30, .80), (.05, 1))
    for i, (q, t) in enumerate(prof):
        row = []
        for k in range(n):
            a = k * tau / n; v = Vector((cos(a) * R * .28 + seed, sin(a) * R * .28, t * 4)); w = R * q * (1 if i == 0 else 1 + .09 * mnoise.noise(v) + .045 * mnoise.noise(v * 2.7)); row.append(bm.verts.new((w * cos(a), w * sin(a), top - depth * t + (depth * .035 * mnoise.noise(v * 1.7) if i > 1 else 0))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for k in range(n): bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n]))
    bmesh.ops.triangulate(bm, faces=bm.faces)
    with col(CRAG): return new(bm, stone)
CROWNS = []; LEAF_KIND = {'astral': 'blossom', 'inferno': 'maple'}.get(AREA, 'leaf')
def tree(x, y, s=1, cards=9):
    global TIPS
    TIPS = []; z = 0; pts = [Vector((x, y, -.1)) + Vector(v) * s for v in ((0, 0, 0), (.01, 0, .22), (.08, -.04, .75), (.2, -.06, 1.35), (.24, -.12, 1.95), (.2, -.1, 2.4))]; tube(bark, pts, [.50 * s, .33 * s, .25 * s, .22 * s, .20 * s, .18 * s], 11, .3)
    ph = random.random() * tau
    for j in range(4): a = ph + j * tau / 4 + random.gauss(0, .2); limb(pts[-1 - (j % 2)], Vector((cos(a) * .9, sin(a) * .9, .72)), .125 * s, 1.45 * s, 1)
    for j in range(5):
        a = ph + j * tau / 5; tube(bark, [Vector((x + cos(a + .3 * t) * (.22 + .62 * t) * s, y + sin(a + .3 * t) * (.22 + .62 * t) * s, .26 * s * (1 - t) ** 2 - .05 * t)) for t in (0, .33, .66, 1)], [.15 * s, .11 * s, .07 * s, .03 * s], 6, .2)
    C = Vector((x, y, 0)) + Vector((.2, -.1, 3.3)) * s
    for t in TIPS:
        for _ in range(cards):
            p = t + Vector((RNG.normal(0, .42), RNG.normal(0, .42), RNG.normal(.18, .30))) * s; p = M[0] @ p; c = M[0] @ C; o = Vector((p.x - c.x, p.y - c.y, (p.z - c.z) * 1.4 + .5)).normalized(); CROWNS.append((p, o, s))
def gems_(x, y, s, n, tones, z=0):
    for i in range(n): a = i * 2.4 + x; d = .26 * s * i ** .6; shard(x + cos(a) * d, y + sin(a) * d, z, s * (.30 - .02 * i), s * (1.9 - .2 * i) * random.uniform(.85, 1.1), .10 + .08 * i, a + pi / 2, random.choice(tones))
GEM = {'verdant': [0x46d79a, 0x5fe6b0, 0x36b58f], 'glacier': [0x7fd0ff, 0xa8e4ff, 0x5fb2f2], 'inferno': [0xff7a2e, 0xff9a3c, 0xf05a24]}.get(AREA, [0x9a5cf5, 0xb06cf7, 0x8468f2, 0xc47cf5])
def basalt(x, y, r, n, hmax):        # leaning hexagonal columns
    for i in range(n):
        a = i * 2.4; d = r * (i / n) ** .5; w = random.uniform(.24, .36); h = hmax * (1 - .65 * d / r) * random.uniform(.75, 1.1)
        with at(x + cos(a) * d, y + sin(a) * d, -.3, random.random(), tilt=('X', random.uniform(-.06, .06))): prism(stone, [(w * cos(k * pi / 3), w * sin(k * pi / 3)) for k in range(6)], 0, h + .3, .03, jit=.03)
def ruin(a, r, z=0, h=3.6, span=3.9, broken=False, frieze=True):   # a free-standing arch seen from the plaza
    with ring(a, r, z):
        for s in (-1, 1):
            with at(s * span / 2, 0): column(h=h, r=.34, broken=(h * random.uniform(.35, .75) if broken and s > 0 else 0), seg=14)
        if not broken:
            with at(0, 0, h - .02): arch(span / 2 - .42, .82, depth=.7, thick=.44, w=span / 2 + .5, top=.24, n=9); cornice(span + .96, (span / 2 + .02) * .82 + .24, d=.74, frieze=frieze, gaps=.05)
exec(open(os.path.join(HD, AREA + '.py' if COURT else 'marks.py' if MARK else 'garden.py')).read())
print('MODEL', FILE, len(OBJ), 'parts', sum(len(o.data.polygons) for o in OBJ), 'faces', len(CROWNS), 'leaves', round(time.time() - T0), 's', flush=True)
exec(open(os.path.join(HD, 'bake.py')).read())
