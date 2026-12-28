# Seamless surfaces for the trial island: colour + height-derived normals, and painted plant cards.
# python surfaces.py OUT
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); N = 1024; R = np.random.default_rng(5)
def noise(beta, lo=1, hi=512, sx=1, sy=1, n=N):      # periodic, 0..1
    f = np.fft.fftfreq(n, 1 / n); k = np.hypot(f[:, None] * sy, f[None] * sx); a = np.where((k >= lo) & (k <= hi), np.maximum(k, 1) ** -beta, 0)
    x = np.fft.ifft2(np.fft.fft2(R.standard_normal((n, n))) * a).real; x = (x - x.mean()) / x.std(); return 1 / (1 + np.exp(-1.6 * x))
def cells(count, warp=0, n=N):          # periodic Worley: nearest, edge distance, cell id
    p = R.random((count, 2)); y, x = np.mgrid[0:n, 0:n] / n
    if warp: x = x + (noise(1.6, 2, 60) - .5) * warp; y = y + (noise(1.6, 2, 60) - .5) * warp
    d = np.full((3, n, n), 9.); who = np.zeros((n, n), int)
    for i, (a, b) in enumerate(p):
        dx = np.abs((x - a + .5) % 1 - .5); dy = np.abs((y - b + .5) % 1 - .5); q = np.hypot(dx, dy); m = q < d[0]
        d[1] = np.where(m, d[0], np.minimum(d[1], q)); d[0] = np.where(m, q, d[0]); who = np.where(m, i, who)
    return d[0], d[1] - d[0], who
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (np.asarray(b) - a) * t[..., None]
def rgb(h): return np.array([(h >> k & 255) / 255 for k in (16, 8, 0)])
def save(name, col, h, strength, q=84):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength; l = np.sqrt(gx ** 2 + gy ** 2 + 1)
    # normal in RG; B carries the height for blending
    out = np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, (h - h.min()) / np.ptp(h)], -1)
    Image.fromarray((np.clip(col, 0, 1) * 255).astype('uint8')).save(f'{OUT}/{name}.webp', quality=q, method=6)
    Image.fromarray((out * 255).astype('uint8')).save(f'{OUT}/{name}-n.webp', quality=88, method=6)
