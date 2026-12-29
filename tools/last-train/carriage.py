# The corridor bay and the lounge, built from the same woods, papers and brass as the sleeper cabin.
# python carriage.py OUT hall|inner|lounge|exit|station [preview|quick|bake] [samples]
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
elif SET == 'exit':
    # The end of the carriage, where a voted-out traveller leaves. The windows and door glass are real openings:
    # last-train-pass.js moves the mountains behind them.
    STILL = ('wall', 'floor'); SIZES = {'floor': .5, 'move': .5}; TWICE = ('move',); G, B, WX, WW = 1.08, 7.6, (3.72, 6.52), .92
    hidden = lambda c, n: c.z < -.03 or c.z > 3.75 or abs(c.x) > B or c.y > .02 and n.y > .5 and abs(c.x) > 1.3
    cur[0] = 'wall'; Z0, Z1 = 1.2, 2.72
    def solid(a, b, z0, z1, paper_=True):
        box(dark, (a + b) / 2, .13, (z0 + z1) / 2, b - a, .22, z1 - z0, 0)
        if paper_: papered(a, b, 0, z0, z1)
    for s in (-1, 1):
        span = lambda a, b: sorted((s * a, s * b))
        solid(*span(G + .14, B), .02, Z0, False); solid(*span(G + .14, B), Z1, 3.1); edges = [G + .14, *[v for w in WX for v in (w - WW, w + WW)], B]
        for a, b in zip(edges[::2], edges[1::2]): solid(*span(a, b), Z0, Z1)
        a, b = span(G + .14, B); m = (a + b) / 2; w = b - a
        box(dark, m, -.05, .09, w, .1, .18, .02); box(wood, m, -.07, 1.13, w, .14, .08, .02); box(brass, m, -.145, 1.13, w, .012, .02, .004)
        for x in (1.92, *[q for v in WX for q in (v - .47, v + .47)]): panel(wood, s * x, -.03, .63, .84, .74)
        box(dark, m, -.01, .63, w, .03, .96, 0)
        for x in WX:            # a deep window: brass sill and frame, tied velvet, tasselled pelmet
            for q in (-1, 1): box(wood, s * x + q * (WW + .03), -.01, (Z0 + Z1) / 2, .12, .3, Z1 - Z0 + .14, .018); box(brass, s * x + q * (WW - .035), .05, (Z0 + Z1) / 2, .028, .07, Z1 - Z0, .006)
            box(wood, s * x, -.05, Z0 - .02, 2 * WW + .3, .4, .07, .018); box(brass, s * x, -.255, Z0 - .02, 2 * WW + .26, .012, .025, .004); box(wood, s * x, 0, Z1 + .05, 2 * WW + .2, .3, .1, .018)
            box(brass, s * x, .07, 2.3, 2 * WW, .04, .035, .008); box(brass, s * x, .07, (Z0 + 2.3) / 2, .035, .04, 2.3 - Z0, .008)
            for q in (-1, 1): drape(wine, s * x + q * .93 - .2, s * x + q * .93 + .2, -.2, 1.08, 2.86, 4, .045, .35 if q else 0); box(brass, s * x + q * .93, -.25, 1.74, .3, .12, .05, .02)
            box(dark, s * x, -.2, 2.93, 2 * WW + .56, .22, .2, .03); box(brass, s * x, -.315, 2.86, 2 * WW + .54, .014, .022, .004); diamond(brass, s * x, -.32, 2.95, .07)
            for i in range(8): lathe(brass, s * x - .98 + i * .28, -.31, 2.83, [(.004, -.1), (.017, -.04), (.012, 0)], 8)
            box(dark, s * x, -.42, .15, 2.1, .76, .3, .02); box(brass, s * x, -.805, .27, 2.1, .014, .028, .004)
            for q in (-.5, .5): cushion(teal, s * x + q * 1.02, -.43, .41, 1.02, .78, .28, .3, None, .015)
            for q in (-1, 1): box(wood, s * x + q * 1.08, -.4, .36, .1, .82, .72, .035); lathe(brass, s * x + q * 1.08, -.82, .67, [(.002, -.02), (.045, -.01), (.045, .01), (.002, .02)], 16, ('X', math.pi / 2))
        cushion(cream, s * 3.1, -.36, .66, .44, .16, .4, .5, [('X', -.35), ('Z', .3 * s)]); cushion(plum, s * 4.36, -.36, .64, .4, .16, .38, .5, [('X', -.35), ('Z', -.35 * s)])
        for x in (2.42, 5.12):
            box(wood, s * x, -.07, 1.62, .2, .16, 3.04, .02); box(brass, s * x, -.156, 1.62, .035, .014, 2.5, .004); box(dark, s * x, -.09, .15, .26, .2, .3, .02); box(wood, s * x, -.09, 3.0, .26, .22, .12, .02)
        for x in (1.86, 5.12): sconce(s * x, -.0 if x < 2 else -.14, 2.2, power=40)
        # the fluted door case and its polished grab rail
        for x, w, d in ((G + .1, .2, .3), (G + .27, .12, .2)): box(wood, s * x, -.06, 1.44, w, d, 2.88, .022)
        for q in (-.05, 0, .05): box(brass, s * (G + .1 + q), -.215, 1.5, .014, .012, 2.3, .004)
        box(dark, s * (G + .15), -.09, .17, .36, .34, .34, .02); box(dark, s * (G + .02), .32, 1.42, .05, .4, 2.84, 0)
        for z in (.95, 1.85): rod(brass, (s * (G + .27), -.15, z), (s * (G + .27), -.29, z), .02)
        rod(brass, (s * (G + .27), -.28, .87), (s * (G + .27), -.28, 1.93), .024, 14)
    # Over the door: an arched pediment around the signal lamp, whose glass is lit by the game.
    box(wood, 0, -.08, 2.94, 2 * G + .8, .34, .2, .03); box(brass, 0, -.255, 2.94, 2 * G + .66, .012, .03, .004); box(dark, 0, .3, 2.85, 2 * G + .1, .5, .06, 0); solid(-G - .16, G + .16, 2.9, 3.1, False)
    lathe(brass, 0, -.25, 2.96, [(.02, 0), (.2, 0), (.225, .03), (.2, .07), (.15, .075)], 32, ('X', math.pi / 2)); lathe(black, 0, -.27, 2.96, [(.02, 0), (.15, 0), (.15, .02), (.02, .02)], 28, ('X', math.pi / 2))
    for s in (-1, 1): diamond(brass, s * .62, -.262, 2.94, .07); diamond(green, s * .62, -.275, 2.94, .045)
    for z, d, h, m in ((3.12, .1, .08, dark), (3.2, .17, .09, wood), (3.3, .28, .13, wood)): box(m, 0, -d / 2, z, 2 * B, d, h, 0)
    box(brass, 0, -.182, 3.15, 2 * B, .012, .018, 0)
    # Luggage waiting by the door.
    def case(m, x, y, z, w, d, h, a=0):
        n0 = set(GROUP); box(m, 0, 0, h / 2, w, d, h, .035)
        for q in (-1, 1): box(brass, q * w * .3, -d / 2 - .004, h * .62, .05, .02, .07, .006); box(dark, q * w * .3, 0, h / 2, .045, d + .012, h + .012, .006)
        rod(dark, (-.09, -d / 2 - .035, h * .66), (.09, -d / 2 - .035, h * .66), .014)
        for o in [o for o in GROUP if o not in n0]: o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Z'))
    case(leather, 2.32, -.62, 0, .8, .34, .52, .12); case(plum, 2.3, -.6, .52, .62, .3, .34, -.1); case(green, 2.92, -1.05, 0, .5, .26, .4, .3)
    lathe(brass, -2.05, -.42, 0, [(.13, 0), (.15, .03), (.12, .08), (.145, .5), (.16, .52), (.14, .53)], 24)
    for i, (m, a) in enumerate(((wine, .12), (black, -.1), (teal, .02))):
        x = -2.05 + (i - 1) * .06; rod(m, (x, -.42, .3), (x + a, -.42 + a * .4, 1.0), .026); rod(wood, (x + a, -.42 + a * .4, 1.0), (x + a * 1.25, -.42 + a * .5, 1.2), .014)
    # The two leaves meet in the middle and slide into the wall.
    for s, name in ((-1, 'Left'), (1, 'Right')):
        n0 = set(GROUP); y = .16; c = s * G / 2; f = lambda x: c + s * x
        for x in (-G / 2 + .075, G / 2 - .075): box(wood, f(x), y, 1.41, .15, .07, 2.8, .014)
        for z, h in ((.13, .26), (1.08, .16), (2.7, .22)): box(wood, c, y, z, G - .28, .066, h, .01)
        box(dark, c, y + .02, .64, G - .1, .03, .8, 0); panel(wood, c, y - .012, .64, .72, .66, .045); diamond(brass, c, y - .06, .64, .15); diamond(green, c, y - .075, .64, .1)
        beading(c - .39, c + .39, y - .03, 1.17, 2.58, .026); box(brass, c, y, 2.24, .78, .05, .028, .006)
        for q in (-.2, .2): box(brass, c + q, y, 2.41, .022, .04, .34, .005)
        box(brass, f(-G / 2 + .02), y - .035, 1.41, .02, .025, 2.76, .005); rod(brass, (f(-G / 2 + .1), y - .1, 1.2), (f(-G / 2 + .1), y - .1, 1.72), .02, 12)
        for z in (1.24, 1.68): rod(brass, (f(-G / 2 + .1), y - .03, z), (f(-G / 2 + .1), y - .1, z), .014)
        movable(name, [o for o in GROUP if o not in n0], (c, y, 0), (s * (G - .04), 0, 0))
    cur[0] = 'floor'
    for a, b in ((.0, -.72), (-2.72, -7.4)):
        n = round((a - b) / .2)
        for i in range(n): q = (a - b) / n; box(floor_, 0, a - q * (i + .5), -.02, 2 * B, q - .007, .04, .004)
    plane(runner, [(-B, -2.72, .014), (B, -2.72, .014), (B, -.72, .014), (-B, -.72, .014)], [(0, 0), (2 * B / 1.75, 0), (2 * B / 1.75, 1), (0, 1)])
    box(brass, 0, .1, .012, 2 * G + .1, .5, .03, .008); box(dark, 0, .42, -.05, 2 * G + .1, .24, .1, .01)
    for q in range(9): box(black, 0, -.1 + q * .05, .028, 2 * G - .1, .014, .006, 0)
    for x in (-5.4, -3.2, -1.1, 1.1, 3.2, 5.4): point((x, -2.0, 3.25), 58, (1, .70, .42), .18)
    point((0, -7.2, 3.2), 150, (.62, .66, 1), 1.2)
    for x in (-3.72, 3.72, 0): point((x, 1.6, 2.6), 46, (.42, .60, 1), .5)
    CAMS = [((0, -6.6, 1.75), (0, 0, 1.75), 78), ((-2.6, -3.4, 1.6), (.6, 0, 1.2), 62)]
