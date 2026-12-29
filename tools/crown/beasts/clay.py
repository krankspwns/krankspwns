"""Sculpting helpers for the Crown Clash attack cast.

Bodies are signed distance fields turned into smooth meshes. Hair, feathers,
horns and claws are lofted along curves and planted on that surface. Every
vertex carries four palette weights, a material, baked shade and joint weights,
so one file serves all three evolution tiers.
Axes: +x is the bite direction, +y is up, +z faces the table.
"""
import json, struct, gzip
import numpy as np
from skimage import measure
F = np.float32
SKIN, FUR, FEATHER, HORN, METAL, EYE, GLOW, WET, WEB, CLOTH = range(10)
rng = np.random.default_rng(11)
def V(*a): return np.array(a, F)
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def ell(P, c, r, tilt=0):
    q = P - V(*c)
    if tilt:
        cs, sn = np.cos(tilt), np.sin(tilt)
        q = np.stack([q[..., 0] * cs + q[..., 1] * sn, -q[..., 0] * sn + q[..., 1] * cs, q[..., 2]], -1)
    q = q / V(*r)
    k = np.linalg.norm(q, axis=-1); g = np.linalg.norm(q / V(*r), axis=-1) + 1e-6
    return k * (k - 1) / g
def cone(P, a, b, ra, rb, sq=(1, 1, 1)):
    s = V(*sq); a = V(*a) / s; b = V(*b) / s; p = P / s - a; d = b - a
    t = np.clip((p @ d) / (d @ d), 0, 1)
    return (np.linalg.norm(p - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)) * min(sq)
def chain(P, pts, rs, k=6, sq=(1, 1, 1)):
    d = None
    for i in range(len(pts) - 1):
        c = cone(P, pts[i], pts[i + 1], rs[i], rs[i + 1], sq)
        d = c if d is None else smin(d, c, k)
    return d
def sym(P): return P * V(1, 1, 0) + np.abs(P[..., 2:]) * V(0, 0, 1)
def many(k, *ds):
    d = ds[0]
    for e in ds[1:]: d = smin(d, e, k)
    return d