# Weathered limestone, neutral so each block can be tinted.
big, mid, fine = noise(1.7, 1, 40), noise(1.25, 6, 200), noise(.45, 60, 512); _, e, _ = cells(9, .16); crack = (1 - ss(0, .0065, e)) * ss(.52, .66, noise(1.6, 1, 12))
pits = ss(.70, .86, noise(.7, 30, 200)); chisel = noise(.9, 8, 220, 1, 6)
h = .5 * mid + .22 * big + .16 * fine + .12 * chisel - .34 * pits - .9 * crack
c = mix(np.ones((N, N, 3)) * rgb(0xcfc6b6), rgb(0xf4ecdc), ss(.3, .75, big)); c = mix(c, rgb(0xb3a38e), ss(.55, .9, mid) * .5); c = mix(c, rgb(0xa79a90), pits * .55); c = mix(c, rgb(0x6f625a), crack * .8); c *= (.93 + .14 * fine)[..., None]
save('stone', c, h, 9)
# Moss and short turf.
d0, e0, w = cells(420, .03); clump = 1 - np.clip(d0 / .036, 0, 1) ** 1.5; blade = noise(.35, 60, 512, 1, 2.4); big = noise(1.8, 1, 14)
h = .55 * clump + .5 * blade; c = mix(np.ones((N, N, 3)) * rgb(0x35501f), rgb(0x7d9a35), ss(.25, .85, .5 * clump + .5 * blade)); c = mix(c, rgb(0xa9a544), ss(.55, .9, big) * .45); c = mix(c, rgb(0x2a3a1c), (1 - ss(0, .3, clump)) * .6)
save('moss', c, h, 7)
# Bark: long broken ridges.
y, x = np.mgrid[0:N, 0:N] / N; wob = (noise(1.8, 1, 24, 3, 1) - .5) * .05; r = np.abs(np.sin((x + wob) * np.pi * 8 + 1.2 * (noise(1.7, 1, 12, 2, 1) - .5))); r2 = np.abs(np.sin((x + wob * 1.5) * np.pi * 19 + 3 * noise(1.5, 1, 20, 3, 1)))
h = .6 * r ** .6 + .25 * r2 + .3 * noise(1, 6, 300, 1, 4); c = mix(np.ones((N, N, 3)) * rgb(0x3a2624), rgb(0x8d6c60), ss(.35, .95, h)); c = mix(c, rgb(0xab9488), ss(.8, 1.05, h) * .6)
save('bark', c, h, 12)
# ---- cards, drawn at 4x ----
def card(name, size, draw, q=88):
    im = Image.new('RGBA', (size * 3, size * 3), (0, 0, 0, 0)); draw(im, ImageDraw.Draw(im), size * 3); a = np.asarray(im.resize((size, size), Image.LANCZOS)).astype(float)
    # bleed colour under the transparent edge so mipmaps don't fringe
    al = a[..., 3:] / 255; pre = a[..., :3] * al; b = np.stack([np.asarray(Image.fromarray(pre[..., i].astype('uint8')).filter(ImageFilter.GaussianBlur(9))) for i in range(3)], -1); w = np.asarray(Image.fromarray((al[..., 0] * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(9)))[..., None] / 255
    a[..., :3] = np.where(al > .5, a[..., :3], b / np.maximum(w, 1e-3)); Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA').save(f'{OUT}/{name}.webp', quality=q, method=6, exact=True)
def lum(c, k): return tuple(int(np.clip(v * k, 0, 1) * 255) for v in rgb(c)) + (255,)
def petal(d, x, y, a, r, w, col):
    pts = [(x + np.cos(a) * t * r - np.sin(a) * s * w * np.sin(np.pi * min(1, t ** .7)), y + np.sin(a) * t * r + np.cos(a) * s * w * np.sin(np.pi * min(1, t ** .7))) for s in (1, -1) for t in (np.linspace(0, 1, 9) if s > 0 else np.linspace(1, 0, 9))]; d.polygon(pts, fill=col)
def blossom(im, d, n):
    for i in range(20): a = R.random() * 6.28; q = R.random() ** .6 * n * .52; petal(d, n / 2 + np.cos(a) * q * .6, n / 2 + np.sin(a) * q * .6, a + R.normal() * .5, n * .10, n * .022, lum([0x7d2f56, 0x5a3a2a, 0x9a3f68][i % 3], .9))
    spots = sorted(((R.random() ** .55 * n * .43, R.random() * 6.28) for _ in range(74)), key=lambda p: -p[0])
    for i, (q, a) in enumerate(spots):
        x, y = n / 2 + np.cos(a) * q, n / 2 + np.sin(a) * q; s = n * (.040 + .018 * R.random()); k = .74 + .28 * i / 74 + R.random() * .06; t = R.random() * 6.28; base = [0xffc4dc, 0xffabcf, 0xffdcea][i % 3]
        for j in range(5): b = t + j * 1.2566; petal(d, x, y, b, s, s * .42, lum(base, k * .86)); petal(d, x + np.cos(b) * s * .16, y + np.sin(b) * s * .16, b, s * .74, s * .30, lum(base, k))
        d.ellipse([x - s * .2, y - s * .2, x + s * .2, y + s * .2], fill=lum(0xd9447f, 1)); d.ellipse([x - s * .09, y - s * .09, x + s * .09, y + s * .09], fill=lum(0xffe08a, 1))
def ivy(im, d, n):
    for i in range(22):
        a = R.random() * 6.28; q = (1 - i / 24) * n * .36; x, y = n / 2 + np.cos(a) * q, n / 2 + np.sin(a) * q; s = n * (.10 + .05 * R.random()); t = R.normal() * .7 + 1.57; k = .62 + .5 * i / 22; col = [0x4d7a2c, 0x5f8f34, 0x3f6d33][i % 3]
        out = [(x + np.cos(t + b) * s * r, y + np.sin(t + b) * s * r) for b, r in ((0, 1.1), (.45, .62), (.95, .95), (1.5, .55), (2.2, .72), (3.14, .28), (-2.2, .72), (-1.5, .55), (-.95, .95), (-.45, .62))]
        d.polygon(out, fill=lum(col, k))
        for b in (0, .95, -.95): d.line([(x, y), (x + np.cos(t + b) * s * .8, y + np.sin(t + b) * s * .8)], fill=lum(col, k * 1.45), width=max(2, n // 260))
def fern(im, d, n):
    for g in range(7):
        a = -1.57 + (g - 3) * .36; L = n * (.92 - .07 * abs(g - 3)); px, py = n / 2, n * .985
        for t in np.linspace(.08, 1, 26):
            b = a + (g - 3) * .16 * t * t * 2; x = n / 2 + np.cos(b) * L * t * .95; y = n * .985 + np.sin(b) * L * t * .95; w = L * .17 * np.sin(np.pi * min(1, t * .92 + .1)); k = .55 + .55 * t
            for s in (1, -1): petal(d, x, y, b + s * 1.05, w, w * .2, lum(0x5f9a3a if g % 2 else 0x4f8a3c, k))
            d.line([(px, py), (x, y)], fill=lum(0x8aa84a, k), width=max(2, n // 220)); px, py = x, y
card('blossom', 512, blossom); card('ivy', 512, ivy); card('fern', 512, fern)
print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT)) if f.endswith('webp')})
