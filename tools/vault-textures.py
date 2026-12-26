"""Bake Vault Rush's tileable materials. Original, no outside images.
Run: python3 tools/vault-textures.py (needs numpy and Pillow)."""
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / 'public/vault/tex'
N = 512
rng = np.random.default_rng(7)


def noise(beta=1.8, sx=1, sy=1, low=0):
    f = np.fft.fftfreq(N) * N
    k = np.hypot(f[None] * sx, f[:, None] * sy)
    k[0, 0] = 1
    spec = np.fft.fft2(rng.normal(size=(N, N))) * k ** -beta * (k >= low)
    spec[0, 0] = 0
    n = np.fft.ifft2(spec).real
    return n / n.std()


def sat(x): return np.clip(x, 0, 1)
def step(a, b, x):
    t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t)
def blur(a, r):
    big = np.tile(a, (3, 3)).astype(np.float32)
    k = np.exp(-np.arange(-3 * r, 3 * r + 1) ** 2 / (2 * r * r)); k /= k.sum()
    f = np.fft.fftfreq(N)
    g = np.exp(-2 * (np.pi * r) ** 2 * (f[None] ** 2 + f[:, None] ** 2))
    return np.fft.ifft2(np.fft.fft2(a) * g).real


def cells(count, stretch=1.0):
    """Tileable Worley distances and the id of the nearest cell."""
    pts = rng.random((count, 2)) * N
    y, x = np.mgrid[:N, :N]
    best = np.full((N, N), 1e9); second = best.copy(); idx = np.zeros((N, N), int)
    for i, (px, py) in enumerate(pts):
        dx = np.abs(x - px); dx = np.minimum(dx, N - dx)
        dy = np.abs(y - py); dy = np.minimum(dy, N - dy) * stretch
        d = np.hypot(dx, dy); near = d < best
        second = np.where(near, best, np.minimum(second, d)); idx = np.where(near, i, idx); best = np.where(near, d, best)
    return best, second, idx


def save(name, rgb, h, strength):
    Image.fromarray((sat(rgb) * 255).astype(np.uint8)).save(OUT / (name + '.webp'), quality=80, method=6)
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)).save(OUT / (name + '-n.webp'), quality=84, method=6)


def tone(v, *stops):
    xs = [s[0] for s in stops]
    return np.dstack([np.interp(v, xs, [s[1][c] for s in stops]) for c in range(3)])


def cliff():
    b, s, idx = cells(46, 1.7)
    facet = rng.random(46)[idx]
    warp = noise(2.2) * 9
    y = np.arange(N)[:, None] + warp
    strata = .5 + .5 * np.sin(y / N * 2 * np.pi * 9 + noise(2.4) * .8)
    crack = step(-1, 13, s - b + 3.2 * noise(1.5))
    h = .5 * facet + .45 * strata + .1 * noise(1.3) + .6 * crack
    cavity = sat(.5 + (h - blur(h, 7)) * 1.4)
    v = sat(.33 + .16 * (facet - .5) + .20 * strata + .055 * noise(1.1))
    rgb = tone(v, (.15, (.42, .36, .36)), (.4, (.66, .57, .52)), (.65, (.84, .74, .63)), (.9, (.97, .90, .79)))
    rgb *= (.60 + .62 * cavity)[..., None] * (.68 + .32 * crack)[..., None]
    save('rock', rgb, h, 3.4)


def meadow():
    h = np.zeros((N, N)); col = np.zeros((N, N))
    big = Image.new('L', (N * 3, N * 3), 60); d = ImageDraw.Draw(big)
    for _ in range(9500):
        x, y = rng.random(2) * N; a = rng.normal(-1.57, .75); l = rng.uniform(9, 23); c = int(rng.uniform(70, 240))
        for ox in (0, N, 2 * N):
            for oy in (0, N, 2 * N):
                d.line([(x + ox, y + oy), (x + ox + np.cos(a) * l, y + oy + np.sin(a) * l)], fill=c, width=2)
    blade = np.asarray(big.filter(ImageFilter.GaussianBlur(.6)))[N:2 * N, N:2 * N] / 255
    patch = noise(2.1)
    v = sat(.18 + .72 * blade + .07 * patch)
    rgb = tone(v, (.2, (.30, .34, .28)), (.5, (.60, .63, .50)), (.95, (1, .98, .80)))
    save('grass', rgb, blade, 3)


def pavers():
    b, s, idx = cells(30)
    tint = rng.random(30)[idx]
    edge = step(3, 13, s - b)
    grain = noise(1.2)
    h = edge * (.75 + .25 * tint) + .035 * grain
    wear = step(.2, 1.6, noise(2.0)) * .18
    v = sat(.62 + .2 * (tint - .5) + .035 * grain - wear)
    rgb = tone(v, (.2, (.42, .38, .37)), (.6, (.83, .78, .71)), (.9, (1, .97, .90)))
    rgb *= (.38 + .62 * edge)[..., None]
    save('paver', rgb, h, 5)


