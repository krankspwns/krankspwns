# The corridor bay and the lounge, built from the same woods, papers and brass as the sleeper cabin.
# python carriage.py OUT hall|inner|lounge [preview|quick|bake] [samples]
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); SET = sys.argv.pop(2)
SRC = open(os.path.join(HERE, 'cabin.py')).read(); SRC = SRC[:SRC.index('# ---------- the room ----------')]
SRC = SRC.replace('n = 14; bm', 'n = 8; bm').replace('folds * 8, 14', 'folds * 5, 5' if SET == 'lounge' else 'folds * 6, 3').replace('seg=2)', 'seg=1)')   # repeated or seen from further away
exec(SRC)
NAME = SET; K = 1.48   # travellers are 1.45 tall here, .98 in the cabin model
def saloon():
    w, h = 2048, 864; im = Image.new('RGB', (w, h), '#4c0f22'); d = ImageDraw.Draw(im); x = 0
    for t, c in ((10, '#d2a45c'), (18, '#2a0d1c'), (44, '#143c48'), (7, '#d2a45c'), (22, '#7d1c34'), (6, '#d2a45c'), (0, '#5b1429')):
        d.rectangle([x, x, w - x, h - x], fill=c); x += t
    for i in range(64):         # flowers along the teal border
        for px, py in ((28 + (i + .5) * (w - 56) / 64, 50), (28 + (i + .5) * (w - 56) / 64, h - 50)): star(d, px, py, 15, '#c99a56'); star(d, px, py, 7, '#7d1c34')
    for i in range(1, 25):
        for px in (50, w - 50): py = 28 + (i + .5) * (h - 56) / 26; star(d, px, py, 15, '#c99a56'); star(d, px, py, 7, '#7d1c34')
    for j in range(-1, 8):      # quiet trellis so travellers stand out against it
        for i in range(-1, 20):
            px, py = 164 + i * 108 + (j % 2) * 54, 140 + j * 98
            if x + 40 < px < w - x - 40 and x + 34 < py < h - x - 34: star(d, px, py, 26, '#701c36'); star(d, px, py, 9, '#a87a44')
    for cx, s in ((w / 2, 1), (w * .2, .62), (w * .8, .62)):
        cy = h / 2
        for rr, c in ((236, '#d2a45c'), (229, '#143c48'), (196, '#d2a45c'), (190, '#3a0b1b')): d.ellipse([cx - rr * s, cy - rr * s, cx + rr * s, cy + rr * s], fill=c)
        for k in range(24): a = k * math.tau / 24; star(d, cx + math.cos(a) * 212 * s, cy + math.sin(a) * 212 * s, 13 * s, '#c99a56')
        for n, r1, c in ((16, 168, '#7d1c34'), (16, 128, '#a87a44'), (8, 116, '#143c48'), (8, 74, '#d2a45c'), (8, 58, '#7d1c34')): petals(d, cx, cy, n, r1 * s, c)
        d.ellipse([cx - 20 * s, cy - 20 * s, cx + 20 * s, cy + 20 * s], fill='#e2bd77')
    return im.filter(ImageFilter.GaussianBlur(.7))
def star(d, x, y, r, c): d.polygon([(x + math.cos(k * math.pi / 4) * r * (1 if k % 2 == 0 else .45), y + math.sin(k * math.pi / 4) * r * (1 if k % 2 == 0 else .45)) for k in range(8)], fill=c)
def petals(d, cx, cy, n, r, c):
    for k in range(n):
        a = k * math.tau / n + (math.pi / n if n == 16 else 0); b = math.pi / n * .92; d.polygon([(cx, cy), (cx + math.cos(a - b) * r * .72, cy + math.sin(a - b) * r * .72), (cx + math.cos(a) * r, cy + math.sin(a) * r), (cx + math.cos(a + b) * r * .72, cy + math.sin(a + b) * r * .72)], fill=c)
def stripe():
    n = 512; im = Image.new('RGB', (n, n), '#5b1429'); d = ImageDraw.Draw(im)
    for e, c in ((0, '#2a0d1c'), (16, '#d2a45c'), (24, '#143c48'), (66, '#d2a45c'), (73, '#5b1429')): d.rectangle([0, e, n, n - e], fill=c)
    for i in range(8):
        for y in (45, n - 45): star(d, i * 64 + 32, y, 14, '#c99a56')
    for i in range(4):
        star(d, i * 128 + 64, 256, 74, '#7d1c34'); star(d, i * 128 + 64, 256, 40, '#a87a44'); star(d, i * 128 + 64, 256, 20, '#143c48')
        for y in (142, 370): star(d, (i * 128) % n, y, 34, '#701c36'); star(d, i * 128, y, 11, '#a87a44'); star(d, n, y, 34, '#701c36'); star(d, n, y, 11, '#a87a44')
    return im
