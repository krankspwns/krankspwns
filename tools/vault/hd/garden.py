# One themed garden in the first corner. Local +y points away from the plaza; the lookout is at (0, 11.17).
G = 31.0; M[0] = Matrix.Translation((G, -G, 0)) @ Matrix.Rotation(-3 * pi / 4, 4, 'Z'); INV = M[0].inverted(); LOOK = 7.9 * 2 ** .5; loc = lambda p: (INV @ Vector((p['x'], -p['z'], 0))).xy
TILES = [loc(p) for p in GAME['ring']] if FIRE else []; near_tile = lambda x, y, d: any(math.hypot(x - t[0], y - t[1]) < d for t in TILES)
def lookout(x, y): return math.hypot(x, y - LOOK)
def bridge(x, y, m=0): return abs(x) < 5.7 + m and y < -7.44 + m      # the plaza's paving runs in here
def paved(x, y, m=0):
    r = math.hypot(x, y); n = 1.1 * mnoise.noise(Vector((x * .4, y * .4, 5)))
    if near_tile(x, y, 1.30 + m) or bridge(x, y, .62 - m * 3): return False
    if ICE and 4.0 < r < 8.2: return False
    return r < 5.4 + n + m or abs(x) < 2.6 + m and y < 0 or abs(x) < 1.8 + m and 0 < y < 7 or 6.3 + n * .4 - m < r < 7.7 + n * .6 + m or r > 10.7 - m
def world2(f): return lambda x, y, *k: (lambda v: f(v.x, v.y, *k))(INV @ Vector((x, y, 0)))
def lump(x, y):
    r = math.hypot(x, y)
    if ICE and 4.0 < r < 8.25: return -.12
    if near_tile(x, y, 1.22): return -.30
    if bridge(x, y, .5): return -.14
    return -.12 if paved(x, y, .2) else (-.03 if r < 10.6 else -.08) + .05 * mnoise.noise(Vector((x * .8, y * .8, 0)))
grid(11.55, lump, turf, .42)
with at(0, 12.16): grid(8.7, lambda x, y: -.16 + .16 * mnoise.noise(Vector((x * .5, y * .5, 2))) + (.35 * min(1, max(0, math.hypot(x, y) - 6) / 2)), turf, .6)
ok = world2(paved); EDGE = [4.02, 5.1, 6.2, 7.3, 8.4, 9.5, 10.6, 11.45]
for i, (a, b) in enumerate(zip(EDGE, EDGE[1:])): disc(a, b, 0, 1.25 + .1 * (i % 3), off=random.random(), ok=lambda x, y: ok(x, y) and lookout(*(INV @ Vector((x, y, 0))).xy) > 4.7, wob=.016)
q, z = steps(4.12, 6, .30, .16); disc(1.66, 2.36, z + .006, .95, wob=0, h=.2); emblem(1.6, z + .006); hoop(2.38, z - .012, .06, .026)
with at(0, LOOK): q, z = steps(4.9, 10, .30, .16); disc(1.2, 2.0, z + .006, 1.0, wob=0, h=.2); emblem(1.14, z + .006)
# rim, open towards the bridge and the lookout
for a0, a1 in ((-57, 61), (119, 237)): fence(11.75, a0, a1, holes=.10 if not FIRE else .3, step=2.1)
for o in GAME['grove'][['verdant', 'astral', 'glacier', 'inferno'].index(AREA)]:
    x, y = loc(o)
    if o['tree']: tree(x, y, random.uniform(.98, 1.14), 12)
    elif o['crystal']: gems_(x, y, 1.15 if ICE else .78, 8 if ICE else 6, GEM); rock(x + .3, y - .2, 0, .42, c=CRAG)
    elif o['r'] > .5:
        if FIRE: basalt(x, y, .62, 9, 1.0)
        else: rock(x, y, .12, .74, c=CRAG, sub=3)
    else: rock(x, y, .02, .44, c=CRAG)
for _ in range(34):
    a = random.uniform(0, tau); r = random.uniform(8.6, 11); x, y = r * cos(a), r * sin(a)
    if not paved(x, y, .3) and lookout(x, y) > 5.4: rock(x, y, 0, random.uniform(.06, .19), c=random.choice([CRAG] + TONES), sub=1)
# tall silhouettes outside the playable rim
if AREA in ('verdant', 'astral'):
    for a, b in ((8, 0), (28, 0), (48, 1), (172, 0), (152, 1), (132, 0), (-22, 1), (202, 0)): ruin(a, 13.0, -.3, h=3.4, span=3.5, broken=b)
    for a in (-42, 222, 18, 162): 
        with ring(a, 13.6, -.3): tree(0, 0, 1.35, 11)
if ICE:
    for a in (-46, -28, 6, 26, 47, 226, 208, 174, 154, 133):
        with ring(a, 13.0, -.4): gems_(0, 0, random.uniform(1.5, 2.6), 7, GEM); rock(.9, .3, .1, .9, c=CRAG)
    for a in (-10, 190): ruin(a, 13.0, -.3, h=3.4, span=3.5)
if FIRE:
    for a in (-46, -30, -14, 20, 38, 226, 210, 194, 160, 142):
        with ring(a, 13.2, -.4): basalt(0, 0, 1.5, 24, random.uniform(2.4, 4.6))
    for a, b in ((3, 0), (177, 0), (52, 1), (128, 1)): ruin(a, 13.0, -.3, h=3.3, span=3.5, broken=b)
    for a in (28, 152, -22, 202):
        with ring(a, 14.0, -.3): tree(0, 0, 1.3, 11)
    for x, y in TILES:
        with at(x, y): disc(1.13, 1.42, .012, .55, wob=.004, h=.3, gap=.01); hoop(1.14, -.02, .05, .04)
for s in (-1, 1):           # lamps by the lookout stair and the bridge
    for x, y in ((s * 4.9, 7.6), (s * 4.6, -9.6)):
        with at(x, y): lantern(1.9, {'verdant': 0x6dffb0, 'astral': 0xff9fd0, 'glacier': 0x8fe6ff, 'inferno': 0xff7a34}[AREA], 1.15)
for a in np.arange(20, 161, 14):        # the back terrace
    with at(8.1 * cos(radians(a)), 12.16 + 8.1 * sin(radians(a))): (basalt(0, 0, .9, 9, random.uniform(1, 2)) if FIRE else gems_(0, 0, random.uniform(.8, 1.3), 6, GEM) if ICE and random.random() < .7 else rock(0, 0, .1, random.uniform(.7, 1.2), c=CRAG, sub=3))
cliff = [crag(11.9, 17, 1.0)]
with at(0, 12.16): cliff.append(crag(8.8, 14, 9.0, -.5))
def lawn(x, y): v = INV @ Vector((x, y, 0)); r = math.hypot(v.x, v.y); return not paved(v.x, v.y, .1) and not bridge(v.x, v.y, .3) and (lookout(v.x, v.y) > 5.0 or v.y > 12) and not (FIRE and near_tile(v.x, v.y, 1.5)) and (r > 4.3) and not (ICE and r < 8.4)
def bush(x, y): v = INV @ Vector((x, y, 0)); r = math.hypot(v.x, v.y); return 9.6 < r < 11.3 or v.y > 13
VINES = [] if FIRE or ICE else [(a, 13.0 - .45, 4.9, 2.2) for a in (5, 11, 25, 31, 169, 176, 135, 129, 199, 205)]; PETALS = {'astral': 900, 'inferno': 700}.get(AREA, 160)