def panel():
    """Painted alloy plates with bevelled seams, bolts, chips and rain streaks."""
    h = np.ones((N, N)); y, x = np.mgrid[:N, :N]
    lines = np.full((N, N), 1e9)
    rects = [(0, 0, 320, 192), (320, 0, 192, 320), (0, 192, 128, 320), (128, 192, 192, 128), (128, 320, 384, 192)]
    shade = np.zeros((N, N)); bolts = np.zeros((N, N))
    for i, (rx, ry, w, hh) in enumerate(rects):
        inside = (x >= rx) & (x < rx + w) & (y >= ry) & (y < ry + hh)
        d = np.minimum(np.minimum(x - rx, rx + w - 1 - x), np.minimum(y - ry, ry + hh - 1 - y))
        lines = np.where(inside, d, lines); shade += inside * (i * .37 % 1)
        for bx in (rx + 15, rx + w - 16):
            for by in (ry + 15, ry + hh - 16): bolts = np.maximum(bolts, step(6, 4, np.hypot(x - bx, y - by)))
    seam = step(1.5, 5.5, lines)
    grain = noise(1.0)
    h = seam + .25 * bolts + .012 * grain
    chips = step(2.0, 2.3, noise(1.25) + 1.0 * step(12, 3, lines))
    streak = sat(noise(1.7, 3.2, .35) * .5) * .15
    v = .90 + .055 * (shade - .5) + .010 * grain - streak
    rgb = np.dstack([v, v * .985, v * .955])
    rgb = rgb * (1 - chips[..., None] * .82) + chips[..., None] * .82 * np.array([.40, .37, .36])
    rgb *= (.30 + .70 * seam)[..., None] * (1 - .28 * bolts)[..., None]
    save('panel', rgb, h - .1 * chips, 3)


def timber():
    y, x = np.mgrid[:N, :N]
    plank = x // 128; edge = np.minimum(x % 128, 127 - x % 128)
    grain = np.stack([noise(1.5, 5, .22) for _ in range(4)])
    g = np.choose(plank, grain)
    seam = step(1, 6, edge)
    h = seam + .11 * g
    v = sat(.5 + .13 * g + .1 * (np.array([.2, -.4, .5, -.1])[plank]))
    rgb = tone(v, (.15, (.24, .14, .10)), (.5, (.58, .37, .24)), (.9, (.86, .63, .42))) * (.32 + .68 * seam)[..., None]
    save('wood', rgb, h, 3)


def leaves():
    """One soft clump of leaves, bright so the garden palette can tint it."""
    im = Image.new('RGBA', (1024, 1024), (200, 200, 200, 0)); d = ImageDraw.Draw(im)
    for i in range(330):
        r = 370 * np.sqrt(rng.random()) * (1 - .25 * i / 330); a = rng.random() * 6.283
        cx, cy = 512 + r * np.cos(a), 512 + r * np.sin(a); t = a + rng.normal(0, .8); l = rng.uniform(52, 92); w = l * .36
        c = int(np.clip(158 + 88 * i / 330 + rng.normal(0, 9) - (cy - 512) * .05, 130, 255))
        ux, uy = np.cos(t), np.sin(t)
        pts = [(cx + ux * l * s - uy * w * k, cy + uy * l * s + ux * w * k) for s, k in ((-1, 0), (-.35, .85), (.3, .75), (1, 0), (.3, -.75), (-.35, -.85))]
        d.polygon(pts, fill=(c, c, int(c * .93), 255))
        d.line([pts[0], pts[3]], fill=(min(255, c + 26),) * 3 + (255,), width=4)
    im.resize((256, 256), Image.LANCZOS).save(OUT / 'leaf.webp', quality=85, method=6, exact=True)


def cloud():
    y, x = np.mgrid[:N, :N] / N * 2 - 1
    dens = np.full((N, N), -1.); light = np.zeros((N, N))
    for i in range(46):
        px = rng.normal(0, .36); r = rng.uniform(.13, .29) * (1 - .5 * abs(px)); py = .30 - rng.random() * (.62 - .7 * abs(px))
        d = 1 - np.hypot(x - px, y - py) / r
        lit = sat(.55 + .55 * (-(y - py) / r) - .18 * (x - px) / r)
        top = d > dens; light = np.where(top, lit, light); dens = np.maximum(dens, d)
    n = noise(1.5)
    a = step(-.12, .52, dens + n * .13) * step(.62, .22, y) * step(1, .8, np.hypot(x, y))
    l = sat(blur(light, 9) + .05 * n)
    v = .60 + .40 * l
    rgba = np.dstack([v, v, v, a])
    Image.fromarray((sat(rgba) * 255).astype(np.uint8)).save(OUT / 'cloud.webp', quality=80, method=6, exact=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for f in (cliff, meadow, pavers, panel, timber, leaves, cloud): f()
    print(sum(f.stat().st_size for f in OUT.iterdir()) // 1024, 'KB')
