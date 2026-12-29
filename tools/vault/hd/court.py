# The central plaza, r = 29.1, in Blender axes (north is +y).
R = 29.1; AXIS = lambda x, y: min(abs(x), abs(y)); DIAG = lambda x, y: abs(abs(x) - abs(y)) * .70711
LANE = [(p['x'], -p['z']) for l in GAME['lanes'] for p in l[1:]]
def terrace(x, y):
    if y < 26 - 8.6: return 0
    d = 8.6 - math.hypot(max(0, abs(x) - 3), max(0, 26 - y)); return (min(2.8, max(0, d)) + min(2.8, max(0, d - 4.4))) * .5
def paved(x, y, m=0):
    r = math.hypot(x, y); return r < 17 + m or r > 27 - m or AXIS(x, y) < 2.9 + m or DIAG(x, y) < 3.4 + m or terrace(x, y) > 0 or any((x - a) ** 2 + (y - b) ** 2 < (1.66 + m) ** 2 for a, b in LANE)
grid(29.4, lambda x, y: -.13 if paved(x, y, .35) else -.045 + .035 * mnoise.noise(Vector((x * .5, y * .5, 0))), turf, .5)
# plaza rings, then the outer walk
EDGE = [2.12, 3.2, 4.4, 5.6, 6.8]
for i, (a, b) in enumerate(zip(EDGE, EDGE[1:])): disc(a, b, 0, 1.25 + .1 * i, off=random.random())
with col(ACCENT):
    for r0, r1, n in ((6.84, 7.24, 60), (10.62, 10.98, 90), (16.55, 16.92, 120)):
        for k in range(n): slab(r0, r1, k * tau / n, (k + 1) * tau / n, -.14, random.uniform(-.004, .004), gap=.008, b=.01, jit=0, seg=1)
for r in (6.8, 7.3, 10.58, 11.02, 16.5, 16.97): hoop(r, -.03, .06, .036, seg=160)
for i, (a, b) in enumerate(zip([7.34, 8.4, 9.5, 11.06, 12.4, 13.8, 15.2], [8.4, 9.5, 10.54, 12.4, 13.8, 15.2, 16.46])): disc(a, b, 0, 1.5, off=random.random(), ok=lambda x, y: terrace(x, y) < .2)
for a, b in ((27.0, 28.05), (28.05, 29.1)): disc(a, b, 0, 1.6, ok=lambda x, y: terrace(x, y) == 0 and DIAG(x, y) > 5.0)
hoop(27.02, -.04, .08, .05, seg=200)
emblem(2.0, 0)
for k in range(8):          # the compass rose
    L = 6.55 if k % 2 == 0 else 5.3; w = .62 if k % 2 == 0 else .42
    with at(0, 0, 0, k * tau / 8):
        prism(gold, [(-w - .05, 2.3), (w + .05, 2.3), (0, L + .16)], -.05, .010, .003)
        with col(ACCENT): prism(stone, [(-w, 2.36), (0, 2.36), (0, L)], -.05, .018, .004)
        with col(ACCENT): prism(stone, [(0, 2.36), (w, 2.36), (0, L)], -.05, .018, .004)  # one colour: half pale, a point looks like a standing pyramid
for k in range(8):          # eight avenues across the lawns
    W = 2.9 if k % 2 == 0 else 3.4; n = 4 if k % 2 == 0 else 5; END = 27.3 if k % 2 == 0 else 28.1
    with at(0, 0, 0, k * tau / 8):
        y = 16.7
        while y < END:
            for j in range(n):
                x = -W + (j + .5) * 2 * W / n; p = M[0] @ Vector((x, y + .7, 0))
                if terrace(p.x, p.y) < .1:
                    with tone(): box(stone, x, y + .7, -.075 + random.uniform(-.008, .003), 2 * W / n - .03, 1.40, .14, .022, seg=1)
            y += 1.43
        for s in (-1, 1):
            for y in np.arange(17.6, 26.8, 1.52):
                p = M[0] @ Vector((s * W, y + .7, 0))
                if terrace(p.x, p.y) < .1 and not any((p.x - a) ** 2 + (p.y - b) ** 2 < 2.4 for a, b in LANE): box(stone, s * (W + .10), y + .7, -.02, .22, 1.48, .15, .03, seg=1); box(gold, s * (W - .06), y + .7, -.012, .05, 1.52, .04, .006, seg=1)
        if k % 2:
            for y in (18.6, 21.4, 24.2): 
                prism(gold, [(-.86, y), (0, y - .86), (.86, y), (0, y + .86)], -.05, .006, .003)
                with col(ACCENT): prism(stone, [(-.74, y), (0, y - .74), (.74, y), (0, y + .74)], -.05, .012, .004)
                prism(gold, [(-.3, y), (0, y - .3), (.3, y), (0, y + .3)], -.05, .018, .003)
