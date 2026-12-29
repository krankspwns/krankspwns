# The landmark at the back of each garden, on the footprint of tools/vault/kingdom.py so nothing about play changes.
# Local axes: x right, -y towards the middle of the garden, z up; the origin is the top of the lookout, 1.6 above the lawn.
# Parts the game moves keep their own materials ("hammer_gold", "orbit0_gold", "core_globe").
exec(open(os.path.join(HD, 'vault.py')).read().split('# ---- mass behind everything')[0].split("M[0] = ")[0]); exec('M[0] = ' + open(os.path.join(HD, 'vault.py')).read().split('# ---- mass behind everything')[0].split('M[0] = ', 1)[1])
G = 31.0; M[0] = Matrix.Translation((G + 7.9, -G - 7.9, 1.6)) @ Matrix.Rotation(-3 * pi / 4, 4, 'Z'); globe = mat('globe', .2)
BLOCK[:] = TONES; GROUND = -1.66; CROWN_COL = {'verdant': 0x0f6a55, 'glacier': 0x17507e}.get(AREA, ACCENT)
def layer(name, start):
    for o in OBJ[start:]:
        b = o.data.materials[0].name; n = f'{name}_{b}'
        if n not in MATS: m = MATS[b].copy(); m.name = n; MATS[n] = m
        o.data.materials[0] = MATS[n]