def curve(pts, n):
    """Catmull-Rom through rows of any width."""
    p = np.asarray(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for t in np.linspace(0, len(p) - 3 - 1e-6, n):
        i = int(t); f = t - i; a, b, c, d = p[i:i + 4]
        out.append(.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return np.array(out)
def slot(*w):
    w = np.array(w + (0,) * (4 - len(w)), float); return w / w.sum()

class Model:
    def __init__(self, name, field=None):
        self.name, self.field, self.parts, self.joints, self.segs = name, field, [], [], []
    def joint(self, name, parent, at): self.joints.append((name, parent, tuple(map(float, at))))
    def seg(self, joint, a, b, r): self.segs.append((self.index(joint), V(*a), V(*b), r))
    def index(self, name): return [j[0] for j in self.joints].index(name)
    def weigh(self, P, only=None):
        """Smooth weights by distance to each joint's own bone."""
        P = np.asarray(P, F); W = np.zeros((len(P), len(self.joints)))
        for j, a, b, r in self.segs:
            if only and self.joints[j][0] not in only: continue
            d = b - a; t = np.clip(((P - a) @ d) / (d @ d + 1e-9), 0, 1)
            W[:, j] = np.maximum(W[:, j], 1 / (.02 + (np.linalg.norm(P - a - t[:, None] * d, axis=1) / r) ** 6))
        return W
    def add(self, P, N, I, mat, w, uv=None, bone=None, only=None, shade=None, W=None):
        P = np.asarray(P, F); n = len(P)
        if W is None:
            if bone is not None: W = np.zeros((n, len(self.joints))); W[:, self.index(bone)] = 1
            else: W = self.weigh(P, only)
        w = np.asarray(w, float)
        if w.ndim == 1: w = np.tile(w, (n, 1))
        self.parts.append(dict(P=P, N=np.asarray(N, F), I=np.asarray(I, int), m=np.full(n, mat), w=w,
            uv=np.zeros((n, 2)) if uv is None else np.asarray(uv, float), W=W,
            ao=np.ones(n) if shade is None else np.broadcast_to(shade, n).astype(float)))
    def solid(self, field, lo, hi, step, mat, colour, uv=None, **kw):
        """Mesh a distance field. colour(P,N) returns palette weights."""
        ax = [np.arange(a, b + step, step, F) for a, b in zip(lo, hi)]
        G = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
        D = np.stack([field(s) for s in G])
        v, f, _, _ = measure.marching_cubes(D, 0); P = (v * step + np.array(lo)).astype(F)
        e = .35; N = np.stack([field(P + V(*(e * np.eye(3)[i]))) - field(P - V(*(e * np.eye(3)[i]))) for i in range(3)], -1); N = unit(N)
        P = P - N * field(P)[:, None]
        a, b, c = P[f[:, 0]], P[f[:, 1]], P[f[:, 2]]
        if np.sum(np.einsum('ij,ij->i', np.cross(b - a, c - a), N[f[:, 0]])) < 0: f = f[:, ::-1]
        self.add(P, N, f, mat, colour(P, N) if callable(colour) else colour, None if uv is None else uv(P, N), **kw)
        return P, N
    def tube(self, pts, mat, w, ring=8, n=None, up=(0, 0, 1), flat=None, wtip=None, wf=None, tint=None, uvf=None, **kw):
        """Loft x,y,z,r[,r2] rows. uv runs along and around the length."""
        pts = np.asarray(pts, float); q = curve(pts, n or max(5, (len(pts) - 1) * 4)); m = len(q)
        r = np.maximum(q[:, 3], .02); r2 = np.maximum(q[:, 4], .02) if q.shape[1] > 4 else r * (flat or 1)
        T = unit(np.gradient(q[:, :3], axis=0)); s = V(*up); P = []; N = []; UV = []
        for i in range(m):
            s = s - T[i] * (s @ T[i]); s = s / (np.linalg.norm(s) + 1e-9); o = np.cross(T[i], s)
            for j in range(ring + 1):
                a = 2 * np.pi * j / ring; c, d = np.cos(a), np.sin(a)
                P.append(q[i, :3] + s * c * r[i] + o * d * r2[i]); N.append(s * c * r2[i] + o * d * r[i]); UV.append((i / (m - 1), j / ring))
        I = []; R = ring + 1
        for i in range(m - 1):
            for j in range(ring): a = i * R + j; I += [(a, a + 1, a + R), (a + 1, a + R + 1, a + R)]
        P = np.array(P); N = unit(np.array(N)); I = np.array(I); UV = np.array(UV)
        g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
        if np.einsum('ij,ij->', g, N[I[:, 0]]) < 0: I = I[:, ::-1]
        g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); acc = np.zeros_like(P)      # true surface normals, seam welded
        for c in range(3): np.add.at(acc, I[:, c], g)
        acc = acc.reshape(m, R, 3); acc[:, 0] += acc[:, -1]; acc[:, -1] = acc[:, 0]
        for e in (0, -1):
            if r[e] < .2: acc[e] = acc[e].sum(0)
        acc = acc.reshape(-1, 3); ok = np.linalg.norm(acc, axis=1) > 1e-6; N[ok] = unit(acc[ok])
        w = np.asarray(w, float)
        if wtip is not None and w.ndim == 1: k = UV[:, :1] ** 1.5; w = w * (1 - k) + np.asarray(wtip, float) * k
        if tint: w = tint(UV, P)
        if uvf: UV = uvf(UV)
        if wf: kw['W'] = wf(P)
        self.add(P, N, I, mat, w, UV, **kw); return P, N
    def ball(self, c, r, mat, w, n=14, look=None, **kw):
        r = np.broadcast_to(np.asarray(r, float), 3); u = np.linspace(0, np.pi, n); v = np.linspace(0, 2 * np.pi, n * 2 - 1); R = len(v)
        S = np.array([(np.cos(a), np.sin(a) * np.cos(b), np.sin(a) * np.sin(b)) for a in u for b in v]); I = []
        for i in range(n - 1):
            for j in range(R - 1): a = i * R + j; I += [(a, a + 1, a + R), (a + 1, a + R + 1, a + R)]
        I = np.array(I); P = S * r; g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
        if np.einsum('ij,ij->', g, S[I[:, 0]]) < 0: I = I[:, ::-1]
        uv = None
        if look is not None:   # eyes: gaze-plane coordinates, pupil at 0,0; the far side sits past 2
            l = unit(V(*look)); x = unit(np.cross(V(0, 1, 0), l)); y = np.cross(l, x); uv = np.stack([S @ x, S @ y], 1); uv[S @ l < 0] += 3
        self.add(P + np.array(c), unit(S / r), I, mat, w, uv, **kw)
    def claw(self, a, b, c, r, w=(1, 0, 0, 0), mat=HORN, **kw): self.tube([(*a, r), (*b, r * .72), (*c, 0)], mat, slot(*w), ring=6, n=6, **kw)
    def blade(self, root, d, nrm, length, width, mat, w, wtip=None, curl=.25, lift=.25, thick=.28, n=6, ring=6, W=None, droop=0, **kw):
        """One lock of hair or one feather, laid along the surface."""
        d = unit(np.asarray(d, float)); nrm = unit(np.asarray(nrm, float)); root = np.asarray(root, float)
        side = np.cross(nrm, d); prof = [(0, .42), (.25, .95), (.55, 1), (.82, .62), (1, 0)] if mat != FEATHER else [(0, .35), (.2, .85), (.6, 1), (.88, .8), (1, .1)]
        pts = [(*(root + d * u * length + nrm * length * (lift * u - curl * u * u) + V(0, -1, 0) * droop * length * u * u), width * h, width * h * thick) for u, h in prof]
        if W is not None: W = np.tile(W, (n * (ring + 1), 1))
        self.tube(pts, mat, w, ring=ring, n=n, up=side, wtip=wtip, W=W, **kw)
    def plant(self, P, N, count, gap, where, flow, length, width, colour, mat=FUR, sink=1.5, jitter=.18, only=None, **kw):
        """Scatter locks over a sculpted surface, back to front so tips overlap."""
        ok = np.where(where(P))[0]; rng.shuffle(ok); pick = []
        for i in ok:
            if len(pick) >= count: break
            if all(np.sum((P[i] - P[j]) ** 2) > gap * gap for j in pick[-400:]): pick.append(i)
        for i in pick:
            p, m = P[i], N[i]; d = np.asarray(flow(p), float) + rng.normal(0, jitter, 3); d = d - m * (d @ m)
            L = length(p) if callable(length) else length; B = width(p) if callable(width) else width; s = rng.uniform(.82, 1.2)
            c, tip = colour(p, m)
            self.blade(p - m * sink, d, m, L * s, B * s, mat, c, wtip=tip, W=self.weigh(p[None], only)[0], **kw)
        return len(pick)
    def shade(self, strength=1):
        if not self.field: return
        for p in self.parts:
            o = np.zeros(len(p['P']))
            for d in (3, 7, 14, 24): o += np.clip(d - self.field(p['P'] + p['N'] * d), 0, 2 * d) / d * (.42 if d < 10 else .26)
            p['ao'] = p['ao'] * np.clip(1 - .62 * strength * o, .16, 1)
    def save(self, path):
        self.shade(); n = 0; A = {k: [] for k in 'P N w m ao uv J W I'.split()}
        for p in self.parts:
            W = p['W'].copy(); top = np.argsort(-W, 1)[:, :4]; q = np.take_along_axis(W, top, 1)
            if q.shape[1] < 4: k = 4 - q.shape[1]; q = np.pad(q, ((0, 0), (0, k))); top = np.pad(top, ((0, 0), (0, k)))
            q = q / q.sum(1, keepdims=True); q[q < .02] = 0; q = q / q.sum(1, keepdims=True); b = np.round(q * 255).astype(int); b[:, 0] += 255 - b.sum(1)
            A['P'].append(p['P']); A['N'].append(p['N']); A['w'].append(p['w']); A['m'].append(p['m']); A['ao'].append(p['ao']); A['uv'].append(p['uv']); A['J'].append(top); A['W'].append(b); A['I'].append(p['I'] + n); n += len(p['P'])
        A = {k: np.concatenate(v) for k, v in A.items()}
        assert n < 65536, n
        size = float(np.abs(A['P']).max()); u8 = lambda x: np.clip(np.round(x), 0, 255).astype('<u1')
        cols = [('position', np.round(A['P'] / size * 32767).astype('<i2')), ('normal', np.round(unit(A['N']) * 127).astype('<i1')), ('tint', u8(A['w'] / np.maximum(A['w'].sum(1, keepdims=True), 1e-6) * 255)),
            ('kind', np.stack([u8(A['m']), u8(A['ao'] * 255)], 1)), ('uv', np.round(np.clip(A['uv'], -8, 8) * 4095).astype('<i2')), ('skinIndex', A['J'].astype('<u1')), ('skinWeight', A['W'].astype('<u1')), ('index', A['I'].reshape(-1).astype('<u2'))]
        body = b''.join(c.T.tobytes() if c.ndim > 1 else c.tobytes() for _, c in cols)   # planar: compresses far better
        head = json.dumps(dict(n=n, i=int(A['I'].size), size=size, joints=self.joints), separators=(',', ':')).encode()
        raw = struct.pack('<I', len(head)) + head + body; z = gzip.compress(raw, 9, mtime=0); open(path, 'wb').write(z)
        print(f'{self.name}: {n} vertices, {A["I"].size // 3} triangles, {len(self.joints)} joints, {len(z) // 1024} KB')