for lane in GAME['lanes']:  # curved boost lanes over the grass
    P = [Vector((p['x'], -p['z'], 0)) for p in lane]; t = 0
    for a, b in zip(P, P[1:]):
        L = (b - a).length
        while t < L:
            p = a + (b - a) * t / L; d = math.atan2(b.y - a.y, b.x - a.x) - pi / 2; r = p.length; t += .98
            if r < 17 or DIAG(p.x, p.y) < 3.0: continue
            with at(p.x, p.y, 0, d):
                for j in range(3):
                    q = M[0] @ Vector((-1.08 + 1.08 * j, 0, 0))
                    if q.length > 17.1 and DIAG(q.x, q.y) > 3.75:
                        with tone(): box(stone, -1.08 + 1.08 * j, 0, -.07 + random.uniform(-.006, .002), 1.05, .95, .14, .022, seg=1)
                for s in (-1, 1): box(gold, s * 1.62, 0, -.02, .05, .99, .04, .006, seg=1)
        t -= L
# grand stair to the vault: two rounded flights
for i in range(16):
    r = 8.6 - i * .35 - (1.6 if i >= 8 else 0); z = (i + 1) * .175; d = 2.0 if i == 7 else 1.5 if i == 15 else .62; z0 = z - .30
    for k in range(5):
        with tone(): box(stone, -2.4 + 1.2 * k, 26 - r + d / 2, (z + z0) / 2, 1.19, d, z - z0, .03, seg=1)
    for s in (-1, 1):
        with at(s * 3, 26):
            n = max(2, round(r * 1.57 / 1.35))
            for k in range(n):
                a0 = -pi / 2 + k * pi / 2 / n; a1 = a0 + pi / 2 / n
                if s < 0: a0, a1 = -pi - a1, -pi - a0
                with tone(): slab(max(.02, r - d), r, a0, a1, z0, z, gap=.007, b=.026, jit=0, seg=3)
        for k in range(4):
            with tone(): box(stone, s * (3 + r - d / 2), 26.55 + 1.1 * k, (z + z0) / 2, d, 1.09, z - z0, .03, seg=1)
    if i in (7, 15):
        with at(0, 0): box(gold, 0, 26 - r + .035, z - .05, 6, .05, .05, .01, seg=1)
for x in np.arange(-3.6, 3.7, 1.2):
    for y in np.arange(25.6, 31, 1.2):
        with tone(): box(stone, x, y, 2.72, 1.19, 1.19, .16, .022, seg=1)
# parterres
for b in (b for l in GAME['beds'] for b in l):
    with at(b['x'], -b['z'], 0, b['a']):
        box(stone, 0, 0, .09, 4.2, 1.26, .22, .04); box(stone, 0, 0, .34, 4.0, 1.08, .36, .02, seg=1); box(stone, 0, 0, .57, 4.16, 1.22, .14, .04)
        for s in (-1, 1):
            with col(ACCENT): box(stone, 0, s * .545, .34, 3.1, .03, .22, .008, seg=1)
            for z in (.22, .46): box(gold, 0, s * .555, z, 3.16, .025, .025, .005, seg=1)
            for t in (-1, 1): box(stone, t * 1.95, s * .50, .42, .34, .34, .66, .04, seg=1); orb(t * 1.95, s * .50, .74, .62)
        with col(0xffffff): box(turf, 0, 0, .60, 3.85, .95, .12, .03, seg=1)
