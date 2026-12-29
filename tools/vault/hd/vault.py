# The great vault at the north of the plaza, on the footprint of tools/vault/kingdom.py so nothing about play changes.
# Local axes: x right, -y towards the plaza, z up; the origin is where the game puts the old model.
# The three turning layers of the lock keep their own materials ("dial_gold" and so on): the game spins them.
enamel = mat('enamel', .3, .5); cloth = mat('cloth', .9); BLOCK = [0xf3e7d2, 0xecdcc2, 0xf7eedd, 0xe3d3c0]; TEAL, WINE, BRONZE, IRON, GLOW_ = 0x0f5c66, 0x5e1a22, 0x8a4722, 0x2c2a38, 0xffb045
M[0] = Matrix.Translation((0, 34.5, 2.15)); block = lambda: col(random.choice(BLOCK)); front = lambda x, y, z: at(x, y, z, tilt=('X', pi / 2))      # inside `front`: y is up, z comes towards the plaza
def turn(m, prof, seg=96, smooth=True):         # an open turned ring, profile as (radius, depth)
    bm = bmesh.new(); rows = [[bm.verts.new((r * cos(k * tau / seg), r * sin(k * tau / seg), z)) for k in range(seg)] for r, z in prof]
    for a, b in zip(rows, rows[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); f = max(bm.faces, key=lambda f: f.calc_center_median().z)
    if f.normal.z < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return new(bm, m, smooth)
def rolled(r, w, z0, z1, n=5): return [(r + w / 2 * cos(pi * t / n), z0 + (z1 - z0) * sin(pi * t / n)) for t in range(n + 1)]     # half-round moulding
def shave(o, d):         # keep only what faces `d`: the sides and backs of stones in a wall are never seen
    d = (M[0].to_3x3() @ Vector(d)).normalized(); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.dot(d) < .2], context='FACES'); bm.to_mesh(o.data); bm.free(); return o
def lathe(m, x, y, z, prof, n=16, *k, **q): big = max(p[0] for p in prof); return turned(m, x, y, z, prof, min(n, 6 if big < .10 else 8 if big < .30 else 12 if big < .6 else n), *k, **q)
def orb(x, y, z, s=1): lathe(gold, x, y, z, [(.12 * s, 0), (.07 * s, .06 * s), (.155 * s, .16 * s), (.16 * s, .25 * s), (.10 * s, .35 * s), (.01, .40 * s)], 9)
def stud(x, y, z, r, m=None): lathe(m or gold, x, y, z, [(r, 0), (r * .85, r * .48), (r * .30, r * .80)], 7 if r < .12 else 10)
def wall(x0, x1, z0, z1, y, d, skip=lambda x, z: False, h=.72, bw=1.35):         # coursed stone facing the plaza
    n = max(1, round((z1 - z0) / h)); h = (z1 - z0) / n
    for j in range(n):
        x = x0 - (bw * .5 if j % 2 else 0)
        while x < x1:
            w = bw * random.uniform(.8, 1.2); a, b = max(x, x0), min(x + w, x1); x += w
            if b - a > .12 and not skip((a + b) / 2, z0 + (j + .5) * h):
                with block(): shave(box(stone, (a + b) / 2, y + random.uniform(-.03, .03), z0 + (j + .5) * h, b - a - .02, d, h - .02, .035, seg=1), (0, -1, 0))
def round_wall(r, z0, z1, a0, a1, h=.78, bw=1.45, d=.7):        # the same, bent round a drum
    n = max(1, round((z1 - z0) / h)); h = (z1 - z0) / n; k = max(3, round(radians(a1 - a0) * r / bw)); q = radians(a1 - a0) / k
    for j in range(n):
        for i in range(k + j % 2):
            a = radians(a0) + max(0, i - .5 * (j % 2)) * q; b = min(radians(a1), radians(a0) + (i + 1 - .5 * (j % 2)) * q); o = random.uniform(-.03, .03)
            with block(): shave(slab(r - d, r + o, a, b, z0 + j * h, z0 + (j + 1) * h - .02, gap=.010, b=.030, jit=0, seg=2), (cos((a + b) / 2), sin((a + b) / 2), 0))
