# Paint the mountain pass seen through the carriage doors: seamless night layers that the game scrolls.
# python pass.py OUT
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = sys.argv[1]; R = np.random.default_rng(11)
def save(im, n, q=86): im.save(os.path.join(OUT, 'pass-' + n + '.webp'), quality=q, method=6)
def mix(a, b, t): return a + (b - a) * t
def ridge(w, octaves, seed):          # periodic height line, -1..1
    r = np.random.default_rng(seed); x = np.arange(w) / w * math.tau; y = np.zeros(w)
    for k, a in octaves:
        for j in range(k, k * 2): y += a / k ** .5 * np.sin(j * x + r.uniform(0, math.tau)) * r.uniform(.4, 1)
    return y
# Sky: violet to teal, a big moon with a halo, stars, thin cloud.
W, H = 1024, 512; yy, xx = np.mgrid[0:H, 0:W]; t = (yy / H)[..., None]
sky = mix(np.array([18, 20, 58.]), np.array([88, 106, 168.]), t ** 1.4)
d = np.hypot(xx - 610, yy - 170); sky += np.exp(-d / 95)[..., None] * np.array([120, 130, 150.]) + np.exp(-d / 300)[..., None] * np.array([26, 32, 50.])
for _ in range(330):
    x, y = R.integers(2, W - 2), int(R.uniform(0, .72) * H); sky[y, x] += R.uniform(60, 210) * (1 - y / H)
cloud = sum(np.sin(xx / W * math.tau * k + R.uniform(0, 6) + 2 * np.sin(yy / H * 9 + k)) * np.sin(yy / H * (18 + 5 * k) + R.uniform(0, 6)) / k for k in (1, 2, 3, 5))
sky += np.clip(cloud - .35, 0, 1)[..., None] * np.array([34, 38, 58.])
moon = np.clip(40 - d, 0, 1)[..., None]; crater = 1 - .1 * np.clip(np.sin(xx / 9.) * np.sin(yy / 7. + 1), 0, 1)[..., None]
sky = mix(sky, np.array([255, 247, 222.]) * crater, moon); save(Image.fromarray(np.clip(sky, 0, 255).astype('uint8')), 'sky', 90)
# Snowy peaks: lit from the moon's side, blue in shadow, fading to mist at the foot.
W, H = 2048, 512; yy, xx = np.mgrid[0:H, 0:W]; rgb = np.zeros((H, W, 3)); al = np.zeros((H, W))
for base, amp, seed, near in ((250, 88, 3, 0), (320, 66, 8, 1)):
    h = ridge(W, ((3, .55), (9, .42), (26, .24), (70, .10)), seed); top = base - amp * h
    depth = yy - top[None]; m = np.clip(depth, 0, 1); f = lambda k, sd: ridge(W, ((k, .7), (k * 3, .4), (k * 7, .2)), sd)
    at = lambda a, sh: a[(xx + (sh * np.maximum(depth, 0)).astype(int)) % W]      # gullies run down each flank
    n = at(f(14, seed + 5), .95) - at(f(14, seed + 6), -.95) + .45 * at(f(40, seed + 7), .5)
    slope = np.gradient(h)[None] * 30 + .8 * n; lit = 1 / (1 + np.exp(-4 * slope))
    snow = mix(np.array([62, 78, 134.]), np.array([206, 220, 250.]), lit[..., None]); rock = mix(np.array([30, 38, 78.]), np.array([84, 92, 134.]), lit[..., None])
    c = mix(snow, rock, np.clip((.55 * n + depth / 120. - 1.0) * 2.2, 0, 1)[..., None]); c = mix(c, np.array([108, 126, 184.]), np.clip(depth / (260 - 80 * near), 0, 1)[..., None] * .85 + (0 if near else .12))
    rgb = mix(rgb, c, m[..., None]); al = np.maximum(al, m)
save(Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype('uint8')), 'far', 84)
# Snow-laden pines, two densities.
def pines(name, count, lo, hi, tint, seed, W=2048, H=512):
    r = np.random.default_rng(seed); q = 2; im = Image.new('RGBA', (W * q, H * q), (*tint, 0)); d = ImageDraw.Draw(im)
    for x, s in sorted(((i + r.uniform(-.35, .35)) * W / count, r.uniform(lo, hi)) for i in range(count)):
        depth = r.uniform(0, 1); s *= .75 + .25 * depth; tiers = 9
        for ox in (-W, 0, W):
            if not -200 < x + ox < W + 200: continue
            cx, foot = (x + ox) * q, H * q + 6; d.rectangle([cx - s * .016 * q, foot - s * .2 * q, cx + s * .016 * q, foot], fill=(28, 20, 40, 255))
            body = tuple(int(mix(a, b, depth * .5)) for a, b in zip(tint, (62, 84, 132)))
            for k in range(tiers):          # drooping skirts of needles, each carrying snow on the moonlit side
                u = k / (tiers - 1); rr = np.random.default_rng(int(x * 7) + k); yb = foot - s * q * (.08 + .80 * u); w = s * q * (.235 * (1 - u) ** .9 + .018) * rr.uniform(.88, 1.1); h = s * q * .17 * (1.15 - .5 * u)
                def skirt(sw, y0, sag, lobes):
                    pts = [(cx, yb - h)]
                    for v in np.linspace(1, -1, lobes * 6 + 1): pts.append((cx + sw * v, y0 + sag * (1 - v * v) + abs(math.sin((v + 1) * lobes * math.pi / 2)) * h * .13 + (abs(v) ** 6) * -h * .06))
                    return pts
                n = 5 if u < .6 else 3
                d.polygon(skirt(w, yb, h * .16, n), fill=(*[int(c * .72) for c in body], 255)); d.polygon(skirt(w * .97, yb - h * .10, h * .14, n), fill=(*body, 255))
                sn = skirt(w * .80, yb - h * .36, h * .10, n); d.polygon(sn, fill=(118, 142, 200, 255)); d.polygon([sn[0]] + [(max(cx - w * .16, a), b) for a, b in sn[1:]], fill=(214, 227, 253, 255))
    a = np.asarray(im.resize((W, H), Image.LANCZOS)).astype(float); fog = np.clip((np.arange(H) / H - .55) / .45, 0, 1)[:, None, None] * .5
    a[..., :3] = mix(a[..., :3], np.array([112, 130, 188.]), fog); save(Image.fromarray(a.clip(0, 255).astype('uint8')), name, 84)
pines('wood', 74, 170, 300, (22, 40, 74), 5); pines('trees', 17, 380, 500, (14, 30, 52), 9)
# Drifted snow, tileable.
N = 512; yy, xx = np.mgrid[0:N, 0:N] / N * math.tau; f = np.zeros((N, N))
for _ in range(60):
    a, b = R.integers(-14, 15), R.integers(1, 26); f += np.sin(a * xx + b * yy + R.uniform(0, 6)) / (abs(a) + b) ** .8
g = np.clip(.5 + f * .16 + (np.roll(f, 5, 0) - f) * .3 + R.normal(0, .025, (N, N)), 0, 1)[..., None]
save(Image.fromarray(mix(np.array([92, 112, 176.]), np.array([222, 232, 255.]), g).clip(0, 255).astype('uint8')), 'snow', 80)