def point(p, power, color=(1, .60, .28), r=.09):
    l = bpy.data.lights.new('l', 'POINT'); l.energy = power; l.color = color; l.shadow_soft_size = r; o = bpy.data.objects.new('l', l); o.location = p; COL.objects.link(o)
def sconce(x, y, z, ny=-1, power=34, ghosts=()):
    box(brass, x, y + ny * .02, z, .17, .04, .46, .015); box(brass, x, y + ny * .05, z - .26, .1, .05, .07, .01); c = y + ny * .2; rod(brass, (x, y, z - .1), (x, c, z - .13), .018)
    lathe(brass, x, c, z - .15, [(.03, -.07), (.045, -.05), (.08, 0), (.09, .03)], 22); lathe(shade, x, c, z - .11, [(.09, 0), (.13, .09), (.14, .21), (.105, .36)], 26)
    for dx in (0, *ghosts): point((x + dx, c + ny * .06, z + .1), power)
def panel(m, x, y, z, w, h, t=.045):   # raised, mitred wall panel facing -y
    box(m, x, y - .012, z, w, .024, h, .01)
    for sx in (-1, 1): box(m, x + sx * (w / 2 - t / 2), y - .035, z, t, .05, h, .014)
    for sz in (-1, 1): box(m, x, y - .035, z + sz * (h / 2 - t / 2), w, .05, t, .014)
def papered(x0, x1, y, z0, z1, rep=.95):
    plane(wall_, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(x0 / rep, z0 / rep), (x1 / rep, z0 / rep), (x1 / rep, z1 / rep), (x0 / rep, z1 / rep)])
def beading(x0, x1, y, z0, z1, t=.022):
    for z in (z0, z1): box(brass, (x0 + x1) / 2, y - .008, z, x1 - x0, .018, t, .006)
    for x in (x0, x1): box(brass, x, y - .008, (z0 + z1) / 2, t, .018, z1 - z0 + t, .006)
def diamond(m, x, y, z, r, d=.03):
    bm = bmesh.new(); v = [bm.verts.new((x + a * r, y + s * d / 2, z + b * r)) for s in (-1, 1) for a, b in ((1, 0), (0, 1), (-1, 0), (0, -1))]
    bm.faces.new(v[:4]); bm.faces.new(v[4:][::-1])
    for i in range(4): bm.faces.new((v[i], v[4 + i], v[4 + (i + 1) % 4], v[(i + 1) % 4]))
    return new(bm, m)