def moulding(r, z, w=.34, h=.34, a0=170, a1=370, n=None):       # cornice round a drum: stone roll, gold fillet
    k = n or max(8, round(radians(a1 - a0) * r / 1.6))
    for i in range(k):
        a, b = radians(a0 + (a1 - a0) * i / k), radians(a0 + (a1 - a0) * (i + 1) / k)
        with pale(): slab(r - .5, r + w, a, b, z, z + h, gap=.006, b=.07, jit=0, seg=3); slab(r - .5, r + w * .5, a, b, z - h * .55, z, gap=.006, b=.03, jit=0, seg=3)
CROWN = [(-1.0, -.62), (1.0, -.62), (1.04, -.40), (1.22, .52), (.62, -.02), (.40, .26), (0, .98), (-.40, .26), (-.62, -.02), (-1.22, .52), (-1.04, -.40)]
def crown(s, z=0, d=.12):        # raised royal crown, in a `front` frame
    prism(gold, [(x * s, y * s) for x, y in CROWN], z, z + d * s, .035 * s); box(gold, 0, -.52 * s, z + d * s, 2.16 * s, .20 * s, .12 * s, .03 * s)
    for x, y, r in ((0, 1.08, .15), (-1.26, .62, .12), (1.26, .62, .12), (-.5, .18, .06), (.5, .18, .06)): lathe(gold, x * s, y * s, z, [(r * s, .02 * s), (r * s, .10 * s), (r * .6 * s, .19 * s), (.01, .22 * s)], 10)
    for x in (-.66, 0, .66):
        with col((TEAL, WINE, TEAL)[round(x / .66) + 1]): prism(enamel, [((x + .17 * cos(k * pi / 2)) * s, (-.27 + .17 * sin(k * pi / 2)) * s) for k in range(4)], z + d * s * .9, z + d * s * 1.5, .02 * s)