def ngon(n, r, t=0): return [(r * cos((k + t) * tau / n), r * sin((k + t) * tau / n)) for k in range(n)]
def jewel(rx, ry, d, c, z=0, n=10):           # cut stone in a gold claw, in a `front` frame
    bm = bmesh.new(); rows = [[bm.verts.new((rx * s * cos((k + o) * tau / n), ry * s * sin((k + o) * tau / n), z + d * h)) for k in range(n)] for s, h, o in ((1, 0, 0), (1, .35, 0), (.80, .75, .5), (.48, 1, 0))]
    for a, b in zip(rows, rows[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    with col(c): new(bm, gem)
    bm = bmesh.new(); m = 32; rows = [[bm.verts.new(((rx + w) * cos(k * tau / m), (ry + w) * sin(k * tau / m), z + h)) for k in range(m)] for w, h in ((.13, -.02), (.12, .10), (.05, .16), (-.02, .10))]
    for a, b in zip(rows, rows[1:]):
        for k in range(m): bm.faces.new((a[k], a[(k + 1) % m], b[(k + 1) % m], b[k]))
    new(bm, gold, True)
    for k in range(4):
        a = (k + .5) * tau / 4; stud((rx + .05) * cos(a), (ry + .05) * sin(a), z + .10, .07)
def medal(R, z=0):           # royal badge, in a `front` frame
    with col(CROWN_COL): prism(enamel, ngon(48, R * .90), z - .5, z + .10, .02)
    turn(gold, rolled(R, R * .20, z, z + .34, 7), 56); turn(gold, rolled(R * .78, R * .04, z + .08, z + .16, 4), 56); turn(stone, [(R * 1.10, z - .55), (R * 1.14, z - .5), (R * 1.14, z + .02), (R * 1.08, z + .12)], 56, False)
    for k in range(24): stud(R * cos(k * tau / 24), R * sin(k * tau / 24), z + .30, .055)
    for k in range(24):
        a = k * tau / 24; w = .022; r = R * (.72 if k % 2 else .62); prism(gold, [(R * .46 * cos(a - w), R * .46 * sin(a - w)), (r * cos(a), r * sin(a)), (R * .46 * cos(a + w), R * .46 * sin(a + w))], z + .08, z + .13, 0)
    with at(0, -R * .05, z + .08): crown(R * .46, 0, .24)
def gate(gems):
    for s in (-1, 1):
        with at(s * 3.55, 0):
            with pale(): prism(stone, ngon(8, 1.80, .5), GROUND, -.62, .08); prism(stone, ngon(8, 1.66, .5), -.60, .12, .07)
            for k in range(8):
                with block(): slab(.7, 1.50, (k + .02) * tau / 8, (k + 1.02) * tau / 8, .14, .72, b=.05)
            turn(gold, [(1.36, .72), (1.46, .74), (1.47, .82), (1.40, .88), (1.30, .90)], 40)
            for j in range(4):
                for k in range(9):
                    with block(): slab(.55, 1.20 + random.uniform(-.02, .025), (k + .5 * (j % 2)) * tau / 9, (k + 1 + .5 * (j % 2)) * tau / 9, .90 + j * .60, 1.49 + j * .60, b=.04, gap=.012)
            turn(gold, [(1.20, 3.28), (1.31, 3.32), (1.31, 3.40), (1.20, 3.44)], 40)
            with pale(): lathe(stone, 0, 0, 3.42, [(1.16, 0), (1.18, .10), (1.30, .24), (1.52, .36), (1.56, .42)], 32); prism(stone, ngon(8, 1.80, .5), 3.84, 4.06, .05); prism(stone, ngon(8, 1.68, .5), 4.06, 4.28, .06)
            with col(CROWN_COL): prism(enamel, ngon(8, 1.74, .5), 4.10, 4.22, .01)
            for k in range(12):                  # curled leaves under the block
                a = k * tau / 12
                with at(cos(a) * 1.18, sin(a) * 1.18, 3.42, a - pi / 2): tube(gold, [Vector((0, 0, 0)), Vector((0, .05, .14)), Vector((0, .16, .28)), Vector((0, .28, .33)), Vector((0, .33, .26))], [.05, .085, .075, .05, .02], 6)
            with front(0, -1.16, 2.12):
                with pale(): prism(stone, [(-.56, -1.12), (.56, -1.12), (.56, .62), (.30, 1.02), (0, 1.18), (-.30, 1.02), (-.56, .62)], -.4, .16, .05)
                with col(CROWN_COL): prism(enamel, [(-.42, -.98), (.42, -.98), (.42, .56), (.22, .86), (0, .99), (-.22, .86), (-.42, .56)], 0, .20, .02)
                jewel(.27, .56, .26, gems[0], .20)
                for y in (-.80, .80): stud(0, y, .20, .07)
    with front(0, 0, 3.86):
        n = 15
        for i in range(n):
            a, b = pi * i / n, pi * (i + 1) / n; hi = i % 2
            with block(): slab(2.80, 4.16, a, b, -1.0, 1.0 + .10 * hi, gap=.018, b=.06, jit=.015, seg=3)
            with col(CROWN_COL): slab(2.62, 2.78, a, b, -.92, 1.02, enamel, gap=.012, b=.02, jit=0, seg=3)
        for i in range(21):
            a, b = pi * i / 21, pi * (i + 1) / 21
            with pale(): slab(4.18, 4.52, a, b, -1.05, 1.22, gap=.008, b=.07, jit=0, seg=2)
        for r, w, z0, z1 in ((2.80, .13, .98, 1.16), (4.20, .13, 1.08, 1.30), (4.52, .10, .9, 1.02)):
            k = 48; bm = bmesh.new(); rows = [[bm.verts.new((q * cos(pi * i / k), q * sin(pi * i / k), z)) for q, z in rolled(r, w, z0, z1, 6)] for i in range(k + 1)]
            for p, q in zip(rows, rows[1:]):
                for j in range(6): bm.faces.new((p[j], q[j], q[j + 1], p[j + 1]))
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            if sum(f.normal.z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
            new(bm, gold, True)
        for i in (1, 3, 5, 9, 11, 13):
            a = pi * (i + .5) / n
            with at(3.48 * cos(a), 3.48 * sin(a), 1.10, a - pi / 2): jewel(.25, .36, .24, gems[i % len(gems)])
        for i in (2, 4, 10, 12): a = pi * (i + .5) / n; stud(3.48 * cos(a), 3.48 * sin(a), 1.0, .15)
        with pale(): prism(stone, [(-1.0, 2.70), (1.0, 2.70), (1.45, 4.9), (-1.45, 4.9)], -1.05, 1.15, .08)
        with at(0, 4.38, 1.25): medal(1.52)
ferns, palms, firs, tails = [], [], [], []
if AREA == 'verdant':
    gate([0x46f0b4, 0x36d8c8, 0x7dffb0])
    for s in (-1, 1):
        with at(s * 6.75, 2.05):                # a ruined garden wall
            courses(4.3, 1.3, GROUND, .5, .62, bw=1.25); courses(4.1, 1.15, .5, 2.1, .56, bw=1.1)
            for x, h in ((-1.45, .62), (-.35, .34), (1.3, .95)):
                with tone(): box(stone, x, 0, 2.1 + h / 2, 1.05, 1.1, h, .05)
            with pale(): box(stone, 0, -.05, .50, 4.5, 1.5, .18, .05)
            for x in (-1.1, 1.1):
                with front(x, -.62, .1): jewel(.16, .22, .14, 0x46f0b4); 
        for x, y, r in ((8.9, .7, .8), (4.9, .9, .5), (8.2, -.6, .45), (6.0, -.2, .38)): rock(s * x, y, GROUND + .2, r, c=CRAG)
        a, b = Vector((s * 5.9, -.35, GROUND - .1)), Vector((s * 7.16, -1.22, 9.0)); pts, rad = [], []; N_ = 46          # ringed palm trunk
        for i in range(N_ + 1): t = i / N_; pts.append(a.lerp(b, t) + Vector((s * .55 * sin(pi * t) * -1, 0, 0))); rad.append((.56 - .24 * t ** .8 + .16 * max(0, 1 - t * 9)) * (1.10 if i % 2 else .96))
        tube(bark, pts, rad, 12, .10); palms.append((pts[-1] + Vector((0, 0, .06)), s))
        for k in range(7):
            q = k * tau / 7
            with col(0x8a5a2c): lathe(cloth, pts[-1].x + .42 * cos(q), pts[-1].y + .42 * sin(q), pts[-1].z - .55 - .12 * (k % 3), [(.02, 0), (.20, .06), (.27, .22), (.22, .40), (.02, .48)], 9)
        ferns += [(s * (4.9 + .42 * i), 2.0 + .3 * cos(i * 4), 2.15 + (.55 if i % 3 == 0 else .2), 1.0 + .3 * sin(i * 3)) for i in range(9)] + [(s * (4.7 + .5 * i), .9 + .35 * sin(i * 5), GROUND + .05, .95) for i in range(9)]
        tails += [((s * (4.8 + .55 * i), 1.42, 2.3), (0, -1, 0), 1.6 + .9 * (i % 3)) for i in range(8)]
        for i in range(9): q = .22 + .115 * i; tails.append(((s * 4.35 * cos(q), -1.26, 3.86 + 4.35 * sin(q)), (0, -1, 0), .5 + .55 * (i * 7 % 4)))
        for q in (.6, 1.2, 1.9, 2.5, 3.7, 4.4, 5.0, 5.6): tails.append(((s * 3.55 + 1.64 * cos(q), 1.64 * sin(q), 4.3), (cos(q), sin(q), 0), .8 + 1.2 * (q * 7 % 1)))
if AREA == 'glacier':
    ICES = [0x7fd0ff, 0xa8e4ff, 0x5fb2f2, 0xc4f0ff]; gate([0x56c8ff, 0x8be6ff, 0x3f9cf5])
    for s in (-1, 1):
        for i, h in enumerate((9.4, 13.1, 9.7, 6.5)):
            x = s * (4.95 + i * 1.2); shard(x, 2.3 + .9 * cos(i * 4), GROUND, 1.02 - .06 * i, h + 1.4, s * 0 + .05, 0, ICES[i % 3])
            for k in range(3): shard(x + s * (.5 - .5 * k), 1.6 - .5 * k, GROUND, .56 - .07 * k, (h + 1) * (.52 - .12 * k), .16 + .09 * k, s * (.5 + .8 * k), ICES[(i + k + 1) % 4])
            shard(x, -.9, GROUND, .44, 3.6 + 1.1 * (i % 3), .20, s * (.4 + .3 * i), ICES[(i + 2) % 4])
            for k in range(2): shard(x + s * .43 * k, -1.7 - .5 * k, GROUND, .26, 1.7 + 1.1 * sin(i * 4 + k) ** 2, .42, s * (.2 + .9 * k), ICES[3])
            rock(x + .3, .2, GROUND + .15, .75, c=CRAG)
        for i in range(12):                     # icicles under the arch
            q = .16 + .098 * i; x, z = s * 2.62 * cos(q), 3.86 + 2.62 * sin(q); L = .35 + .75 * abs(cos(5 * i))
            with col(ICES[i % 4]): turned(gem, x, -.80 + .75 * (i % 3), z - L, [(.004, 0), (.035, L * .3), (.075, L * .75), (.13, L + .05)], 6, None, False)
        for j, (x, y, h) in enumerate(((6.4, -1.9, 5.5), (8.7, -3.6, 4.0), (6.6, -5.0, 3.0))):
            p = Vector((s * x, y, GROUND)); tube(bark, [p, p + Vector((0, 0, h * .5)), p + Vector((0, 0, h * .95))], [.075 * h * .5, .05 * h * .5, .015], 8, .15); firs.append((p, h, j * 2.1 + s))
if AREA == 'astral':
    MARBLE = [0xf0e6f4, 0xe2d3ee, 0xd3c2e4]; NIGHT = 0x2a1458
    q = 26
    for r0, r1, z0, z1, n in ((3.6, 4.79, GROUND, .10, 18), (3.0, 4.42, .12, .50, 16), (2.2, 3.66, .52, .86, 14)):
        for k in range(n):
            with col(random.choice(MARBLE)): slab(r0, r1, k * tau / n, (k + 1) * tau / n, z0, z1, gap=.012, b=.05, jit=.004, seg=3)
    for r, z, w in ((4.42, .50, .10), (3.66, .86, .10), (3.58, 1.52, .14)): turn(gold, [(r - w * .2, z - .02), (r + w * .5, z + .02), (r + w * .55, z + .10), (r, z + .15), (r - w, z + .13)], 72)
    with col(NIGHT): turn(enamel, [(3.42, .84), (3.42, 1.54)], 72); turn(enamel, [(4.80, .10), (4.60, .125), (4.42, .13)], 72)
    for j in range(24):                         # the zodiac band between little gilded posts
        a = j * tau / 24
        with at(3.42 * cos(a), 3.42 * sin(a), .86, a + pi / 2):
            if j % 2 == 0: lathe(gold, 0, -.14, 0, [(.13, 0), (.13, .05), (.07, .10), (.10, .24), (.12, .34), (.07, .46), (.12, .58), (.14, .66)], 10)
            else:
                with front(0, -.01, .34):
                    m = 5 + j % 4; prism(gold, [((.17 if k % 2 == 0 else .07) * cos(k * pi / m + pi / 2), (.17 if k % 2 == 0 else .07) * sin(k * pi / m + pi / 2)) for k in range(2 * m)], 0, .05, 0)
                    turn(gold, rolled(.24, .025, 0, .03, 3), 28)
    for k in range(12):
        with col(random.choice(MARBLE)): slab(2.0, 3.50, k * tau / 12, (k + 1) * tau / 12, 1.64, 1.86, gap=.010, b=.05, jit=.003, seg=3)
    with col(NIGHT): turn(enamel, [(3.10, 1.86), (2.92, 2.02), (2.35, 2.22), (1.65, 2.42), (1.18, 2.70), (.92, 3.10), (.84, 3.42)], 72)
    for k in range(12):                         # gilded ribs up the dome
        a = k * tau / 12; prof = [(3.12, 1.88), (2.94, 2.05), (2.37, 2.25), (1.67, 2.45), (1.20, 2.73), (.94, 3.12), (.86, 3.42)]; tube(gold, [Vector((r * cos(a), r * sin(a), z)) for r, z in prof], [.07, .07, .06, .055, .05, .045, .04], 6)
        for r, z in ((2.62, 2.18), (1.95, 2.40)): b = a + pi / 12; stud(r * cos(b), r * sin(b), z - .02, .10)
    for z, r in ((3.38, .88), (3.62, 1.12)): turn(gold, [(r - .15, z - .06), (r, z - .05), (r + .06, z + .03), (r, z + .11), (r - .2, z + .12)], 40)
    for k in range(5):                          # claws that carry the globe
        a = k * tau / 5; tube(gold, [Vector((r * cos(a), r * sin(a), z)) for r, z in ((.95, 3.62), (1.38, 3.85), (1.72, 4.2), (1.85, 4.62), (1.76, 4.92))], [.15, .15, .12, .09, .03], 8)
    with col(0xd06cff): turned(gem, 0, 0, 3.66, [(.8, 0), (.62, .28), (.25, .62), (.02, .72)], 8, None, False)
    PUR = [0x9a5cf5, 0xb06cf7, 0x8468f2, 0xc47cf5, 0xe08cff]
    for s in (-1, 1):
        for i, (x, y, h) in enumerate(((6.0, 1.0, 8.6), (7.1, -3.5, 6.2), (4.95, -2.1, 4.4))):
            for k in range(8):
                a = k * 2.4 + i; d = .30 * h * .16 * k ** .6; shard(s * x + d * cos(a), y + d * sin(a), GROUND, h * (.108 - .009 * k), h * (1 - .105 * k) * random.uniform(.92, 1.06), .05 + .055 * k, a + pi / 2, PUR[(k + i) % 5])
            rock(s * (x + .7), y - .5, GROUND + .1, .7, c=CRAG); rock(s * (x - .5), y - .8, GROUND + .1, .45, c=CRAG)
    q = len(OBJ)                                # the star globe in its cage
    with at(0, 0, 7.35):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=28, radius=2.78); new(bm, globe, True)
        for tilt in (('X', pi / 2), ('Y', pi / 2)):
            with at(0, 0, 0, .3, tilt=tilt): turn(gold, [(2.80, -.09), (2.93, -.09), (2.96, 0), (2.93, .09), (2.80, .09)], 80)
        turn(gold, [(2.80, -.13), (2.95, -.13), (3.0, 0), (2.95, .13), (2.80, .13)], 80)
        for k in range(36): a = k * tau / 36; box(gold, 2.99 * cos(a), 2.99 * sin(a), 0, .05, .03 if k % 3 else .07, .17, .008, ('Z', a), seg=1)
        for z in (-1, 1): lathe(gold, 0, 0, z * 3.0, [(.05, -.26), (.26, -.2), (.30, 0), (.26, .2), (.05, .26)], 14)
    layer('core', q)
    for i in range(3):                          # three planets' orbits, one inside the other
        r = 3.73 + i * .65; q = len(OBJ)
        with at(0, 0, 7.35):
            turn(gold, [(r - .15, -.07), (r - .13, -.12), (r + .13, -.12), (r + .16, -.07), (r + .16, .07), (r + .13, .12), (r - .13, .12), (r - .15, .07), (r - .15, -.07)], 96, False)
            with col(NIGHT):
                for z in (-1, 1): turn(enamel, [(r - .09, z * .124), (r + .09, z * .124)][::-1 if z > 0 else 1], 96)
            for k in range(60): a = k * tau / 60; box(gold, r * cos(a), r * sin(a), 0, .20 if k % 5 == 0 else .11, .022, .27, .004, ('Z', a), seg=1)
            for j in range(4):
                a = j * pi / 2 + i; x, y = r * cos(a), r * sin(a); big = j == 0
                with at(x, y, 0, a):
                    for z in (-1, 1): lathe(gold, 0, 0, z * .22, [(.10, -.12), (.20, -.03), (.20, .03), (.10, .12)], 12)
                    with col([0xffb05c, 0x64d8ff, 0xff7fc0][i] if big else 0xe8c8ff): bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2 if big else 1, radius=.42 if big else .24); new(bm, gem)
                    if big: turn(gold, [(.44, -.03), (.52, -.03), (.52, .03), (.44, .03)], 28)
        layer('orbit%d' % i, q)
if AREA == 'inferno':
    IRONS = [0x3a3038, 0x463840, 0x524049]; HOT = 0xff4a0c
    def columns(x, y, r, h, hot=False):       # a clump of basalt columns
        for i in range(7):
            a = i * 2.4 + x; d = r * .62 * (0 if i == 0 else 1); w = r * random.uniform(.40, .48); k = h * (1 if i == 0 else random.uniform(.66, .96)); u, v = x + d * cos(i * tau / 6), y + d * sin(i * tau / 6)
            with at(u, v, GROUND, random.uniform(-.1, .1), tilt=('X', random.uniform(-.03, .03))):
                with col(random.choice([0x6e5a62, 0x5c4a54, 0x7c666e])): prism(stone, ngon(6, w), 0, k * .565, .05); prism(stone, ngon(6, w * .97, .06), k * .615, k, .06)
                if i % 3 == 0:
                    with col(HOT): prism(gem, ngon(6, w * .93), k * .55, k * .63, 0)
    for s in (-1, 1):
        for i in range(8): columns(s * (2 + i * .91), 2 + cos(i * 4), .82, 1.5 + 2.9 + 3 * sin(i * .74) ** 2)
        for i in range(11): columns(s * (5.85 + i % 3 * .99), -1 - i * .57, .70, 1.75 + 2.3 * cos(i * 1.43) ** 2)
    # the forge
    with at(0, -.6): 
        for k, (w, d, z0, z1, h) in enumerate(((7.0, 4.3, GROUND, -.10, .5), (6.55, 3.85, -.10, 1.72, .45))): 
            with col(IRONS[k]): 
                for y in (-1, 1): courses(w, .5, z0, z1, h, y=y * (d / 2 - .25), bw=.95)
                for x in (-1, 1):
                    with at(x * (w / 2 - .25), 0, 0, pi / 2): courses(d - .5, .5, z0, z1, h, bw=.95)
        with col(HOT): box(gem, 0, -1.95, .82, 4.6, .08, 1.35, .01, seg=1)
        with front(0, -2.06, .82):
            for x in np.linspace(-2.2, 2.2, 12):
                with col(0x2a2228): box(stone, x, 0, 0, .13, 1.45, .16, .03, seg=1)
            with col(0x2a2228):
                for y in (-.72, .72): box(stone, 0, y, .04, 4.9, .20, .24, .04)
                for x in (-2.42, 2.42): box(stone, x, 0, .04, .20, 1.6, .24, .04)
            for x in (-2.42, -1.2, 0, 1.2, 2.42):
                for y in (-.72, .72): stud(x, y, .15, .075)
        for s in (-1, 1):
            for y in (-1.0, .9):
                with at(s * 3.28, y): box(gold, s * .02, 0, .85, .14, .40, 1.75, .03); [stud(s * .02, 0, 1.78, .09)]
    with at(0, -.55):                        # anvil table
        with col(0x5b4a52): box(stone, 0, 0, 1.86, 7.45, 4.3, .30, .08); 
        with col(0x6e5a60): box(stone, 0, 0, 2.10, 7.05, 4.0, .22, .06)
        for y in (-1, 1): box(gold, 0, y * 2.16, 1.86, 7.3, .06, .12, .02, seg=1)
        for x in (-1, 1): box(gold, x * 3.74, 0, 1.86, .06, 4.1, .12, .02, seg=1)
        for k in range(15): stud(-3.3 + k * .47, -2.0, 2.02, .07) if 0 else None
        with front(0, -2.19, 1.86):
            for k in range(15):
                x = -3.36 + k * .48; prism(gold, [(x + .08 * cos(j * pi / 2), .08 * sin(j * pi / 2)) for j in range(4)], 0, .05, .01)
        for k in range(16): a = k * tau / 16; stud(1.5 * cos(a), 1.5 * sin(a) - .45, 2.20, .06)
        with at(0, -.45): turn(gold, [(1.62, 2.19), (1.60, 2.25), (1.38, 2.25), (1.36, 2.19)], 48); lathe(gold, 0, 0, 2.18, [(1.12, 0), (1.10, .10), (.96, .16), (.92, .22)], 28)
    # ---- the Sunbreaker ----
    q = len(OBJ); LEATHER, OXBLOOD, SOOT = 0x5a2c1a, 0x9c241c, 0x4a3a44
    with at(0, -1, 2.24, tilt=('Y', .3)):
        with col(LEATHER): turned(cloth, 0, 0, 0, [(.60, 0), (.58, .5), (.50, 1.0), (.49, 5.6), (.56, 6.1)], 20)
        for k in range(26):                      # wound leather, each turn lapping the last
            z = .95 + k * .175
            with col(LEATHER if k % 2 else 0x74402a): turned(cloth, 0, 0, z, [(.49, 0), (.565, .03), (.575, .11), (.50, .19)], 16)
        lathe(gold, 0, 0, -.05, [(.70, 0), (.86, .08), (.88, .34), (.74, .44), (.70, .62), (.60, .70), (.56, .82)], 24)
        for z in (2.3, 3.9): lathe(gold, 0, 0, z, [(.56, 0), (.66, .05), (.68, .16), (.66, .27), (.56, .32)], 24)
        lathe(gold, 0, 0, 5.5, [(.56, 0), (.66, .06), (.64, .22), (.76, .42), (.98, .58), (1.02, .72)], 24)
        H = 7.92
        with col(SOOT): box(stone, 0, 0, H, 5.2, 3.0, 3.35, .28, seg=3)
        for y in (-1, 1):                        # framed faces with the crown in relief
            with at(0, 0, H, 0 if y < 0 else pi), front(0, -1.50, 0):
                with col(OXBLOOD): prism(enamel, [(-2.1, -1.25), (2.1, -1.25), (2.35, -1.0), (2.35, 1.0), (2.1, 1.25), (-2.1, 1.25), (-2.35, 1.0), (-2.35, -1.0)], 0, .10, .03)
                for w, h, t in ((4.75, 2.55, .17), (4.15, 1.95, .06)):
                    for s in (-1, 1): box(gold, 0, s * h / 2, .10, w - .3, t, .20, .04); box(gold, s * w / 2, 0, .10, t, h - .3, .20, .04)
                    for s in (-1, 1):
                        for v in (-1, 1): box(gold, s * (w / 2 - .09), v * (h / 2 - .09), .10, t, .42, .20, .04, ('Z', s * v * pi / 4))
                with at(0, .02, .10): crown(.86, 0, .30)
                for s in (-1, 1):                # scrolls either side
                    for v in (-1, 1): tube(gold, [Vector((s * (1.28 + .36 * t * cos(5.6 * t + .4)), v * (.30 + .34 * t * sin(5.6 * t + .4)), .13)) for t in np.linspace(.12, 1, 16)], [.045] * 16, 5)
                    jewel_ = at(s * 1.72, 0, .10)
                    with jewel_: jewel(.15, .15, .14, HOT)
        for z in (-1, 1): box(gold, 0, 0, H + z * 1.68, 4.4, 2.2, .10, .04); 
        lathe(gold, 0, 0, H + 1.70, [(.75, 0), (.70, .12), (.45, .20), (.40, .34), (.16, .46), (.02, .60)], 20)
        oct_ = lambda r, f=.5: [(r * x, r * y) for x, y in ((1, f), (f, 1), (-f, 1), (-1, f), (-1, -f), (-f, -1), (f, -1), (1, -f))]
        for s in (-1, 1):                        # striking heads: collar, glowing seam, stepped faces
            with at(s * 2.55, 0, H, tilt=('Y', s * pi / 2)):
                prism(gold, oct_(1.78), -.12, .24, .06)
                with col(HOT): prism(gem, oct_(1.70), .22, .40, 0)
                with col(SOOT): prism(stone, oct_(2.02), .38, 1.30, .16)
                prism(gold, oct_(2.10), .52, .68, .05); prism(gold, oct_(2.10), 1.02, 1.18, .05); prism(gold, oct_(1.72), 1.28, 1.44, .08)
                with col(0x6a565c): prism(stone, oct_(1.52), 1.42, 1.58, .06)
                turn(gold, rolled(.95, .10, 1.56, 1.66, 5), 40)
                for k in range(8):
                    a = (k + .5) * tau / 8; stud(1.34 * cos(a), 1.34 * sin(a), 1.57, .10)
                    prism(gold, [(.42 * cos(k * tau / 8 - .16), .42 * sin(k * tau / 8 - .16)), (.84 * cos(k * tau / 8), .84 * sin(k * tau / 8)), (.42 * cos(k * tau / 8 + .16), .42 * sin(k * tau / 8 + .16))], 1.56, 1.63, 0)
                stud(0, 0, 1.56, .30)
                for k in range(8):               # rivets round the head
                    a = k * tau / 8
                    with at(1.86 * cos(a) * (1 if k % 2 == 0 else 1.0), 1.86 * sin(a), .85, a, tilt=('Y', pi / 2)): stud(0, 0, .10 if k % 2 else .15, .11)
    layer('hammer', q)
def plant():
    F = M[0]; R3 = F.to_3x3()
    for p, s in palms: put('palm', F @ p, UP, 4.4, s * .7)
    for p, h, a in firs: put('fir', F @ p, UP, h, a)
    for x, y, z, s in ferns: put('fern', F @ Vector((x, y, z)), UP, s, RNG.uniform(0, 6.28))
    for p, o, L in tails: vine(F @ Vector(p), R3 @ Vector(o), L)
# the lookout and lawn: they bounce light but belong to the garden's own model
fl = bpy.data.meshes.new('floor'); n = 40; V_ = [F_ for r, z in ((14, -1.62), (4.9, -1.62), (2.2, -.04), (.01, -.04)) for F_ in [(r * cos(k * tau / n), r * sin(k * tau / n), z) for k in range(n)]]
fl.from_pydata([M[0] @ Vector(v) for v in V_], [], [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for j in range(3) for k in range(n)]); fl.materials.append(stone); COL.objects.link(bpy.data.objects.new('floor', fl))
cliff = []; VINES = []; PETALS = 0; lawn = bush = lambda x, y: False