runner = mat('runner', 0x7d1c34, 'matte', .95, image('saloon', stripe())) if SET != 'lounge' else mat('runner', 0x7d1c34, 'matte', .95, image('aisle', stripe()))
if SET == 'hall':
    # One bay, 4.4 wide, wall face at y = 0 looking down -y. Bays repeat along x.
    STILL = ('wall', 'deck'); SIZES = {'deck': .5, 'move': .5}; TWICE = ('wall', 'move'); B, G = 2.2, .93
    hidden = lambda c, n: abs(c.x) > B - .002 and abs(n.x) > .9 or c.z < -.01 or c.z > 3.62 or c.y > .03 and n.y > .5 and abs(c.x) > G + .12 or c.y > 1.02
    cur[0] = 'wall'
    for s in (-1, 1):
        a, b = sorted((s * (G + .12), s * B)); m = (a + b) / 2; w = b - a
        papered(a, b, 0, 1.2, 3.02); box(dark, m, -.02, .6, w, .04, 1.2, 0); panel(wood, s * 1.60, -.04, .64, .86, .72); box(dark, m, -.05, .09, w, .1, .18, .02); box(wood, m, -.06, 1.2, w, .11, .07, .02); box(brass, m, -.115, 1.2, w, .012, .02, .004)
        beading(s * 1.60 - .44, s * 1.60 + .44, 0, 1.38, 2.84)
        # half pilaster at the joint, meeting its twin on the next bay
        box(wood, s * 2.12, -.09, 1.62, .16, .18, 3.0, .02); box(brass, s * 2.12, -.186, 1.62, .03, .014, 2.5, .004); box(dark, s * 2.11, -.1, .14, .2, .22, .28, .02); box(wood, s * 2.11, -.1, 3.02, .2, .22, .12, .02)
        # deep door jamb with fluting
        box(wood, s * (G + .06), -.05, 1.42, .14, .2, 2.84, .022); box(brass, s * (G + .06), -.155, 1.42, .022, .012, 2.6, .004); box(dark, s * (G + .06), -.07, .16, .18, .23, .32, .02)
        box(dark, s * (G + .03), .3, 1.4, .06, .6, 2.8, 0)
        sconce(s * 1.60, 0, 2.16, ghosts=(4.4 * (-s),) if s > 0 else (4.4 * (-s),))
    box(wood, 0, -.06, 2.86, 2.3, .22, .16, .03); box(brass, 0, -.175, 2.86, 2.16, .012, .024, .004); box(dark, 0, -.02, 2.98, 2.2, .1, .1, .02); diamond(brass, 0, -.18, 2.86, .075); box(dark, 0, .3, 2.8, 2 * G, .6, .06, 0)
    for z, d, h, m in ((3.09, .1, .1, dark), (3.17, .17, .09, wood), (3.27, .26, .13, wood)): box(m, 0, -d / 2, z, 4.4, d, h, 0)
    box(brass, 0, -.182, 3.135, 4.4, .012, .018, 0)
    # A glimpse of the cabin behind the sliding door.
    papered(-G, G, .98, .0, 2.8); drape(wine, -.78, -.2, .86, .5, 2.5, 5, .05); drape(wine, .2, .78, .86, .5, 2.5, 5, .05); box(brass, 0, .84, 2.55, 1.76, .04, .05, .01); box(blue, 0, .94, 1.55, .9, .03, 1.7, 0); box(dark, 0, .9, .3, 1.8, .16, .6, .02)
    cushion(teal, 0, .72, .62, 1.7, .46, .24, .3); point((0, .45, 2.3), 13)
    # The door itself slides left behind the wall.
    n0 = set(GROUP); y = .1
    box(dark, 0, y + .035, 1.4, 1.98, .07, 2.8, .01)
    for sx in (-1, 1): box(wood, sx * .86, y - .02, 1.4, .2, .07, 2.8, .014)
    for z, h in ((.14, .28), (.98, .16), (2.68, .24)): box(wood, 0, y - .02, z, 1.6, .07, h, .014)
    panel(wood, 0, y, .59, 1.3, .52, .05); diamond(brass, 0, y - .05, .59, .15); diamond(dark, 0, y - .062, .59, .11)
    beading(-.74, .74, y - .02, 1.12, 2.5, .026); box(green, 0, y - .002, 1.81, 1.42, .02, 1.34, 0)
    for sx in (-1, 1):
        for z in (1.12, 2.5): diamond(brass, sx * .74, y - .04, z, .055)
    box(black, 0, y - .03, 1.77, 1.5, .03, .64, .012); beading(-.75, .75, y - .045, 1.45, 2.09, .02)
    box(brass, .8, y - .075, 1.22, .07, .03, .42, .012); rod(brass, (.8, y - .09, 1.26), (.8, y - .17, 1.26), .017); rod(brass, (.8, y - .165, 1.26), (.62, y - .165, 1.26), .022)
    movable('Door', [o for o in GROUP if o not in n0], (0, y, 0), (-1.82, 0, 0))
    cur[0] = 'deck'
    for a, b in ((-.02, -.52), (-3.28, -4.1)):
        for i in range(max(2, round((a - b) / .17))): q = (a - b) / max(2, round((a - b) / .17)); box(floor_, 0, a - q * (i + .5), -.02, 4.4, q - .006, .04, .004)
    plane(runner, [(-B, -3.28, .012), (B, -3.28, .012), (B, -.52, .012), (-B, -.52, .012)], [(0, 0), (2, 0), (2, 1), (0, 1)])
    for i in range(10):
        a, b = i / 10, (i + 1) / 10; f = lambda t: 3.3 + .26 * math.sin(math.pi * min(1, t * 1.02)); plane(ceil, [(-B, -.24 - a * 3.9, f(a)), (B, -.24 - a * 3.9, f(a)), (B, -.24 - b * 3.9, f(b)), (-B, -.24 - b * 3.9, f(b))][::-1])
    for x in (-B + .05, 0, B - .05): box(wood, x, -2.1, 3.33 + (.1 if x == 0 else .1), .1, 3.7, .09, .02)
    for x in (-1.1, 1.1): lathe(brass, x, -1.5, 3.5, [(.05, .04), (.16, .02), (.18, -.03), (.17, -.06)], 24); lathe(shade, x, -1.5, 3.41, [(.02, -.09), (.1, -.075), (.15, -.02), (.16, .04)], 24)
    for x in (-5.5, -3.3, -1.1, 1.1, 3.3, 5.5): point((x, -1.5, 3.12), 40, (1, .70, .42), .16)
    point((0, -4.6, 2.2), 26, (.55, .68, 1), .6)
    CAMS = [((-.94, -6.85, 2.21), (0, -1.23, 1.14), 62), ((1.6, -2.6, 1.7), (0, 0, 1.4), 62)]