elif SET == 'station':
    # The night platform and the outside of the train. One carriage and one stretch of platform, 15.4 wide;
    # last-train-station.js repeats both. The doorways are x = -3.2 and 3.2, and the platform edge is y = 0.
    STILL = ('train', 'deck'); SIZES = {'move': .5}; TWICE = ('train', 'move'); B, DX, G = 7.7, 3.2, .76
    hidden = lambda c, n: c.z < -.95 or c.y > .2 and n.y > .5 and c.z > -.1 and c.z < 3.3 or c.y > 1.9 or c.z < -.03 and c.y < -.05 or abs(c.x) > B - .001 and abs(n.x) > .9 and c.y < -.1
    claret = mat('claret', 0x7a1a35, 'gloss', .3); navy = mat('navy', 0x123f4b, 'gloss', .3); roof = mat('roof', 0x3b4052, 'matte', .8); iron = mat('iron', 0x20262f, 'gloss', .4)
    stone = mat('stone', 0x6d7180, 'matte', .9, 'velvet'); kerb = mat('kerb', 0x8f93a2, 'matte', .9, 'velvet'); snow = mat('snow', 0xdfe8f7, 'matte', .9); lit = mat('amber', 0xf0a04a, 'glow', .8, glow=1.3)
    # ----- the carriage -----
    cur[0] = 'train'; Y = .32; F0, F1 = .34, 2.78
    def skin(a, b, z0, z1, m): box(m, (a + b) / 2, Y + .07, (z0 + z1) / 2, b - a, .14, z1 - z0, 0)
    gaps = [(-DX - G, -DX + G), (DX - G, DX + G)]; WIN = [(-6.0, 1.02), (-.82, .66), (.82, .66), (6.0, 1.02)]; Z0, Z1 = 1.34, 2.5
    runs = [(-B + .1, -DX - G), (-DX + G, DX - G), (DX + G, B - .1)]
    for a, b in runs:
        skin(a, b, F0 - .12, Z0, claret); skin(a, b, Z1, 2.86, navy)
        e = a
        for x, h in WIN:
            if a < x < b: skin(e, x - h, Z0, Z1, navy); e = x + h
        skin(e, b, Z0, Z1, navy)
        for z, t in ((1.27, .05), (.42, .035), (2.6, .03)): box(brass, (a + b) / 2, Y - .012, z, b - a, .03, t, .006)
        box(iron, (a + b) / 2, Y + .1, F0 - .17, b - a, .26, .1, .01)
    skin(-B + .1, B - .1, 2.78, 3.12, navy)
    for z, t, d in ((2.86, .045, .05), (3.1, .07, .12)): box(brass, 0, Y - d / 2 + .02, z, 2 * B - .2, d, t, .008)
    # gold lining: a framed panel under each window
    for x, w in ((-6.0, 2.3), (-1.0, 1.7), (1.0, 1.7), (6.0, 2.3)):
        beading(x - w / 2, x + w / 2, Y, .56, 1.13, .02); diamond(brass, x, Y - .015, .845, .11); diamond(teal, x, Y - .03, .845, .07)
    for x, h in WIN:           # an arched-corner window: brass frame, lit blind, tied curtains and a table lamp
        w = 2 * h; box(lit, x, Y + .5, (Z0 + Z1) / 2, w + .5, .02, 1.5, 0); box(wood, x, Y + .32, Z0 + .02, w + .1, .4, .05, .01)
        for q in (-1, 1): box(brass, x + q * (h + .02), Y - .02, (Z0 + Z1) / 2, .07, .09, Z1 - Z0 + .1, .02); drape(wine, x + q * (h - .15) - .17, x + q * (h - .15) + .17, Y + .22, Z0, Z1, 3, .035, .3)
        for z in (Z0 - .02, Z1 + .02): box(brass, x, Y - .02, z, w + .1, .1, .07, .02)
        box(brass, x, Y + .03, 2.2, w, .04, .032, .006); drape(cream, x - h, x + h, Y + .2, 2.22, Z1, int(6 * h) + 2, .02)
        for q in (-1, 1):
            for z in (Z0 + .02, Z1 - .02): box(navy, x + q * (h - .04), Y + .02, z, .1, .06, .1, .03, ('Y', .785))
        lathe(brass, x + (.3 if h > .8 else 0), Y + .3, Z0 + .04, [(.07, 0), (.02, .04), (.018, .2)], 14); lathe(shade, x + (.3 if h > .8 else 0), Y + .3, Z0 + .2, [(.13, 0), (.07, .16)], 18)
        point((x, Y + .1, 1.9), 16 * w / 2, (1, .66, .34), .3)
    # the name board above the windows
    from PIL import ImageFont
    def board():
        im = Image.new('RGB', (2048, 128), '#123f4b'); d = ImageDraw.Draw(im); f = ImageFont.truetype(FONT, 92); t = 'L A S T   T R A I N'; w = d.textlength(t, font=f)
        d.text((1027 - w / 2, 11), t, font=f, fill='#06191f'); d.text((1024 - w / 2, 7), t, font=f, fill='#efc676')
        for s_ in (-1, 1): star(d, 1024 + s_ * (w / 2 + 70), 62, 30, '#efc676'); d.rectangle([min(1024 + s_ * (w / 2 + 120), 1024 + s_ * 960), 59, max(1024 + s_ * (w / 2 + 120), 1024 + s_ * 960), 65], fill='#efc676')
        return im
    import glob; FONT = sorted(glob.glob('/usr/share/fonts/**/*Serif*Bold.ttf', recursive=True))[0]
    plane(mat('board', 0x123f4b, 'gloss', .35, image('board', board())), [(-1.76, Y - .002, 2.875), (1.76, Y - .002, 2.875), (1.76, Y - .002, 3.06), (-1.76, Y - .002, 3.06)])
    for s in (-1, 1):
        x = s * DX             # a warm vestibule behind each doorway, two brass-edged steps up to it
        for q in (-1, 1): box(wood, x + q * (G + .02), Y + .62, 1.6, .06, 1.0, 2.7, 0); box(brass, x + q * (G + .05), Y - .03, 1.58, .1, .1, 2.5, .025); rod(brass, (x + q * (G + .2), Y - .1, .95), (x + q * (G + .2), Y - .1, 1.95), .024, 12); [box(brass, x + q * (G + .2), Y - .05, z, .04, .1, .04, .01) for z in (.97, 1.93)]
        box(wood, x, Y + 1.16, 1.6, 1.7, .06, 2.7, 0); panel(dark, x, Y + 1.12, .85, 1.25, .8, .05); papered(x - G, x + G, Y + 1.12, 1.4, 2.9); beading(x - .62, x + .62, Y + 1.12, 1.5, 2.6, .025); box(ivory, x, Y + .62, 2.82, 1.7, 1.1, .05, 0)
        plane(runner, [(x - G, Y, F0 + .006), (x + G, Y, F0 + .006), (x + G, Y + 1.15, F0 + .006), (x - G, Y + 1.15, F0 + .006)], [(0, 0), (.9, 0), (.9, .7), (0, .7)]); box(dark, x, Y + .5, F0 - .04, 1.6, 1.3, .08, 0)
        lathe(brass, x, Y + 1.0, 2.05, [(.05, 0), (.07, .05)], 18); lathe(shade, x, Y + 1.0, 2.1, [(.1, 0), (.13, .1), (.08, .26)], 20); point((x, Y + .6, 2.35), 30, (1, .68, .36), .2)
        box(brass, x, Y - .03, 2.8, 2 * G + .2, .1, .08, .025); box(brass, x, Y - .02, F0, 2 * G, .08, .05, .01)
        for z, y, d in ((.24, .12, .36), (.1, -.1, .34)): box(iron, x, y, z, 1.5, d, .06, .01); box(brass, x, y - d / 2, z + .01, 1.5, .03, .06, .008)
        for q in (-1, 1): lathe(brass, x + q * (G + .42), Y - .05, 2.18, [(.05, -.12), (.07, -.09), (.02, -.06)], 16); lathe(shade, x + q * (G + .42), Y - .08, 2.12, [(.06, 0), (.085, .1), (.06, .22)], 18); lathe(brass, x + q * (G + .42), Y - .08, 2.34, [(.08, 0), (.02, .08)], 16); point((x + q * (G + .42), Y - .32, 2.25), 12, (1, .64, .3), .08)
        for q, name in ((-1, 'Left'), (1, 'Right')):     # leaves slide apart behind the skin
            n0 = set(GROUP); c = x + q * G / 2; y = Y + .19
            box(claret, c, y, .92, G - .01, .06, 1.16, .012); box(navy, c, y, 2.66, G - .01, .06, .24, .01)
            for e in (-1, 1): box(claret, c + e * (G / 2 - .07), y, 2.02, .14, .06, 1.1, .012)
            box(lit, c, y + .012, 2.02, G - .26, .012, 1.06, 0); beading(c - .25, c + .25, y - .03, 1.5, 2.54, .028); beading(c - .24, c + .24, y - .03, .5, 1.3, .02); diamond(brass, c, y - .05, .9, .1)
            box(brass, c, y - .02, 2.2, .5, .03, .024, .004); rod(brass, (x + q * .1, y - .09, 1.12), (x + q * .1, y - .09, 1.5), .017, 10)
            movable(('West ' if s < 0 else 'East ') + name, [o for o in GROUP if o not in n0], (c, y, 0), (q * (G - .06), 0, 0))
    # the roof curves back under a skin of snow, with little chimneys
    def shell(m, r, lift, a0, a1, x0, x1, rough=0):
        bm = bmesh.new(); n, k = 12, max(2, int((x1 - x0) / .5)); g = []
        for i in range(k + 1):
            row = []
            for j in range(n + 1):
                a = a0 + (a1 - a0) * j / n; wob = rough * (math.sin(i * 1.7) + math.sin(i * .63 + 2)) * (1 - j / n); row.append(bm.verts.new((x0 + (x1 - x0) * i / k, Y - .1 + r - math.cos(a + wob) * r, 3.1 + lift + math.sin(a + wob) * r * .62)))
            g.append(row)
        for i in range(k):
            for j in range(n): bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
        return new(bm, m, True)
    shell(roof, 1.5, 0, 0, 1.62, -B + .05, B - .05); shell(snow, 1.53, .035, .52, 1.62, -B + .05, B - .05, .07)
    for x in (-5.2, -1.7, 1.7, 5.2): lathe(iron, x, Y + .8, 3.8, [(.12, 0), (.12, .3), (.2, .32), (.2, .38), (.05, .46)], 18); lathe(snow, x, Y + .8, 4.24, [(.17, -.05), (.14, .03), (.05, .07)], 14)
    # underframe and wheels in the gap below the platform
    box(black, 0, .55, .02, 2 * B - .3, .5, .34, 0)
    for s in (-1, 1): box(iron, s * (B - .02), .9, 1.7, .16, 1.1, 2.6, .02); [lathe(iron, s * (B - .2), .24, z, [(.02, 0), (.13, 0), (.13, .05), (.02, .05)], 18, ('X', math.pi / 2)) for z in (.3,)]
    # ----- the platform -----
    cur[0] = 'deck'
    for i in range(14): box(kerb, -B + 1.1 * (i + .5), -.13, -.1, 1.085, .4, .22, .02)
    box(mat('line', 0xe0ae55, 'matte', .7), 0, -.45, -.006, 2 * B, .1, .02, 0)
    y = -.52
    for r in range(11):
        d = .62; n = 11; off = .7 if r % 2 else 0
        for i in range(n + (1 if off else 0)):
            a, b = max(-B, -B + 1.4 * i - off), min(B, -B + 1.4 * (i + 1) - off)
            if b - a > .05: box(stone, (a + b) / 2, y - d / 2, -.05 + random.uniform(-.006, .004), b - a - .014, d - .014, .1, .012)
        y -= d
    plane(iron, [(-B, y, -.03), (B, y, -.03), (B, 0, -.03), (-B, 0, -.03)])
    def drift(x, y, w, d, h):     # wind-blown snow
        bm = bmesh.new(); n = 14; g = []
        for i in range(n + 1):
            a = i / n * math.tau; g.append([bm.verts.new((x + math.cos(a) * w * r * (1 + .13 * math.sin(3 * a + x)), y + math.sin(a) * d * r * (1 + .1 * math.cos(2 * a + y)), .004 + h * (1 - r * r) ** 1.3)) for r in (0, .3, .55, .78, 1)])
        for i in range(n):
            for j in range(4): bm.faces.new((g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005); return new(bm, snow, True)
    for q in ((-7.1, -1.5, 1.1, .5, .13), (7.0, -1.7, 1.2, .6, .15), (0, -.72, .8, .16, .04), (-5.2, -.75, .8, .18, .05), (5.4, -.7, .9, .16, .05), (-4.6, -6.6, 1.6, .5, .09), (3.4, -6.9, 2.0, .5, .1), (6.8, -4.6, .8, .5, .08), (-7.0, -4.2, .7, .6, .08)): drift(*q)
    # lamp posts where two stretches meet, each with a hanging basket of fir and a clock on one side
    for x in (-B + .55,):
        y = -1.25; lathe(iron, x, y, 0, [(.2, 0), (.2, .1), (.13, .16), (.1, .5), (.06, .62), (.05, 2.7), (.08, 2.75), (.045, 2.82), (.045, 3.0)], 20); lathe(brass, x, y, .6, [(.075, 0), (.09, .04), (.075, .08)], 18); lathe(brass, x, y, 2.98, [(.05, 0), (.13, .04), (.15, .08)], 20)
        lathe(shade, x, y, 3.07, [(.13, 0), (.2, .16), (.18, .34), (.1, .42)], 24); lathe(iron, x, y, 3.49, [(.2, 0), (.1, .1), (.03, .14), (.02, .24)], 20); lathe(snow, x, y, 3.53, [(.17, 0), (.12, .07), (.03, .12)], 18); point((x, y - .05, 3.2), 230, (1, .68, .36), .2)
        rod(iron, (x, y, 2.55), (x + .62, y, 2.55), .022); rod(iron, (x, y, 2.2), (x + .4, y, 2.55), .016); rod(iron, (x + .6, y, 2.55), (x + .6, y, 2.42), .01)
        lathe(brass, x + .6, y + .06, 2.14, [(.02, 0), (.27, 0), (.29, .03), (.29, .09), (.27, .12), (.02, .12)], 32, ('X', math.pi / 2)); lathe(ivory, x + .6, y - .065, 2.14, [(.02, 0), (.245, 0), (.245, .008), (.02, .008)], 32, ('X', math.pi / 2))
        for k in range(12): a = k * math.pi / 6; box(black, x + .6 + math.sin(a) * .21, y - .078, 2.14 + math.cos(a) * .21, .016 if k % 3 else .026, .006, .016 if k % 3 else .026, 0)
        rod(black, (x + .6, y - .08, 2.14), (x + .6 - .03, y - .08, 2.31), .009); rod(black, (x + .6, y - .08, 2.14), (x + .6 - .07, y - .08, 2.24), .012)
    # a porter's trolley piled with luggage, and a bench under snow
    def case(m, x, y, z, w, d, h, a=0):
        n0 = set(GROUP); box(m, 0, 0, h / 2, w, d, h, .035)
        for q in (-1, 1): box(brass, q * w * .3, -d / 2 - .004, h * .62, .05, .02, .07, .006); box(dark, q * w * .3, 0, h / 2, .045, d + .012, h + .012, .006)
        rod(dark, (-.09, -d / 2 - .035, h * .66), (.09, -d / 2 - .035, h * .66), .014)
        for o in [o for o in GROUP if o not in n0]: o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Z'))
    tx, ty = -5.55, -1.15
    box(wood, tx, ty, .34, 1.5, .72, .07, .012); [box(brass, tx, ty + q * .36, .34, 1.52, .02, .08, .006) for q in (-1, 1)]
    for q in (-1, 1):
        for e in (-1, 1): lathe(iron, tx + q * .5, ty + e * .33, .16, [(.03, -.025), (.15, -.025), (.15, .025), (.03, .025)], 20, ('X', math.pi / 2)); lathe(brass, tx + q * .5, ty + e * .33 - .03 * 1, .16, [(.01, 0), (.05, 0), (.05, .02), (.01, .02)], 14, ('X', math.pi / 2))
        rod(brass, (tx - .72, ty + q * .3, .36), (tx - .82, ty + q * .3, 1.2), .022)
    rod(brass, (tx - .82, ty - .3, 1.2), (tx - .82, ty + .3, 1.2), .022)
    case(leather, tx - .3, ty, .38, .78, .5, .42, .05); case(green, tx + .42, ty - .02, .38, .5, .44, .34, -.06); case(plum, tx - .25, ty, .8, .58, .4, .3, -.12); case(wine, tx + .4, ty, .72, .42, .34, .24, .2)
    bx, by = 5.75, -1.05
    for q in (-1, 1): box(iron, bx + q * .72, by, .22, .07, .46, .44, .02); box(iron, bx + q * .72, by + .24, .7, .06, .06, .6, .02, ('X', -.14)); rod(iron, (bx + q * .72, by - .2, .66), (bx + q * .72, by + .24, .7), .022)
    for i in range(4): box(wood, bx, by - .17 + i * .115, .46, 1.74, .095, .04, .01)
    for i in range(3): box(wood, bx, by + .235 + i * .02, .64 + i * .13, 1.74, .035, .1, .01)
    cushion(snow, bx + .3, by + .27, 1.0, 1.0, .12, .1, .4); cushion(snow, bx - .55, by - .05, .52, .5, .3, .09, .5)
    lathe(brass, 1.35 - B + 13.6, -1.0, 0, [(.02, 0)] and [(.16, 0), (.19, .05), (.2, .4), (.22, .43)], 22)
    for x in (-3.2, 3.2): point((x, -2.6, 4.4), 90, (1, .78, .56), 1.2)
    point((0, -7.5, 6.5), 420, (.50, .62, 1), 1.6); point((-6, -3, 6.5), 90, (.45, .58, 1), 1.2); point((6, -3, 6.5), 90, (.45, .58, 1), 1.2)
    CAMS = [((0, -8.6, 2.7), (0, 0, 1.55), 78), ((-6.6, -4.6, 1.9), (-3.6, .4, 1.5), 62), ((1.4, -3.4, 1.6), (3.2, .5, 1.5), 60)]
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