# shrines, gate piers and lamps on the four axes
for k in range(4):
    with at(0, 0, 0, k * pi / 2):
        with at(0, 14):
            lathe(stone, 0, 0, -.05, [(1.72, 0), (1.72, .16), (1.62, .20), (1.60, .44), (1.66, .50), (1.66, .56), (1.50, .58), (1.47, .90), (1.56, .97), (1.56, 1.02), (1.44, 1.05)], 48, smooth=False)
            hoop(1.63, .50, .05, .05); hoop(1.5, .985, .05, .03); disc(1.0, 1.44, 1.0, .75, wob=0, h=.1); emblem(.94, .996)
            for j in range(16): 
                with ring(j * 22.5, 1.485): lathe(gold, 0, 0, .74, [(.075, 0), (.075, .015), (.03, .035), (0, .03)], 8, axis=('X', -pi / 2), smooth=False)
        for s in (-1, 1):
            with at(s * 2.32, 14.95):
                box(stone, 0, 0, .16, .84, .84, .36, .04); courses(.62, .62, .32, 2.3, .4, bw=.7); box(stone, 0, 0, 2.40, .84, .84, .2, .04); box(gold, 0, 0, 2.52, .70, .70, .05, .01, seg=1)
                with col(ACCENT): box(stone, 0, -.32, 1.4, .3, .04, 1.2, .015, seg=1)
                lathe(gold, 0, -.345, 1.4, [(.11, 0), (.11, .02), (.06, .035), (0, .02)], 8, axis=('X', pi / 2), smooth=False)
                for q in (-1, 1):
                    for v in (-1, 1): box(gold, q * .22, v * .22, 2.80, .045, .045, .52, .01, seg=1)
                with col(0xffb45a): box(gem, 0, 0, 2.76, .26, .26, .4, .06)
                lathe(gold, 0, 0, 3.05, [(.38, 0), (.40, .04), (.24, .15), (.10, .25), (.05, .30), (.08, .36), (.02, .48)], 4, smooth=False)
            with at(s * 1.85, 12.7): lantern(1.5)
# rim: balustrade and ruined colonnades on every side but the vault
for k in range(4):
    c = 90 * k + 90
    if k == 0:
        for s in (-1, 1): fence(29.45, *sorted((c + s * 33.4, c + s * 32.0)))
        for s in (-1, 1): fence(29.45, *sorted((c + s * 33.4, c + s * 27)))
        continue
    fence(29.45, c - 33.4, c + 33.4, holes=.04)
    n = 5
    for i in range(n + 1): 
        a = c + (i - n / 2) * 8.2
    for i in range(n):
        a = c + (i - (n - 1) / 2) * 9.6
        ruin(a, 31.0, -.32, h=3.9 if i != 2 else 4.7, span=4.1, broken=(i == (k * 2) % 5 and i != 2))
    for s in (-1, 1):
        with ring(c + s * 28.6, 31.2, -.3): tree(0, 0, 1.25, 8)
        with ring(c + s * 4.8, 32.4, -.3): tree(0, 0, 1.0, 8)
# bridges
Bq = GAME['bridge']; BW = Bq['width']
for k in range(4):
    with at(0, 0, 0, pi / 4 + k * pi / 2):
        for i in range(6):
            y = 28.55 + i * 1.42
            for j in range(8):
                x = -BW + .72 + (j + .5) * (2 * BW - 1.44) / 8
                if math.hypot(x, y) > 28.0 and abs(x) > 3.4 or i > 0 or abs(x) > 3.4:
                    with tone(): box(stone, x, y, -.075 + random.uniform(-.008, .003), (2 * BW - 1.44) / 8 - .03, 1.40, .14, .022, seg=1)
        for s in (-1, 1):
            box(gold, s * 3.4, 32.2, -.012, .06, 8.2, .04, .006, seg=1)
            for i, y in enumerate((28.9, 30.95, 33.0, 35.05)):
                with at(s * (BW + .02), y): post_(top=False); (urn(0, 0, 1.06, .95) if i in (0, 3) else orb(0, 0, 1.06))
                if i < 3:
                    with at(s * (BW + .02), y + 1.025, 0, pi / 2): rail(1.6, .02)
            box(stone, s * (BW + .02), 32, -.25, .7, 8.4, .5, .05, seg=1); box(gold, s * (BW + .38), 32, -.16, .04, 8.4, .08, .01, seg=1)
        for y in (30.95, 33.6):
            prism(gold, [(-1.1, y), (0, y - 1.1), (1.1, y), (0, y + 1.1)], -.05, .006, .003)
            with col(ACCENT): prism(stone, [(-.95, y), (0, y - .95), (.95, y), (0, y + .95)], -.05, .012, .004)
            prism(gold, [(-.4, y), (0, y - .4), (.4, y), (0, y + .4)], -.05, .018, .003)
        with at(0, 32.2, -.5):       # the arch below
            for x in (-4.6, 0, 4.6):
                with at(x, 0, -4.4, pi / 2): arch(3.6, 1.0, depth=2.0, thick=.6, w=4.4, top=.2, n=11)
            box(stone, 0, 0, .10, 2 * BW, 8.6, .5, .04, seg=1)
cliff = [crag(33.0, 26, 3.0)]
def lawn(x, y): return not paved(x, y, .12) and math.hypot(x, y) < 27
def bush(x, y): return min(abs(math.hypot(x, y) - 26.7), abs(math.hypot(x, y) - 17.3)) < .5
VINES = [(a, 31.0 - .5, 5.6, 2.2) for a in (166, 171, 187, 194, 256, 262, 283, 351, 357, 8, 14)]; PETALS = 500