elif SET == 'inner':
    # The lounge side of the corridor, one bay wide: a leaded window and a curtained alcove to hide in.
    STILL = ('wall',); SIZES = {}; TWICE = ('wall',); B, X, G = 2.2, 1.28, .52
    hidden = lambda c, n: abs(c.x) > B - .002 and abs(n.x) > .9 or c.z < -.01 or c.z > 3.62 or c.y > .03 and n.y > .5 and abs(c.x - X) > G + .08 or c.y > .86
    cur[0] = 'wall'; W0 = -.62
    for a, b in ((-B, X - G - .1), (X + G + .1, B)):
        m = (a + b) / 2; w = b - a
        papered(a, b, 0, 1.0, 3.02); box(dark, m, -.02, .5, w, .04, 1.0, 0); box(dark, m, -.05, .09, w, .1, .18, .02); box(wood, m, -.06, 1.0, w, .11, .07, .02); box(brass, m, -.115, 1.0, w, .012, .02, .004)
    for x in (-1.45, -.62, .21): panel(wood, x, -.04, .55, .72, .6)
    for s in (-1, 1):
        box(wood, s * 2.12, -.09, 1.62, .16, .18, 3.0, .02); box(brass, s * 2.12, -.186, 1.62, .03, .014, 2.5, .004); box(dark, s * 2.11, -.1, .14, .2, .22, .28, .02); box(wood, s * 2.11, -.1, 3.02, .2, .22, .12, .02)
    # Leaded glass, blue with the night beyond the lounge.
    box(blue, W0, -.01, 1.98, 2.0, .03, 1.62, 0); beading(W0 - 1.02, W0 + 1.02, -.02, 1.16, 2.8, .05)
    for q in (-.5, 0, .5): box(brass, W0 + q, -.045, 1.98, .03, .04, 1.6, .008)
    box(brass, W0, -.045, 2.36, 2.0, .04, .03, .008)
    for q in (-.75, -.25, .25, .75): diamond(brass, W0 + q, -.04, 2.57, .1); diamond(green, W0 + q, -.055, 2.57, .07)
    for q in (-1, 1): drape(wine, W0 + q * 1.0 - .2, W0 + q * 1.0 + .2, -.13, 1.04, 2.92, 4, .045); box(brass, W0 + q, -.18, 1.7, .34, .1, .05, .02)
    box(dark, W0, -.11, 2.97, 2.5, .18, .16, .03); box(brass, W0, -.205, 2.92, 2.5, .014, .02, .004)
    # The alcove.
    for s in (-1, 1):
        box(wood, X + s * (G + .05), -.05, 1.3, .13, .2, 2.6, .022); box(brass, X + s * (G + .05), -.155, 1.3, .02, .012, 2.3, .004); box(dark, X + s * G, .4, 1.3, .04, .8, 2.6, 0)
        drape(plum, X + s * .40 - .15, X + s * .40 + .15, .12, .04, 2.5, 4, .05)
    box(wood, X, -.06, 2.66, 1.4, .22, .14, .03); box(dark, X, .4, 2.6, 2 * G, .8, .05, 0); box(plum, X, .82, 1.3, 2 * G, .03, 2.6, 0); box(dark, X, .4, -.02, 2 * G, .8, .04, 0); papered(X - G - .1, X + G + .1, -.001, 2.7, 3.02); diamond(brass, X, -.18, 2.66, .06)
    for z, d, h, m in ((3.09, .1, .1, dark), (3.17, .17, .09, wood), (3.27, .26, .13, wood)): box(m, 0, -d / 2, z, 4.4, d, h, 0)
    box(brass, 0, -.182, 3.135, 4.4, .012, .018, 0)
    for x in (-5.5, -3.3, -1.1, 1.1, 3.3, 5.5): point((x, -2.3, 3.12), 40, (1, .70, .42), .16)
    for x in (-6, -2.8, -1.6, 1.6, 2.8, 6): point((x, -3.5, 2.2), 26)
    point((W0, -.7, 2.0), 7, (.45, .62, 1), .4)
    CAMS = [((0, -3.6, 1.7), (0, 0, 1.5), 70), ((-3.4, -1.6, 1.8), (1, -.3, 1.2), 62)]