# ---- mass behind everything: keeps the sky from showing through ----
with col(0xc9ab84): box(stone, 0, 1.75, 3.2, 34.6, 3.2, 14.8, .1, seg=1); lathe(stone, 0, 2.2, 8.7, [(11.9, -.9), (11.9, 1.4)], 48, axis=('X', pi / 2), smooth=False)
hidden = lambda x, z: math.hypot(x, z - 8.7) < 10.1 or abs(x) < 7 and z < 6
wall(-17.4, 17.4, -4.0, 10.7, -.75, 1.1, hidden)
# ---- the great arch ----
with front(0, 0, 8.7):
    n = 25
    for i in range(n):
        a, b = -.10 + (pi + .20) * i / n, -.10 + (pi + .20) * (i + 1) / n; key = i == n // 2; hi = i % 2
        if key: continue
        with block(): slab(10.92, 12.55 + .10 * hi, a, b, -1.5, 3.02 + .12 * hi, gap=.022, b=.07, jit=.02, seg=3)
        with pale(): slab(12.62, 13.05, a, b, -1.4, 3.42, gap=.010, b=.10, jit=0, seg=3)
    for r, w, z0, z1 in ((10.74, .30, 2.0, 3.10), (12.60, .10, 3.0, 3.22)):      # gold rolls following the curve
        k = 60; bm = bmesh.new(); rows = [[bm.verts.new((q * cos(-.10 + (pi + .20) * i / k), q * sin(-.10 + (pi + .20) * i / k), z)) for q, z in rolled(r, w, z0, z1, 6)] for i in range(k + 1)]
        for a, b in zip(rows, rows[1:]):
            for j in range(6): bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if sum(f.normal.z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        new(bm, gold, True)
    for i in range(n - 1):       # a gold rosette on each joint
        a = -.10 + (pi + .20) * (i + 1) / n
        if abs(a - pi / 2) > .12: stud(11.74 * cos(a), 11.74 * sin(a), 3.06, .17)
    with pale(): prism(stone, [(-.95, 10.55), (.95, 10.55), (1.42, 13.7), (-1.42, 13.7)], -1.5, 3.75, .10); box(stone, 0, 13.85, 1.2, 3.5, .42, 5.6, .10)
    with at(0, 12.15, 3.75): crown(.86, 0, .22)
FREE = len(OBJ)      # seen from behind as well, from the gardens
# ---- piers either side of the lock ----
for s in (-1, 1):
    for x, w in ((10.75, 1.9), (14.25, 1.35)):
        with at(s * x, -2.0):
            with pale(): box(stone, 0, -.15, 1.05, w + .55, 3.3, .8, .10); box(stone, 0, -.05, 1.68, w + .28, 3.0, .42, .08)
            courses(w, 2.7, 1.9, 13.5, .86, bw=1.1)
            with col(ACCENT): box(stone, 0, -1.36, 7.7, w * .46, .10, 9.8, .03, seg=1)
            for z in (2.7, 12.7): box(gold, 0, -1.38, z, w * .62, .10, .10, .02, seg=1)
            for t in (-1, 1): box(gold, t * w * .28, -1.38, 7.7, .07, .10, 10.0, .02, seg=1)
            for z in (4.6, 7.7, 10.8):
                with front(0, -1.42, z): prism(gold, [(.30 * cos(k * pi / 2), .46 * sin(k * pi / 2)) for k in range(4)], 0, .10, .03)
            with pale():
                for i, (e, h) in enumerate(((.24, .24), (.52, .26), (.86, .40))): box(stone, 0, -.1, 13.62 + (0, .25, .58)[i], w + e, 2.8 + e, h, .06)
            for k in range(round((w + .5) / .30)): box(stone, -(w + .5) / 2 + .15 + k * .30, -1.72, 13.86, .16, .22, .20, .02, seg=1)
            box(gold, 0, -.1, 14.44, w + .66, 3.46, .08, .02, seg=1); orb(0, -.4, 14.5, 3.0)
TOWERS = len(OBJ)
# ---- domed towers, stepping back ----
for s in (-1, 1):
    for i in range(3):
        x = s * (11.96 + i * 2.82); z = 16 - i * 2.03; y = -i * .86; low = 14.3 if i == 0 else 8.2 - i * 1.4
        with at(x, y):
            round_wall(1.86, low if i else 10.8, z - 2.3, 165, 375, h=.66, bw=1.15, d=.5)
            with col(ACCENT): lathe(stone, 0, 0, z - 2.05, [(1.80, 0), (1.80, 1.5)], 24, smooth=False)
            for k in range(14):          # little blind arcade under the eaves
                a = radians(150 + k * 240 / 13)
                with at(1.88 * cos(a), 1.88 * sin(a), z - 2.05, a - pi / 2): lathe(stone, 0, 0, 0, [(.13, 0), (.08, .1), (.08, 1.1), (.15, 1.25), (.17, 1.42)], 8); k % 2 or stud(0, .06, .2, .06)
            moulding(2.02, z - 2.35, .16, .28, 0, 360, 14); moulding(2.10, z - .55, .22, .34, 0, 360, 14)
            for k in range(24): a = k * tau / 24; box(gold, 2.20 * cos(a), 2.20 * sin(a), z - .72, .12, .12, .16, .02, seg=1)
            with col(TEAL): lathe(enamel, 0, 0, z - .2, [(2.06, 0), (2.12, .10), (2.02, .30), (1.98, .75), (1.80, 1.35), (1.42, 1.95), (.86, 2.42), (.34, 2.72), (.16, 2.95)], 32)
            for k in range(12):          # gold ribs
                a = k * tau / 12; tube(gold, [Vector((r * cos(a), r * sin(a), z - .2 + h)) for r, h in ((2.13, .10), (2.01, .60), (1.80, 1.38), (1.42, 1.98), (.87, 2.45), (.30, 2.76))], [.07, .06, .05, .045, .04, .03], 4)
            hoop(2.13, z - .20, .14, .16, seg=36); lathe(gold, 0, 0, z + 2.55, [(.34, 0), (.22, .12), (.12, .30), (.30, .52), (.38, .78), (.24, 1.05), (.07, 1.22), (.10, 1.34), (.03, 1.75), (.01, 2.1)], 14)
# ---- stepped garden bastions ----
for s in (-1, 1):
    for j in range(3):
        x = s * (16 + j * 1.41); y = 4 - j * 1.29; h = 13.7 - j * 3.36; a0, a1 = (185, 385) if s > 0 else (155, 355)
        with at(x, y):
            with col(0xcdb797): lathe(stone, 0, 0, 0, [(5.2, -4.2), (5.2, h - .35)], 28, smooth=False)      # solid from behind
            round_wall(5.42, (h - 4.4, h - 4.4, -4.0)[j], h - .9, a0, a1, h=.80, bw=1.6); moulding(5.42, h - .62, .34, .36, a0, a1)
            with col(0xffffff): lathe(turf, 0, 0, h - .4, [(5.3, 0), (5.3, .12)], 32, smooth=False)
            for k in range(round((a1 - a0) / 9)): 
                a = radians(a0 + 4 + k * 9); box(gold, 5.62 * cos(a), 5.62 * sin(a), h - .72, .16, .16, .14, .02, seg=1)
            fence(5.36, a0 + 4, a1 - 4, holes=.03, step=1.9, z=h - .26)
            for k in range(3 if j < 2 else 4):            # lit windows
                a = (262, 285, 310, 332)[k] if s > 0 else (278, 255, 230, 208)[k]
                with ring(a, 5.40, h - 2.95):
                    with col(0x2a2030): box(stone, 0, .03, .55, .62, .12, 1.3, .02, seg=1)
                    with col(GLOW_): box(gem, 0, .08, .50, .46, .06, 1.02, .01, seg=1)
                    for t in (-1, 1): box(stone, t * .42, .10, .45, .18, .30, 1.3, .03, seg=1)
                    box(stone, 0, .14, -.24, 1.2, .40, .16, .03, seg=1); box(gold, 0, .13, .5, .05, .05, 1.0, .01, seg=1); box(gold, 0, .13, .62, .46, .05, .05, .01, seg=1)
                    with front(0, .28, 1.08):
                        for q in range(5): 
                            with pale(): slab(.34, .62, q * pi / 5, (q + 1) * pi / 5, 0, .30, gap=.006, b=.02, jit=0, seg=1)
DOORS = len(OBJ)
# ---- the two treasury doors ----
for s in (-1, 1):
    with at(s * 15.75, 0):
        wall(-3.3, 3.3, -4.0, 5.3, -4.65, .9, lambda x, z: abs(x) < 2.0 and z < 3.2 or math.hypot(x, z - 3) < 2.1, h=.70, bw=1.2)
        for t in (-1, 1): 
            for j in range(12): 
                with block(): box(stone, t * 3.05, -3.4, -3.6 + j * .78, .75, 2.4, .76, .035, seg=1)
        with col(0x8f7458): box(stone, 0, -2.9, 1.0, 5.2, .5, 9.4, .02, seg=1)
        for t in (-1, 1):
            for j in range(9):
                with block(): box(stone, t * 2.36, -5.15, -3.5 + j * .74, .86, 1.0, .72, .05, seg=1)
            with pale(): box(stone, t * 2.36, -5.2, 2.98, 1.12, 1.25, .26, .05)
        with front(0, -4.7, 3.0):
            for q in range(11):
                a, b = q * pi / 11, (q + 1) * pi / 11
                if q != 5:
                    with block(): slab(1.98, 2.88 + .10 * (q % 2), a, b, -.5, 1.05 + .06 * (q % 2), gap=.012, b=.05, jit=0, seg=2)
            with pale(): prism(stone, [(-.34, 1.9), (.34, 1.9), (.50, 3.22), (-.50, 3.22)], -.5, 1.30, .05)
            with at(0, 2.62, 1.30): prism(gold, [(.22 * cos(k * pi / 3), .22 * sin(k * pi / 3)) for k in range(6)], 0, .10, .04)
            # double door: planks, straps, studs and ring pulls
            for k in range(10):
                x = -1.82 + k * .404; top = max(.05, 1.98 ** 2 - (abs(x) + .10) ** 2) ** .5
                with col(random.choice((0x6b2226, 0x7a2a2a, 0x5a1c22))): box(enamel, x, (top - 6.6) / 2, .02, .385, top + 6.6, .22, .03, seg=1)
            for z in (-3.0, -1.4, .3):
                box(gold, 0, z, .18, 3.86, .22, .10, .02, seg=1)
                for k in range(8): stud(-1.68 + k * .48, z, .22, .075)
            box(gold, 0, -2.4, .18, .16, 8.6, .12, .02, seg=1)
            for t in (-1, 1): stud(t * .48, -.55, .16, .20); hoop_ = [Vector((t * .48 + .26 * cos(q * tau / 14), -.82 + .26 * sin(q * tau / 14), .30)) for q in range(15)]; tube(gold, hoop_, [.045] * 15, 5)
        with pale(): box(stone, 0, -4.3, 5.45, 7.1, 2.1, .34, .07); box(stone, 0, -4.35, 5.75, 7.5, 2.4, .28, .07)
        for k in range(22): box(stone, -3.36 + k * .32, -5.28, 5.22, .17, .20, .20, .02, seg=1)
        box(gold, 0, -4.35, 5.93, 7.3, 2.24, .08, .02, seg=1)
        for t in (-3.3, -1.1, 1.1, 3.3):
            with at(t, -5.25, 5.9): post_(top=False); orb(0, 0, 1.06, 1.3)
        for t in (-2.2, 0, 2.2):
            with at(t, -5.25, 5.9): rail(1.70, .0)
        for t in (-1, 1):            # wall lanterns
            with at(t * 2.95, -5.35, 2.0): box(gold, 0, .22, .95, .07, .5, .07, .02, seg=1); lantern(.55, 0xffb45a, 1.25)
# ---- planted walls curving down to the plaza ----
    for k in range(16):
        a = k * .1; x = s * (7.9 + 8.1 * cos(a)); y = -5.7 - 6.2 * sin(a)
        with at(x, y, 0, -s * (pi / 2 + a)):
            for j in range(4):
                with block(): box(stone, random.uniform(-.03, .03), random.uniform(-.03, .03), -3.75 + j * .86, 1.16, .95, .84, .05, seg=1)
            with pale(): prism(stone, [(-.56, .62), (-.56, -.62), (.56, -.62), (.56, .62)], -.49, -.23 + .012 * (k % 2), .04)
            with col(0xffffff): box(turf, 0, 0, -.20, .9, .8, .1, .02, seg=1)
# ---- landing before the lock, laid just over the stair's own top ----
top = lambda x, y, w, d: shave(box(stone, x, y - 34.5, .60, w - .02, d - .02, .14, .02, seg=1), (0, 0, 1))
for i in range(5):
    for j in range(5):
        with tone(): top(-2.4 + 1.2 * i, 24.98 + 1.25 * j, 1.2, 1.25)
for s in (-1, 1):
    for j in range(3):
        with tone(): top(s * 3.83, 26.78 + 1.55 * j, 1.66, 1.55)
    for k in range(2):
        a = -pi / 2 + k * pi / 4 if s > 0 else -pi + k * pi / 4
        with at(s * 3, -8.5):
            with tone(): shave(slab(.02, 1.66, a, a + pi / 4, .53, .67, gap=.008, b=.02, jit=0, seg=4), (0, 0, 1))
# ---- dais ----
for j in range(4):
    w = 15 - j; k = 11
    for i in range(k):
        with block(): box(stone, -w / 2 + (i + .5) * w / k, -4 + .45 * j, j * .21, w / k - .02, 1.76, .32, .035, seg=1)
    box(gold, 0, -4.86 + .45 * j, j * .21 + .10, w, .04, .05, .01, seg=1)
# ---- the hoard ----
wall(-13.2, 13.2, -4.1, -.30, -4.75, .8, h=.76, bw=1.5)
with col(0xc9ab84): box(stone, 0, -3.0, -2.2, 26.2, 3.6, 3.7, .04, seg=1)
for k in range(18):
    with pale(): box(stone, -12.5 + k * 1.47, -3.2, -.14, 1.45, 4.3, .30, .06, seg=1)
def coin(x, y, z, r, tilt=0, a=0):
    with at(x, y, z, a, tilt=('X', tilt)): turned(gold, 0, 0, 0, [(r, 0), (r, .09), (r * .94, .11)] if r > .5 else [(r, 0), (r, .07), (r * .80, .07), (r * .76, .05)], 14 if r > .5 else 10, smooth=False)
for s in (-1, 1):
    for i in range(6):
        x = s * (6.45 + i * 1.12); y = -3.95 + .34 * math.sin(6 * i); n = round((1.1 + (i * 11 % 7) * .55) / .155)
        for k in range(n): coin(x + random.gauss(0, .03), y + random.gauss(0, .03), .02 + k * .125, random.uniform(.60, .64), 0, random.random() * 6)
        for k in range(max(0, n - 12)): coin(x + s * .62 + random.gauss(0, .04), y + .75, .02 + k * .125, .6, 0, random.random() * 6)
    for _ in range(95):
        u = random.random(); x = s * random.uniform(5.6, 12.4); y = -4.55 - abs(random.gauss(0, .35)); top = .04 + .42 * max(0, 1 - abs(y + 4.6) / .9) * (.4 + .6 * u); coin(x, y, top, random.uniform(.24, .34), random.gauss(0, .55), random.random() * 6)
# ---- banners ----
def banner(x, z, y, w, h):
    def at_(u, v): d = .10 * math.sin(u * 7.5 + 1.4 * v) * (.35 + .65 * v) + .05 * math.sin(u * 15 + v * 3); return Vector((x + u * w / 2 * (1 - .05 * math.sin(v * pi)), y - d - .14 * math.sin(v * 2.4), z - v * h * (1 - .20 * abs(u))))
    def sheet(m, U, V, lift):
        bm = bmesh.new(); rows = [[bm.verts.new(at_(u, v) + Vector((0, -lift, 0))) for u in U] for v in V]
        for a, b in zip(rows, rows[1:]):
            for i in range(len(U) - 1): bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
        bm.normal_update()
        if sum(f.normal.y for f in bm.faces) > 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        new(bm, m, True)
    V = np.linspace(0, 1, 22)
    with col(TEAL): sheet(cloth, np.linspace(-1, 1, 25), V, 0)
    with col(0xe0a63a):
        for e in (-1, 1): sheet(cloth, np.linspace(*sorted((e * .97, e * .83)), 3), V, .02)
        sheet(cloth, np.linspace(-.97, .97, 25), np.linspace(.94, 1.0, 3), .025); sheet(cloth, np.linspace(-.97, .97, 25), np.linspace(.05, .10, 3), .025)
    for u in np.linspace(-.92, .92, 13): p = at_(u, 1); lathe(gold, p.x, p.y, p.z - .30, [(.03, 0), (.075, .05), (.05, .20), (.02, .32)], 6)
    lathe(gold, x - w * .62, y, z + .06, [(.05, 0), (.13, .10), (.09, .22), (.09, w * 1.24 - .22), (.13, w * 1.24 - .10), (.05, w * 1.24)], 10, axis=('Y', pi / 2))
    with front(x, y - .30, z - h * .42): crown(w * .27, 0, .12); [stud(q * w * .30, -w * .36, 0, .08) for q in (-1, 0, 1)]
for s in (-1, 1): banner(s * 12.5, 13.1, -4.15, 3.3, 7.6)
# ---- the lock: static collar ----
with front(0, 0, 8.7):
    with col(IRON): turn(enamel, [(10.9, .2), (10.9, 1.5), (10.45, 1.62)], 96)
def layer(name, start):      # give everything since `start` its own set of materials
    for o in OBJ[start:]:
        m = o.data.materials[0]; k = f'{name}_{m.name}'
        if k not in MATS: MATS[k] = m.copy(); MATS[k].name = k
        o.data.materials[0] = MATS[k]
with front(0, 0, 8.7):
    # outer dial
    q = len(OBJ)
    with col(BRONZE): turn(enamel, [(8.0, 1.42), (10.38, 1.42)], 96)
    turn(gold, [(10.44, .9), (10.46, 1.45), (10.36, 1.66), (10.20, 1.70), (10.10, 1.58), (10.02, 1.50)], 120); turn(gold, [(9.16, 1.45), (9.13, 1.78), (8.98, 1.98), (8.72, 2.08), (8.46, 2.10), (8.28, 2.02), (8.16, 1.84), (8.10, 1.6)], 120)
    with col(LAPIS): turn(enamel, [(9.18, 1.52), (10.02, 1.52)], 96)
    for k in range(48):
        a = k * tau / 48
        with at(9.60 * cos(a), 9.60 * sin(a), 1.52, a): prism(gold, [(-.30, -.05), (.30, -.05), (.30, .05), (-.30, .05)] if k % 4 else [(.36, 0), (0, .20), (-.36, 0), (0, -.20)], 0, .07, .015)
    for k in range(72): a = k * tau / 72; stud(8.60 * cos(a), 8.60 * sin(a), 2.08, .085)
    with col(IRON): turn(enamel, [(2.6, 1.86), (8.14, 1.86)], 96)
    for k in range(8):
        a = k * tau / 8
        with at(0, 0, 0, a):         # bronze leaves with a gold sunburst in relief
            def leaf(e): return [(2.95 + e, -.62 + e * .5), (6.55, -2.22 + e), (7.62 - e, -1.95 + e), (7.95 - e, 0), (7.62 - e, 1.95 - e), (6.55, 2.22 - e), (2.95 + e, .62 - e * .5)]
            prism(gold, leaf(0), 1.86, 2.30, .06)
            with col(BRONZE): prism(enamel, leaf(.24), 2.2, 2.36, .03)
            for j in range(-3, 4):
                L = 2.9 - .32 * abs(j)
                with at(4.05, 0, 0, j * .185): prism(gold, [(.45, -.07), (L * .7, -.13), (L, 0), (L * .7, .13), (.45, .07)], 2.32, 2.46, .035)
            with at(4.05, 0, 2.34): lathe(gold, 0, 0, 0, [(.48, 0), (.48, .10), (.36, .18), (.28, .14), (.20, .22), (.02, .30)], 16)
            for t in (-1, 1):
                for r in (5.0, 5.9, 6.8): stud(r, t * (.62 + (r - 2.95) * .445) * .90, 2.31, .07)
        with at(0, 0, 0, a + pi / 8):        # sliding bolts in their brackets
            with col(IRON): box(enamel, 5.5, 0, 1.98, 5.2, .74, .26, .04, seg=1)
            with at(3.3, 0, 2.66): lathe(gold, 0, 0, 0, [(.27, 0), (.27, 1.5), (.33, 1.56), (.33, 1.76), (.27, 1.82), (.27, 5.1), (.36, 5.2), (.36, 5.75), (.22, 5.92), (.02, 5.95)], 16, axis=('Y', pi / 2), smooth=False)
            for r in (4.55, 6.75):
                box(gold, r, 0, 2.52, .62, 1.18, .86, .10)
                for t in (-1, 1): stud(r, t * .42, 2.94, .10)
            box(gold, 7.72, 0, 2.45, .9, 1.45, .95, .14)
            with col(WINE): lathe(enamel, 7.72, 0, 2.92, [(.36, 0), (.33, .10), (.18, .20), (.02, .22)], 16)
            turn_ = [Vector((7.72 + .40 * cos(j * tau / 16), .40 * sin(j * tau / 16), 2.95)) for j in range(17)]; tube(gold, turn_, [.055] * 17, 5)
    layer('dial', q)
    # gear rings
    q = len(OBJ)
    turn(gold, rolled(9.36, .30, 1.95, 2.34, 6), 120)
    for k in range(48): a = k * tau / 48; 
    for k in range(40):
        a = k * tau / 40
        with at(0, 0, 0, a): prism(gold, [(9.42, -.24), (9.92, -.13), (9.92, .13), (9.42, .24)], 1.98, 2.24, .03)
    turn(gold, [(4.52, 2.9), (4.50, 3.22), (4.36, 3.32), (4.02, 3.32), (3.90, 3.22), (3.88, 2.9)], 72); turn(gold, [(4.50, 2.9), (3.6, 2.9)], 48)
    for k in range(32):
        a = k * tau / 32
        with at(0, 0, 0, a): prism(gold, [(4.46, -.26), (4.98, -.14), (4.98, .14), (4.46, .26)], 2.9, 3.20, .035)
    with col(IRON): turn(enamel, [(4.34, 3.33), (4.08, 3.33)], 72)
    for k in range(32): a = k * tau / 32; stud(4.21 * cos(a), 4.21 * sin(a), 3.32, .07)
    layer('teeth', q)
    # royal boss
    q = len(OBJ)
    turn(gold, [(3.98, 2.9), (3.98, 3.42), (3.86, 3.60), (3.62, 3.66), (3.42, 3.62), (3.34, 3.74), (3.20, 3.88), (2.98, 3.92), (2.80, 3.84), (2.74, 3.70)], 96)
    for k in range(28):
        a = k * tau / 28
        with at(0, 0, 0, a): lathe(gold, 3.66, 0, 3.60, [(.17, 0), (.15, .08), (.09, .15), (.01, .17)], 8)
    with col(LAPIS): turn(enamel, [(.0, 3.74), (2.78, 3.74)], 64)
    with col(0x55f0ff): turn(gem, rolled(2.56, .12, 3.74, 3.84, 3), 64, False)
    for k in range(32):          # engraved rays behind the crown
        a = k * tau / 32; r = 2.36 if k % 2 else 2.1
        with at(0, 0, 0, a): prism(gold, [(1.2, -.02), (r, -.05), (r + .08, 0), (r, .05), (1.2, .02)], 3.74, 3.79, .01)
    with at(0, -.12, 3.80): crown(1.50, 0, .20)
    layer('boss', q)
# ---- greenery ----
for i, o in enumerate(OBJ):          # the plaza never sees the north side of small pieces, or the undersides of low ones
    if FREE <= i < TOWERS or i >= DOORS:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > .55 or f.normal.z < -.95 and f.calc_center_median().z < 6 and f.calc_area() < 1], context='FACES'); bm.to_mesh(o.data); bm.free()
