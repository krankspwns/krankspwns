# Ray-marched sunset clouds for the trial island's panorama. python sky.py OUT.npy WIDTH
import sys, numpy as np
from multiprocessing import Pool
W = int(sys.argv[2]); H = W // 2
SUN = np.array([-.52, .62, .52]); SUN /= np.linalg.norm(SUN)       # z up, y north
def vol(n, octaves, seed):
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n, 1 / n); k = np.sqrt(f[:, None, None] ** 2 + f[None, :, None] ** 2 + f[None, None] ** 2); a = np.where((k > 0) & (k < n / 2.2), np.maximum(k, 1) ** -octaves, 0)
    x = np.fft.ifftn(np.fft.fftn(r.standard_normal((n, n, n))) * a).real; return ((x - x.mean()) / x.std()).astype(np.float32)
A = vol(128, 2.35, 1); B = vol(128, 1.9, 2)
def tri(v, p):
    p = p % 1 * 128; i = p.astype(np.int32); f = (p - i).astype(np.float32); f = f * f * (3 - 2 * f); j = (i + 1) & 127; i &= 127; o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + v[(j if a else i)[..., 0], (j if b else i)[..., 1], (j if c else i)[..., 2]] * (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
    return o
# Two decks: a sea of cloud below the islands, and towering cumulus above the horizon.
def dens(p, deck):
    z = p[..., 2]
    if deck == 0: lo, hi, cov = -95, -26, .42
    else: lo, hi, cov = 60, 330, -.42
    t = np.clip((z - lo) / (hi - lo), 0, 1); shape = np.minimum(t * 7, 1) * (1 - t) ** (.75 if deck else .45) * 1.15
    s = 1 / (1500 if deck else 640); n = tri(A, p * s) * .8 + tri(B, p * s * 3.7) * .27; far = tri(B, p * s * 11) * .10
    return np.clip((n + far + cov) * .75 + shape * 1.25 - 1.02, 0, 1) * (t > 0) * (t < 1)
def rows(r):
    v, u = np.meshgrid(np.arange(*r), np.arange(W), indexing='ij'); el = (.5 - (v + .5) / H) * np.pi; az = ((u + .5) / W - .5) * 2 * np.pi     # centre column looks north
    d = np.stack([np.cos(el) * np.sin(az), np.cos(el) * np.cos(az), np.sin(el)], -1).astype(np.float32); mu = d @ SUN; z = d[..., 2:]
    up = np.clip(z, 0, 1) ** .55; sky = np.array([1.06, .74, .56]) * (1 - up) ** 2.4 + np.array([.60, .46, .84]) * 2 * up * (1 - up) + np.array([.13, .22, .62]) * up ** 1.4
    sky = np.where(z < 0, np.array([.92, .70, .68]) * np.exp(z * 5) + np.array([.42, .40, .74]) * (1 - np.exp(z * 5)), sky); glow = np.clip(mu, 0, 1)[..., None]; sky = sky + np.array([1.0, .62, .30]) * (.42 * glow ** 7 + .8 * glow ** 60) + np.array([1, .9, .7]) * 9 * glow ** 2600
    col = np.zeros_like(d); T = np.ones(d.shape[:2], np.float32)
    for deck in (0, 1):
        lo, hi = ((-95, -26), (60, 330))[deck]; dz = d[..., 2]; ok = dz < -.004 if deck == 0 else dz > .012
        dzz = np.where(ok, dz, 1); t0 = np.where(ok, (hi if deck == 0 else lo) / dzz, 0); t1 = np.where(ok, (lo if deck == 0 else hi) / dzz, 0); t1 = np.minimum(t1, t0 + 2400); ok &= t0 < 5200; n = 54
        jit = np.random.default_rng(r[0]).random(T.shape); st = (t1 - t0) / n
        for i in range(n):
            t = t0 + st * (i + jit); p = d * t[..., None]; m = ok & (T > .01)
            if not m.any(): break
            q = p[m]; de = dens(q, deck); live = de > .002; q = q[live]; de = de[live]; tau = 0
            for s in (9, 26, 60, 120): tau = tau + dens(q + SUN * s, deck) * s * .62
            idx = np.argwhere(m)[live]; a, b = idx[:, 0], idx[:, 1]; M = mu[a, b]
            hg = lambda g: (1 - g * g) / (1 + g * g - 2 * g * M) ** 1.5; ph = .55 * hg(.55) + .45 * hg(-.15)
            L = np.exp(-tau * .055)[:, None] * ph[:, None] * np.array([1.0, .74, .50]) * 1.35 + np.exp(-tau * .012)[:, None] * np.array([.80, .52, .56]) * .42; hgt = np.clip((q[:, 2] - lo) / (hi - lo), 0, 1)[:, None]; L = L + (np.array([.36, .33, .66]) * (.55 + .6 * hgt)) * .85
            al = 1 - np.exp(-de * st[a, b] * .075); haze = np.exp(-t[a, b] / 3300)[:, None]; back = sky[a, b] if deck else np.array([.95, .74, .70]) + (sky[a, b] - np.array([.95, .74, .70]))
            col[a, b] += (L * haze + back * (1 - haze)) * (al * T[a, b])[:, None]; T[a, b] *= 1 - al
    return col + sky * T[..., None]
if __name__ == '__main__':
    cuts = np.linspace(0, H, 25).astype(int)
    with Pool(4) as p: im = np.concatenate(p.map(rows, list(zip(cuts, cuts[1:])), chunksize=1))
    np.save(sys.argv[1], im.astype(np.float16)); from PIL import Image
    t = im * .95; t = t * (1 + t / 9) / (1 + t * .55); Image.fromarray((np.clip(t, 0, 1) ** (1 / 2.2) * 255).astype('uint8')).save(sys.argv[1].replace('.npy', '.png'))
