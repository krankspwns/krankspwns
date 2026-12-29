"""python tools/crown/paint-arsenal.py SOURCE_DIR [name ...]  — repaint the weapon sheets like the creatures:
brush dabs, warm light over cool shade, engraved lines in the dark parts and a gold-leaf edge.
SOURCE_DIR holds the plain sheets from pack-forge.py; painting an already painted sheet would double the effect."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
dest = Path('public/models/crown')
# columns, rows, brush radius, line spacing, edge width, line strength
LOOK = {'hammer': (5, 3, 4, 11, 3.4, .75), 'katana': (4, 2, 2, 9, 1.2, .25), 'cards': (4, 2, 3, 9, 2.6, .42), 'ice': (4, 2, 3, 10, 2.4, .5), 'meteors': (4, 2, 3, 9, 2.4, .5),
        'thunder': (4, 2, 4, 10, 2.2, .42, 1.75), 'comet': (4, 2, 5, 12, 0, .5), 'blackhole': (4, 2, 1, 8, 0, 0),     # soft lights have no gilded outline
        **{f'swords-{t}': (5, 2, 2, 7, 1.7, .6) for t in (1, 2, 3)}, **{f'ufo-{t}': (5, 2, 2, 7, 2, .6) for t in (1, 2, 3)}, **{f'cannon-{t}': (2, 1, 3, 9, 2.6, .7) for t in (1, 2, 3)}}
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def brush(c, a, r):     # Kuwahara: each pixel takes the calmest of its four corners, which reads as a brush dab
    w = np.maximum(a, 1e-4); lum = c @ np.array([.3, .55, .15]); best = np.full(a.shape, 9.); out = c.copy(); n = r * 2 + 1
    for dy in (-r, r):
        for dx in (-r, r):
            f = lambda q: nd.shift(nd.uniform_filter(q, n), (dy, dx), order=0, mode='nearest')
            m = np.maximum(f(w), 1e-4); mean = f(lum * w) / m; var = f(lum * lum * w) / m - mean ** 2
            pick = var < best; best = np.where(pick, var, best)
            for i in range(3): out[..., i] = np.where(pick, f(c[..., i] * w) / m, out[..., i])
    return out
def paint(tile, r, gap, rim, lines, lift=1):
    q = np.asarray(tile.convert('RGBA'), float) / 255; c, a = q[..., :3], q[..., 3]; h, w = a.shape
    if a.max() < .1: return tile
    c = 1 - (1 - c) ** lift; c = brush(c, a, r) * .8 + c * .2; rng = np.random.default_rng(7); y, x = np.mgrid[:h, :w].astype(float)   # one seed: dabs stay put as it turns
    seeds = np.zeros((h, w), bool); seeds[rng.integers(0, h, h * w // (r * r * 34)), rng.integers(0, w, h * w // (r * r * 34))] = True
    near = nd.distance_transform_edt(~seeds, return_distances=False, return_indices=True); tone = rng.random((h, w))[near[0], near[1]] - .5
    lum = c @ np.array([.3, .55, .15]); s = step(.12, .62, lum + tone * .05)[..., None]
    c = np.clip(lum[..., None] + (c - lum[..., None]) * 1.14, 0, 1) * (1 + tone[..., None] * .16)
    c = c * (np.array([.80, .80, 1.10]) * (1 - s) + np.array([1.08, 1.0, .88]) * s)
    ink = c * .26 + np.array([.03, .03, .09]); soft = nd.gaussian_filter(lum, r * .7)
    for sign, dark in ((1, .50), (-1, .26)):
        u = np.abs(((x * .62 + sign * y) / gap + tone * .12) % 1 - .5) * 2; width = step(dark, dark * .35, soft) * .55
        c = c + (ink - c) * ((1 - step(width - .16, width + .16, u)) * (width > .03) * lines * step(.03, .08, soft) * step(.35, .7, a))[..., None]
    if not rim: return Image.fromarray((np.dstack([np.clip(c, 0, 1), a]) * 255 + .5).astype('uint8'), 'RGBA')
    body = nd.binary_fill_holes(a > .12); d = nd.distance_transform_edt(body);     # glass counts as solid, so only the outline is gilded
    glint = (.62 + .5 * step(.15, .75, soft))[..., None]
    leaf = step(rim * .35, rim * .7, d) * (1 - step(rim * 1.5, rim * 2, d)) * body; line = (1 - step(rim * .35, rim * .8, d)) * (a > .02)
    c = c + (np.array([1.0, .80, .42]) * glint - c) * (leaf * .85)[..., None]; c = c + (np.array([.07, .05, .13]) - c) * (line * .85)[..., None]
    return Image.fromarray((np.dstack([np.clip(c, 0, 1), a]) * 255 + .5).astype('uint8'), 'RGBA')
if __name__ == '__main__':
    src = Path(sys.argv[1])
    for name in sys.argv[2:] or [*LOOK, 'ninja']:
        o = Image.open(src / f'{name}.webp').convert('RGBA')
        if name == 'ninja': cols, rows, W, H, look = 4, 2, 360, 240, (2, 7, 1.8, .6)     # only the throwing stars at the top
        else: cols, rows, *look = LOOK[name]; W, H = o.width // cols, o.height // rows
        for i in range(cols * rows):
            box = (W * (i % cols), H * (i // cols)); o.paste(paint(o.crop((*box, box[0] + W, box[1] + H)), *look), box)
        o.save(dest / f'{name}.webp', quality=90, method=6); print(name, round((dest / f'{name}.webp').stat().st_size / 1024), 'KB')