OBJ[:] = [o for o in OBJ if len(o.data.polygons)]
VINES = []; PETALS = 0; cliff = []
from collections import Counter
print('TRIS', dict(Counter({m: sum(sum(len(f.vertices) - 2 for f in o.data.polygons) for o in OBJ if o.data.materials[0].name == m) for m in MATS})), flush=True)
def lawn(x, y): return False
def bush(x, y): return False
for s in (-1, 1):
    for j in range(3):
        x = s * (16 + j * 1.41); y = 4 - j * 1.29; h = 13.7 - j * 3.36
        for k in range(17):
            a = radians((195 + k * 11) if s > 0 else (345 - k * 11)); c = M[0] @ Vector((x + 4.7 * cos(a), y + 4.7 * sin(a), h + .45)); big = 1.25 if k % 3 == 1 else .9
            for _ in range(16): p = c + Vector((RNG.normal(0, .40), RNG.normal(0, .40), abs(RNG.normal(.30, .38)))) * big; CROWNS.append((p, (p - c + Vector((0, 0, .35))).normalized(), 1.05))
def plant():         # called once the scene can be ray-cast
    F = M[0]
    for s in (-1, 1):
        for j in range(3):
            x = s * (16 + j * 1.41); y = 4 - j * 1.29; h = 13.7 - j * 3.36
            for k in range(20):
                a = radians((208 + k * 8) if s > 0 else (332 - k * 8)); o = Vector((cos(a), sin(a), 0)); k % 4 != 1 and vine(F @ (Vector((x, y, h + .3)) + o * 5.72), o, RNG.uniform(1.2, 3.9))
        for k in range(16):
            a = k * .1; c = F @ Vector((s * (7.9 + 8.1 * cos(a)), -5.7 - 6.2 * sin(a), -.14))
            for i in range(5): put('fern', c + Vector((RNG.normal(0, .3), RNG.normal(0, .3), 0)), UP, RNG.uniform(.42, .66), RNG.uniform(0, 6.28))
            for i in range(9): put('bloom', c + Vector((RNG.normal(0, .32), RNG.normal(0, .32), .02)), UP, RNG.uniform(1.0, 1.7), RNG.uniform(0, 6.28))
            o = Vector((s * cos(a), -math.sin(a), 0)); k % 3 != 2 and vine(c + o * .66, o, RNG.uniform(.7, 2.4))
        for t in (-3.1, -2.7, 2.7, 3.1): vine(F @ Vector((s * 15.75 + t, -5.6, 5.7)), Vector((0, -1, 0)), 2.6)
fl = bpy.data.meshes.new('floor'); fl.from_pydata([(-40, -10, 0), (40, -10, 0), (40, 29, 0), (-40, 29, 0)], [], [(0, 1, 2, 3)]); fl.materials.append(stone); COL.objects.link(bpy.data.objects.new('floor', fl))      # bounces light, never exported
