# python fronds.py OUT     alpha cards for the palms and snowy firs: OUT/palm.webp, OUT/fir.webp. Root at the bottom, tip at the top.
import math, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = sys.argv[1]; random.seed(4); W, H, K = 256, 512, 3
def shade(c, k): return tuple(int(max(0, min(255, v * k))) for v in c) + (255,)
def leaf(d, x, y, a, l, w, c, bend=.25):        # one blade: lighter on one side of its fold
    mid = [(x + math.sin(a + bend * t * t) * l * t, y - math.cos(a + bend * t * t) * l * t) for t in np.linspace(0, 1, 9)]; wide = [w * (math.sin(math.pi * min(1, t * .85 + .12)) ** .7) * (1 - t ** 5) for t in np.linspace(0, 1, 9)]
    for s, k in ((-1, .80), (1, 1.12)): d.polygon(mid + [(p[0] + math.cos(a) * s * q, p[1] + math.sin(a) * s * q) for p, q in list(zip(mid, wide))[::-1]], fill=shade(c, k))
def save(im, name):
    blur = lambda x, r: np.asarray(Image.fromarray(np.clip(x, 0, 255).astype('u1')).filter(ImageFilter.GaussianBlur(r))).astype(float)
    im = im.resize((W, H), Image.LANCZOS); a = np.asarray(im).astype(float); solid = a[..., 3:] / 255; col = a[..., :3] * solid; w = solid.copy()
    for r in (2, 5, 12, 30):                    # bleed colour outwards, so far away edges stay clean
        c = np.stack([blur(col[..., i], r) for i in range(3)], -1); k = blur(solid[..., 0] * 255, r)[..., None] / 255
        col = np.where(w > .02, col, c); w = np.where(w > .02, w, k)
    Image.fromarray(np.dstack([np.clip(col / np.maximum(w, .02), 0, 255), a[..., 3]]).astype('u1')).save(f'{OUT}/{name}.webp', quality=88, method=6, exact=True)
im = Image.new('RGBA', (W * K, H * K), (0, 0, 0, 0)); d = ImageDraw.Draw(im); X = W * K / 2; Y = H * K
for i in range(44):
    t = .08 + .90 * i / 43; y = Y * (1 - t); l = W * K * .52 * (math.sin(math.pi * min(1, .20 + t * .80)) ** .6) * (1 - .55 * t ** 4)
    for s in (-1, 1): leaf(d, X, y, s * (1.15 - .80 * t + random.uniform(-.07, .07)), l * random.uniform(.88, 1.05), W * K * .021, random.choice([(74, 132, 46), (96, 154, 52), (60, 116, 44), (124, 168, 62)]), s * .30)
d.polygon([(X - 9 * K / 2, Y), (X + 9 * K / 2, Y), (X + 2, Y * .03), (X - 2, Y * .03)], fill=(150, 160, 78, 255)); save(im, 'palm')
im = Image.new('RGBA', (W * K, H * K), (0, 0, 0, 0)); d = ImageDraw.Draw(im); twigs = [(X, Y, X, Y * .05, 1)]
for i in range(17):
    t = .10 + .82 * i / 16
    for s in (-1, 1): l = W * K * .52 * (1 - .74 * t) * random.uniform(.85, 1.05); a = s * random.uniform(.80, .98); y = Y * (1 - t); twigs.append((X, y, X + math.sin(a) * l, y - math.cos(a) * l, .8))
for x0, y0, x1, y1, w in twigs:
    d.line([(x0, y0), (x1, y1)], fill=(74, 56, 44, 255), width=int(8 * w)); L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(x1 - x0, y0 - y1)
    for i in range(int(L / 5)):
        t = i * 5 / L
        for s in (-1, 1): leaf(d, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, a + s * random.uniform(.55, .95), W * K * .085 * (1.1 - .5 * t), 4.2, random.choice([(28, 82, 74), (38, 100, 86), (24, 70, 66), (52, 116, 96)]), 0)
for x0, y0, x1, y1, w in twigs[::-1]:            # snow lying along the twigs
    bare = random.random() < .30 and w < 1; spots = [t for t in np.linspace(.05, .97, 90 if w == 1 else 34) if not bare or t < .3]
    for t in spots:
        r = (7 + 8 * random.random()) * (1.1 - .55 * t) * random.choice([1, 1, .6, 1.2]); x, y = x0 + (x1 - x0) * t + random.uniform(-3, 3), y0 + (y1 - y0) * t
        d.ellipse([x - r, y - r * .9 + 3, x + r, y + r * .9 + 3], fill=(176, 200, 224, 255))
    for t in spots:
        r = (5 + 7 * random.random()) * (1.05 - .55 * t); x, y = x0 + (x1 - x0) * t + random.uniform(-3, 3), y0 + (y1 - y0) * t; d.ellipse([x - r, y - r, x + r, y + r * .8], fill=(243, 249, 255, 255))
save(im, 'fir')