else:
    # The lounge: open towards -y, aisle leading away through the arch.
    STILL = ('wall', 'floor', 'rug'); SIZES = {}; TWICE = ()
    hidden = lambda c, n: c.z < -.03 or c.z > 5 or abs(c.x) > 16.5
    Y = -1.5; cur[0] = 'rug'; saloon_ = mat('saloon', 0x7d1c34, 'matte', .95, image('saloon', saloon()))
    plane(saloon_, [(-9.5, -10.4, .026), (9.5, -10.4, .026), (9.5, -2.4, .026), (-9.5, -2.4, .026)])
    cur[0] = 'floor'
    def boards(x0, x1, y0, y1, q=.36):
        n = max(1, round((y1 - y0) / q))
        for i in range(n):
            e = (y1 - y0) / n; c = x0
            while c < x1 - .01: d = min(x1, c + (2.6 + random.random() * 1.4 if x1 - x0 > 5 else 9)); box(floor_, (c + d) / 2, y0 + e * (i + .5), -.02, d - c - .012, e - .012, .04, 0); c = d
    boards(-16, 16, -15.4, -10.4); boards(-16, -9.5, -10.4, -2.4); boards(9.5, 16, -10.4, -2.4); boards(-16, 16, -2.4, -1.4)
    plane(runner, [(-1.5, -1.4, .02), (1.5, -1.4, .02), (1.5, 13, .02), (-1.5, 13, .02)], [(0, 1), (0, 0), (5, 0), (5, 1)])
    boards(-2.5, -1.5, -1.4, 13, .5); boards(1.5, 2.5, -1.4, 13, .5)
    for s in (-1, 1): plane(ceil, [(-2.6 if s < 0 else 0, -1.4, 3.35 if s < 0 else 3.6), (0 if s < 0 else 2.6, -1.4, 3.6 if s < 0 else 3.35), (0 if s < 0 else 2.6, 13, 3.6 if s < 0 else 3.35), (-2.6 if s < 0 else 0, 13, 3.35 if s < 0 else 3.6)][::-1])
    cur[0] = 'wall'
    box(dark, 0, 13, 1.8, 5.4, .1, 3.7, 0); panel(wood, 0, 12.94, 1.4, 1.9, 2.7, .08); beading(-.7, .7, 12.9, 1.3, 2.5, .03)
    # The arch into the aisle.
    for s in (-1, 1):
        box(wood, s * 2.48, Y + .06, 1.75, .3, .46, 3.5, .03); box(brass, s * 2.48, Y - .18, 1.75, .04, .015, 3.0, .005); box(dark, s * 2.48, Y + .05, .2, .38, .54, .4, .03); box(wood, s * 2.48, Y + .05, 3.36, .4, .56, .16, .03)
        for j in range(4):
            x = s * (4.18 + j * 3.1); w = 2.9
            papered(x - 1.55, x + 1.55, Y + .02, 1.15, 3.6, 1.1); box(dark, x, Y, .55, 3.1, .06, 1.1, 0); box(wood, x, Y - .05, 1.13, 3.1, .12, .07, .02)
            # picture window with moonlit country behind it and velvet drapes
            box(blue, x, Y - .01, 2.3, 1.9, .03, 1.62, 0); box(brass, x, Y - .05, 3.13, 2.08, .07, .08, .015); box(brass, x, Y - .05, 1.47, 2.08, .07, .08, .015)
            for q in (-1, 0, 1): box(brass, x + q * 1.0, Y - .05, 2.3, .07 if q else .035, .07, 1.7, .012)
            for q in (-1, 1): drape(wine, x + q * 1.0 - .27, x + q * 1.0 + .27, Y - .15, 1.3, 3.25, 5, .05); box(brass, x + q * 1.0, Y - .2, 1.95, .44, .12, .05, .02)
            box(dark, x, Y - .13, 3.34, 2.7, .2, .22, .03); box(brass, x, Y - .24, 3.26, 2.7, .014, .02, .004)
            for i in range(7): lathe(brass, x - 1.1 + i * .366, Y - .24, 3.2, [(.004, -.12), (.018, -.05), (.012, 0)], 8)
            # buttoned banquette
            box(dark, x, Y - .5, .15, 2.7, .84, .3, .02); box(brass, x, Y - .925, .27, 2.7, .014, .03, .004)
            for q in (-1, 0, 1): cushion(wine, x + q * .88, Y - .52, .42, .88, .86, .3, .3); cushion(teal, x + q * .88, Y - .16, .84, .88, .72, .22, .35, [('X', 1.5)], .018)
            for q in (-1, 1): box(wood, x + q * 1.4, Y - .48, .42, .11, .92, .84, .04); lathe(brass, x + q * 1.4, Y - .94, .8, [(.002, -.02), (.05, -.01), (.05, .01), (.002, .02)], 16, ('X', math.pi / 2))
            c0 = cushion(cream, x - .9 * s, Y - .42, .68, .5, .18, .46, .5, [('X', -.35), ('Z', .3 * s)]); cushion(plum, x + .96 * s, Y - .42, .66, .44, .17, .42, .5, [('X', -.35), ('Z', -.4 * s)])
            if j < 3: sconce(x + s * 1.55, Y - .02, 2.36, power=52)
            box(wood, x + s * 1.55, Y - .03, 2.3, .14, .1, 2.5, .02)
        # corner palms in brass planters, clear of the walking floor
        px, py = s * 15.0, Y - 1.5; lathe(brass, px, py, 0, [(.26, 0), (.36, .1), (.4, .45), (.36, .5)], 26)
        for k in range(13):
            a = k * 2.4; L = 1.1 + .3 * (k % 3); bm = bmesh.new(); prev = None
            for t in range(9):
                u = t / 8; rr = L * u * .8; zz = .5 + 1.5 * u * (1.5 - u) * (1.3 - .1 * (k % 4)); wd = .13 * math.sin(math.pi * min(1, u * .92 + .06)); c = Vector((px + math.cos(a) * rr, py + math.sin(a) * rr, zz)); n = Vector((-math.sin(a), math.cos(a), 0)) * wd
                cu = (bm.verts.new(c - n), bm.verts.new(c + Vector((0, 0, .03))), bm.verts.new(c + n))
                if prev: bm.faces.new((prev[0], prev[1], cu[1], cu[0])); bm.faces.new((prev[1], prev[2], cu[2], cu[1]))
                prev = cu
            new(bm, green, True)
    box(wood, 0, Y + .06, 3.62, 5.4, .5, .3, .03); box(brass, 0, Y - .2, 3.52, 5.1, .014, .03, .004); diamond(brass, 0, Y - .21, 3.64, .13)
    box(wood, 0, Y - .04, 3.72, 31, .3, .22, .03)
    for x in (-12, -7.2, -2.4, 2.4, 7.2, 12): point((x, -6.2, 6.2), 330, (1, .74, .48), .5)
    for yy in (0, 3, 6, 9, 12): point((0, yy, 3.2), 34, (1, .68, .38), .16)
    point((0, -14, 6), 260, (.55, .68, 1), 1)
    CAMS = [((0, -18.02, 11.38), (0, -5.6, .62), 40), ((0, -5.6, 2.15), (0, 3, .8), 66), ((-3, -8, 3), (-7, -1.5, 1.2), 62)]
wd = bpy.data.worlds.new('w'); S.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.02, .03, .06, 1)
S.render.engine = 'CYCLES'; C = S.cycles; C.device = 'CPU'; C.samples = SPP; C.max_bounces = 6; C.diffuse_bounces = 5; C.use_denoising = True; C.sample_clamp_indirect = 3; S.view_settings.view_transform = 'Standard'
for o in list(GROUP):
    if o.modifiers:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
        o.select_set(False)
print('objects', len(GROUP), 'tris', sum(len(f.vertices) - 2 for o in GROUP for f in o.data.polygons))
if MODE == 'preview':
    S.view_settings.view_transform = 'AgX'; S.view_settings.exposure = .3
    c = bpy.data.cameras.new('c'); c.lens_unit = 'FOV'; k = bpy.data.objects.new('c', c); COL.objects.link(k); S.camera = k; S.render.resolution_x, S.render.resolution_y = 960, 440
    for i, (p, t, f) in enumerate(CAMS):
        c.angle = math.radians(f); k.location = p; k.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = f'{OUT}/{SET}{i}.png'; bpy.ops.render.render(write_still=True)
    sys.exit()
exec(open(os.path.join(HERE, 'cabin_bake.py')).read())
