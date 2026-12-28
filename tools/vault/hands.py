# Sculpt the first-person hands, forearms and sleeves for Vault Rush.
#   python tools/vault/hands.py public/models/vault/hands.glb      (numpy, scikit-image, fast-simplification)
# Everything is a right hand, palm down: fingers -Z, back of the hand +Y, thumb -X, elbow +Z.
# COLOR_0 holds only baked soft shadow. public/vault/hands.js paints and dresses each avatar.
import json, struct, sys
from multiprocessing import Pool
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification

STEP = .0016
V = lambda *a: np.array(a, float)

def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)
def ball(p, c, r):
    q = (p - c) / r; n = np.linalg.norm(q, axis=-1); m = np.linalg.norm(q / r, axis=-1)
    return n * (n - 1) / np.maximum(m, 1e-9)
def rod(p, a, b, ra, rb, flat=1.):
    p = p * V(1, 1, 1); ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)

# ---- finger paths: an arc round whatever the hand is holding ----
def finger(x, pose, reach, length, splay, start=-.046):
    n = 7
    if pose == 'open':
        t = np.linspace(0, 1, n); bend = .55 * t ** 1.5
        d = np.c_[np.sin(splay) * np.ones(n), -np.sin(bend + .10), -np.cos(bend)]
        pts = [V(x, .002, start + .006)]
        for i in range(n - 1): pts.append(pts[-1] + d[i] * length / (n - 1))
        return np.array(pts)
    R = reach if pose == 'grip' else reach * .80
    c = V(0, -.033, -.027) if pose == 'grip' else V(0, -.025, -.030)
    a = np.linspace(.50, .50 + min(3.75, length * (1.05 if pose == 'grip' else 1.12) / R), n)
    return np.c_[x * (1 - .10 * np.linspace(0, 1, n)), c[1] + R * np.cos(a), c[2] - R * np.sin(a)]
def thumb(pose, w):
    pts = {'open': [(-.80, -.008, .020), (-1.22, -.012, -.006), (-1.42, -.012, -.030), (-1.47, -.014, -.046)],
           'fist': [(-.80, -.010, .018), (-1.18, -.022, -.012), (-1.02, -.036, -.040), (-.62, -.043, -.062)],
           'grip': [(-.80, -.010, .018), (-1.20, -.024, -.010), (-1.12, -.044, -.034), (-.76, -.060, -.052)]}[pose]
    return np.array([(x * w, y, z) for x, y, z in pts])

KINDS = {
  # count, spacing, finger radius (root, tip), finger length, palm radii, blend, arc radius, thumb radius
  'paw':     dict(n=3, gap=.0285, r=(.0172, .0158), len=.062, palm=(.0500, .0290, .0500), k=.0085, R=.0370, th=(.0175, .0155), wrist=.0360),
  'nub':     dict(n=3, gap=.0260, r=(.0180, .0140), len=.044, palm=(.0480, .0300, .0480), k=.026, R=.0350, th=(.0160, .0130), wrist=.0370),
  'glove':   dict(n=4, gap=.0212, r=(.0122, .0102), len=.074, palm=(.0430, .0230, .0460), k=.0065, R=.0335, th=(.0145, .0120), wrist=.0310),
  'slim':    dict(n=4, gap=.0182, r=(.0096, .0070), len=.076, palm=(.0360, .0185, .0440), k=.0070, R=.0305, th=(.0120, .0082), wrist=.0235),
  'wing':    dict(n=4, gap=.0235, r=(.0190, .0085), len=.082, palm=(.0480, .0230, .0500), k=.0040, R=.0350, th=(.0150, .0090), wrist=.0350),
  'flipper': dict(n=4, gap=.0215, r=(.0180, .0110), len=.070, palm=(.0480, .0220, .0520), k=.0300, R=.0350, th=(.0150, .0110), wrist=.0350),
}
SIZE = [.93, 1.05, 1., .82]

def bones(kind, pose):
    s = KINDS[kind]; out = []
    for i in range(s['n']):
        u = i - (s['n'] - 1) / 2; x = u * s['gap']; long = s['len'] * (SIZE[i] if s['n'] == 4 else [.96, 1.04, .92][i])
        out.append(finger(x, pose, s['R'], long, u * (.13 if kind in ('wing',) else .10), -s['palm'][2] + .003 + .003 * abs(u - .1)))
    return out, thumb(pose, s['palm'][0])

def chain(p, pts, r, k=.002):
    d = None; n = len(pts) - 1
    for i in range(n):
        a, b = r[0] + (r[1] - r[0]) * i / n, r[0] + (r[1] - r[0]) * (i + 1) / n
        e = rod(p, pts[i], pts[i + 1], a, b); d = e if d is None else np.minimum(d, e)
    return d

def hand(kind, pose):
    s = KINDS[kind]; f, t = bones(kind, pose); pr = V(*s['palm'])
    def sdf(p):
        d = ball(p, V(0, -.004, -.002), pr)
        d = smin(d, ball(p, V(-pr[0] * .42, -.016, .014), V(.026, .020, .032) * (pr[0] / .045)), .014)   # heel of the thumb
        d = smin(d, rod(p, V(0, -.004, .012), V(0, -.004, .040), s['wrist'] * .96, s['wrist'] * .97), .018)
        fingers = None
        for i, path in enumerate(f):
            e = chain(p, path, s['r'])
            e = smin(e, ball(p, path[0] + V(0, .002, .003), np.full(3, s['r'][0] * 1.10)), .004)              # knuckle
            fingers = e if fingers is None else smin(fingers, e, max(.0015, s['k'] * .32) if kind != 'flipper' else .022)
        d = smin(d, fingers, s['k'])
        return smin(d, chain(p, t, s['th']), s['k'] * .9)
    return sdf

def surface(sdf, faces, lo=(-.100, -.085, -.135), hi=(.075, .045, .085), ao=None):
    ax = [np.arange(a, b, STEP) for a, b in zip(lo, hi)]; g = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
    d = sdf(g); v, f, _, _ = marching_cubes(d, 0, spacing=(STEP,) * 3); v += V(*lo); f = f[:, ::-1]
    if len(f) > faces: v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), 1 - faces / len(f))
    v = np.asarray(v, float); e = .0006
    n = np.stack([sdf(v + V(*(e * np.eye(3)[i]))) - sdf(v - V(*(e * np.eye(3)[i]))) for i in range(3)], -1)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    if np.sum(np.einsum('ij,ij->i', np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), n[f[:, 0]])) < 0: f = f[:, ::-1]
    occ = 0; src = ao or sdf
    for h, w in ((.004, .9), (.009, .8), (.018, .55)): occ = occ + w * np.clip((h - src(v + n * h)) / h, 0, 1)
    shade = np.clip(1 - .56 * occ, .22, 1)
    return v, n, np.c_[v[:, 0] / .12 + .5, (v[:, 2] + .13) / .22], shade, np.asarray(f)

# ---- parts laid over a hand ----
def armour(kind, pose):
    base = hand(kind, pose); f, _ = bones(kind, pose)
    def sdf(p):
        shell = base(p) - .0042
        back = np.maximum.reduce([np.abs(p[..., 0]) - .033, .004 - p[..., 1], np.abs(p[..., 2] - .010) - .030])
        d = np.maximum(shell, back)
        for path in f:
            for a, b in ((0, 2), (3, 5)):
                m = (path[a] + path[b]) / 2; along = path[b] - path[a]; L = np.linalg.norm(along); along = along / L
                up = np.cross(along, V(1, 0, 0)); up = up / np.linalg.norm(up); up = up if up @ (m - V(0, -.03, -.025)) > 0 else -up
                q = p - m; plate = np.maximum.reduce([np.abs(q @ along) - L * .52, .003 - q @ up, np.abs(q[..., 0]) - .0098])
                d = np.minimum(d, np.maximum(chain(p, path, KINDS[kind]['r']) - .0034, plate))
        return d - .0006
    return sdf, base
def tips(kind, pose, what):
    f, t = bones(kind, pose); s = KINDS[kind]; ends = [(q[-1], q[-1] - q[-2], s['r'][1]) for q in [*f, t]]
    def sdf(p):
        d = None
        for c, along, r in ends:
            along = along / np.linalg.norm(along); up = np.cross(along, V(1, 0, 0)); up /= np.linalg.norm(up)
            if (up[1] < 0 and pose == 'open') or (pose != 'open' and up @ (c - V(0, -.03, -.027)) < 0): up = -up
            if what == 'claw':
                a = c + along * r * .55 + up * r * .35; e = np.minimum(rod(p, a, a + along * .012 - up * .001, .0068, .0042), rod(p, a + along * .012 - up * .001, a + along * .023 - up * .006, .0042, .0008))
            else: e = np.maximum(ball(p, c + along * r * .15 + up * r * .62, V(.0056, .0034, .0074) * (r / .0072)), -np.inf)
            d = e if d is None else np.minimum(d, e)
        return d
    return sdf
def talons(p):   # blades standing on the knuckles
    d = None
    for x in (-.026, 0, .026):
        a = V(x, .014, -.030); m = V(x * 1.05, .020, -.062); b = V(x * 1.10, .008, -.092)
        e = np.minimum(rod(p, a, m, .0075, .0055), rod(p, m, b, .0055, .0008)); d = e if d is None else np.minimum(d, e)
    return d

# ---- forearms and sleeves, as shaped tubes ----
def lathe(profile, mod=None, seg=40, flat=.92, sub=3, shade=None):
    pr = np.array(profile, float); t = np.arange(len(pr)); T = np.linspace(0, len(pr) - 1, (len(pr) - 1) * sub + 1)
    def cr(col):                                                   # smooth curve through the profile
        q = np.r_[2 * col[0] - col[1], col, 2 * col[-1] - col[-2]]; i = np.minimum(T.astype(int), len(pr) - 2); u = T - i
        a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
        return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)
    z, r = cr(pr[:, 0]), np.maximum(cr(pr[:, 1]), 0); ph = np.linspace(0, 2 * np.pi, seg + 1) - np.pi / 2
    Z, P = np.meshgrid(z, ph, indexing='ij'); R = np.repeat(r[:, None], seg + 1, 1); dark = np.ones_like(R)
    if mod: dr, dark = mod(Z, P, R, np.repeat(T[:, None], seg + 1, 1)); R = np.maximum(R + dr, 0)
    v = np.stack([np.cos(P) * R, np.sin(P) * R * flat - .004, Z], -1)
    dz = np.gradient(v, axis=0); dp = np.gradient(v, axis=1); dp[:, 0] = dp[:, -1] = (v[:, 1] - v[:, -2])
    n = np.cross(dp, dz); L = np.linalg.norm(n, axis=-1, keepdims=True); n = np.where(L > 1e-12, n / np.maximum(L, 1e-12), V(0, 0, -1))
    if np.mean(n[..., 0] * np.cos(P) + n[..., 1] * np.sin(P)) < 0: n = -n; flip = True
    else: flip = False
    m, k = len(z), seg + 1; i, j = np.meshgrid(np.arange(m - 1), np.arange(seg), indexing='ij'); a = (i * k + j).ravel()
    f = np.r_[np.c_[a, a + 1, a + k], np.c_[a + 1, a + k + 1, a + k]]
    if flip: f = f[:, ::-1]
    v, n = v.reshape(-1, 3), n.reshape(-1, 3)
    if np.sum(np.einsum('ij,ij->i', np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), n[f[:, 0]])) < 0: f = f[:, ::-1]
    return v, n, np.c_[(P.ravel() + np.pi / 2) / (2 * np.pi), Z.ravel() / .72], np.clip(dark.ravel(), .3, 1), f

ripple = lambda amp, folds: lambda Z, P, R, T: (lambda w: (amp * w, 1 + .16 * np.minimum(w, 0)))(
    (np.sin(Z * 62 + 1.7 * np.sin(P * 2 + Z * 9)) * .6 + np.sin(Z * 31 - P * 2) * .5) * np.clip((Z - .10) * 14, 0, 1) * (1 + folds * 0))
def bell(Z, P, R, T):
    open_ = np.clip((.30 - Z) / .20, 0, 1); w = np.sin(P * 7 + 9 * Z); inside = T < 2
    return .0055 * open_ * w, np.where(inside, .42, 1 - .17 * open_ * np.clip(-w, 0, 1))
def puff(Z, P, R, T):
    w = np.sin(P * 9); return .004 * w * np.clip((R - .045) / .03, 0, 1), 1 - .16 * np.clip(-w, 0, 1)
def lumps(Z, P, R, T):
    w = np.sin(P * 8 + 3 * np.sin(Z * 80)) * np.cos(Z * 95 + P); return .006 * w, 1 + .20 * np.minimum(w, 0)
END = [(.50, .064), (.70, .068)]
ring = lambda z, r, w: [(z - w, r - w), (z - w * .7, r + w * .4), (z, r + w), (z + w * .7, r + w * .4), (z + w, r - w)]
def merge(parts):
    out = [[], [], [], [], []]; o = 0
    for v, n, u, s, f in parts: out[0].append(v); out[1].append(n); out[2].append(u); out[3].append(s); out[4].append(np.asarray(f) + o); o += len(v)
    return [np.concatenate(a) for a in out]
def scatter(n, make): return merge([make(2 * np.pi * i / n) for i in range(n)])
def blob(c, r, rot=np.eye(3), nu=10, nv=7, point=0, shade=1.):
    th = np.linspace(0, np.pi, nv); ph = np.linspace(0, 2 * np.pi, nu + 1); A, B = np.meshgrid(th, ph, indexing='ij'); r = V(*r)
    s = np.stack([np.sin(A) * np.cos(B), np.sin(A) * np.sin(B), np.cos(A)], -1)
    taper = 1 - point * np.clip(-s[..., 2:], 0, 1) ** 1.5                                    # narrows toward -Z
    v = s * r * np.concatenate([taper, taper, np.ones_like(taper)], -1); n = s / r; n /= np.linalg.norm(n, axis=-1, keepdims=True)
    k = nu + 1; i, j = np.meshgrid(np.arange(nv - 1), np.arange(nu), indexing='ij'); a = (i * k + j).ravel(); f = np.r_[np.c_[a, a + k, a + 1], np.c_[a + 1, a + k, a + k + 1]]
    v, n = v.reshape(-1, 3) @ rot.T, n.reshape(-1, 3) @ rot.T
    if np.sum(np.einsum('ij,ij->i', np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), n[f[:, 0]])) < 0: f = f[:, ::-1]
    return v + V(*c), n, np.c_[B.ravel() / 6.2832, A.ravel() / np.pi], (shade * (.80 + .20 * np.cos(A * .5))).ravel(), f
def turn(ax, a):
    c, s = np.cos(a), np.sin(a); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])
def leaf(a, z, r, size, lean, point=.85):
    m = turn('z', a) @ turn('y', lean); c = turn('z', a) @ V(r, 0, 0); return blob((c[0], c[1] * .92 - .004, z), size, m, 9, 9, point)
def solid(outline, depth, c, tilt=0.):     # flat badge with a bevel, lying on the back of the arm
    o = np.array(outline, float); n = len(o); m = o.mean(0); inn = m + (o - m) * .72; top = c[1] + depth
    q = [np.r_[(m[0], top, m[1])]]; tri = []
    for i in range(n):
        j = (i + 1) % n; A, B = (o[i][0], c[1], o[i][1]), (o[j][0], c[1], o[j][1]); a, b = (inn[i][0], top, inn[i][1]), (inn[j][0], top, inn[j][1]); tri += [(A, B, b), (A, b, a), (a, b, (m[0], top + depth * .25, m[1]))]
    t = np.array(tri, float); t[..., 0] += c[0]; t[..., 2] += c[2]; nr = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); fl = nr[:, 1] < 0; t[fl] = t[fl][:, ::-1]; nr[fl] *= -1
    nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-12; v = t.reshape(-1, 3)
    return v, np.repeat(nr, 3, 0), np.zeros((len(v), 2)), np.ones(len(v)), np.arange(len(v)).reshape(-1, 3)
star4 = [(np.sin(a) * r, -np.cos(a) * r) for i in range(8) for a, r in [(i * np.pi / 4, .021 if i % 2 == 0 else .0065)]]
gem6 = [(np.sin(a) * .010, -np.cos(a) * .017) for a in np.arange(6) * np.pi / 3]
spade = [(0, -.022), (.006, -.012), (.015, -.002), (.0165, .005), (.012, .010), (.005, .008), (.004, .011), (.008, .019), (-.008, .019), (-.004, .011), (-.005, .008), (-.012, .010), (-.0165, .005), (-.015, -.002), (-.006, -.012)]

POSES = ('fist', 'grip', 'open')
def sculpt(kind, pose):
    name = f'{kind}-{pose}' if pose else kind
    if kind == 'talons': return name, surface(talons, 500)
    if kind == 'plates': return name, surface(armour('glove', pose)[0], 1700)
    if kind == 'claws': return name, surface(tips('paw', pose, 'claw'), 620)
    if kind == 'nails': return name, surface(tips('slim', pose, 'nail'), 420)
    return name, surface(hand(kind, pose), 1500 if kind == 'nub' else 2300)
def build():
    jobs = [(kind, pose) for pose in POSES for kind in [*KINDS, 'plates', 'claws', 'nails']] + [('talons', '')]
    with Pool(3) as pool: M = dict(pool.starmap(sculpt, jobs, chunksize=1))
    M['arm-fur'] = lathe([(.030, 0), (.036, .026), (.060, .0362), (.10, .0385), (.18, .046), (.30, .055), (.42, .061), *END], seg=36)
    M['arm-slim'] = lathe([(.030, 0), (.036, .017), (.056, .0236), (.09, .0245), (.18, .031), (.30, .038), (.44, .043), (.70, .048)], seg=30)
    M['arm-hand'] = lathe([(.030, 0), (.036, .022), (.060, .0312), (.09, .0325), (.18, .040), (.30, .048), (.44, .054), (.70, .058)], seg=30)
    M['sleeve-cloth'] = lathe([(.112, .034), (.094, .042), (.090, .050), (.100, .0545), (.14, .0530), (.22, .0575), (.34, .064), (.70, .074)], ripple(.0030, 0), 44, sub=5)
    M['sleeve-bell'] = lathe([(.20, .040), (.110, .068), (.092, .080), (.098, .084), (.14, .076), (.21, .066), (.32, .064), (.70, .075)], bell, 70, sub=5)
    M['sleeve-puff'] = lathe([(.215, .030), (.205, .038), (.215, .046), (.25, .066), (.31, .078), (.40, .080), (.70, .080)], puff, 60, sub=5)
    M['guard'] = merge([lathe([(a + .010, .036), (a, r - .002), (a + .002, r + .003), (a + .03, r - .001), (b, r2)], seg=40, sub=3) for a, b, r, r2 in ((.082, .160, .0500, .0475), (.150, .235, .0565, .0530), (.225, .320, .0625, .0590))])
    M['guard-trim'] = merge([lathe(ring(z, r, .0036), seg=40, sub=2) for z, r in ((.084, .0505), (.152, .0570), (.227, .0630), (.318, .0605))])
    for name, z, r, w in (('ring', .098, .0525, .0062), ('ring-back', .205, .0590, .0052), ('ring-slim', .086, .0275, .0036), ('ring-bell', .0945, .0825, .0040), ('ring-hand', .080, .0355, .0050)): M[name] = lathe(ring(z, r, w), seg=44, sub=3)
    M['band'] = lathe([(.110, .049), (.112, .0565), (.122, .0580), (.158, .0585), (.168, .0575), (.170, .050)], seg=44, sub=3)
    M['band-slim'] = lathe([(.074, .022), (.075, .0278), (.082, .0290), (.098, .0292), (.106, .0286), (.107, .023)], seg=36, sub=3)
    M['ruff'] = lathe([(.112, .034), (.084, .044), (.080, .056), (.094, .066), (.116, .065), (.130, .054), (.134, .040)], lumps, 56, sub=5)
    M['pearls'] = scatter(15, lambda a: blob((np.cos(a) * .0295, np.sin(a) * .0270 - .004, .088), (.0064,) * 3))
    M['lace'] = scatter(14, lambda a: leaf(a, .152, .0345, (.0024, .0100, .0190), -.42, .0))
    M['leaves'] = scatter(9, lambda a: leaf(a + .2, .072, .0350, (.0035, .0115, .0290), -.36))
    M['petals'] = merge([scatter(9, lambda a: leaf(a, .080, .073, (.0060, .0235, .0420), -.42)), scatter(9, lambda a: leaf(a + .35, .100, .076, (.0060, .0225, .0400), -.62))])
    M['flowers'] = merge([scatter(5, lambda b, a=a: blob((np.cos(a) * .036 - np.sin(a) * np.cos(b) * .0072, (np.sin(a) * .036 + np.cos(a) * np.cos(b) * .0072) * .95 - .004, .092 + np.sin(b) * .0072), (.0052, .0052, .0052), np.eye(3), 8, 6)) for a in (.35, 1.05, 1.75, 2.45)])
    M['flower-hearts'] = merge([blob((np.cos(a) * .0395, np.sin(a) * .0375 - .004, .092), (.0045,) * 3, np.eye(3), 8, 6) for a in (.35, 1.05, 1.75, 2.45)])
    # Overlapping quills fan back from the outer edge of the forearm.
    M['quills'] = merge([blob((.040 + .012 * k + .010 * np.sin(i), .004 - .013 * k, .120 + .052 * i), (.0065, .0150, .052 - .004 * k), turn('y', -.40 - .16 * k) @ turn('z', .5), 9, 9, 0, .84 + .16 * (k == 0)) for k in range(3) for i in range(6)])
    M['ridge'] = merge([blob((0, .036 + .0045 * i, .115 + .058 * i), (.0060, .0200, .0190), turn('x', .55), 8, 9, .0) for i in range(6)])
    M['fin'] = merge([blob((.046 + .004 * i, .010, .13 + .045 * i), (.0160 + .003 * i, .0040, .0260), turn('y', -.55), 9, 8) for i in range(5)])
    M['tube'] = merge([lathe([(.070, .020), (.072, .034), (.080, .0365), (.100, .0365), (.106, .034), (.108, .022)], seg=36, sub=3), lathe([(.128, .022), (.130, .043), (.140, .0465), (.230, .0505), (.300, .0535), (.312, .050), (.314, .030)], seg=40, sub=3)])
    M['joint'] = merge([lathe([(.30, .030), (.31, .046), (.34, .058), (.38, .062), (.42, .058), (.70, .058)], seg=40, sub=3), lathe([(.100, .027), (.114, .030), (.130, .027)], seg=30, sub=3)])
    M['star'] = solid(star4, .0055, (0, .0415, .155)); M['gem'] = solid(gem6, .0075, (0, .0480, .140)); M['spade'] = solid(spade, .0050, (0, .0182, .010)); M['star-hand'] = solid([(x * .8, y * .8) for x, y in star4], .0045, (0, .0205, .008))
    M['studs'] = merge([blob((x, .0205 - .0012 * abs(i - 1.5), -.030), (.0052, .0052, .0052), np.eye(3), 8, 6) for i, x in enumerate((-.0318, -.0106, .0106, .0318))])
    return M

def save(M, path):
    out = bytearray(); views = []; accs = []; meshes = []; nodes = []
    def put(a, meta, stride=None, target=34962):
        while len(out) % 4: out.append(0)
        views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': a.nbytes, 'target': target, **({'byteStride': stride} if stride else {})}); out.extend(a.tobytes()); accs.append({**meta, 'bufferView': len(views) - 1, 'count': len(a)}); return len(accs) - 1
    for name, (v, n, u, s, f) in M.items():
        q = np.zeros((len(v), 4), np.int16); q[:, :3] = np.round(v * 32767); u = np.clip(u, 0, 1); b = np.zeros((len(v), 4), np.int8); b[:, :3] = np.round(n * 127); c = np.zeros((len(v), 4), np.uint8); c[:, :3] = np.round(s * 255)[:, None]; c[:, 3] = 255
        a = {'POSITION': put(q, {'componentType': 5122, 'type': 'VEC3', 'normalized': True, 'min': q[:, :3].min(0).tolist(), 'max': q[:, :3].max(0).tolist()}, 8), 'NORMAL': put(b, {'componentType': 5120, 'type': 'VEC3', 'normalized': True}, 4),
             'TEXCOORD_0': put(np.round(u * 65535).astype(np.uint16), {'componentType': 5123, 'type': 'VEC2', 'normalized': True}), 'COLOR_0': put(c, {'componentType': 5121, 'type': 'VEC4', 'normalized': True})}
        i = put(np.ascontiguousarray(f, dtype=np.uint16).ravel(), {'componentType': 5123, 'type': 'SCALAR'}, None, 34963)
        meshes.append({'name': name, 'primitives': [{'attributes': a, 'indices': i, 'material': 0}]}); nodes.append({'name': name, 'mesh': len(meshes) - 1})
    while len(out) % 4: out.append(0)
    g = {'asset': {'version': '2.0', 'generator': 'tools/vault/hands.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}],
         'nodes': nodes, 'meshes': meshes, 'materials': [{'name': 'hand', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .7}}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(out)}]}
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(out)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(out), b'BIN\0') + out)
    print(len(meshes), 'parts', sum(len(m[4]) for m in M.values()), 'triangles', (len(out) + len(j)) // 1024, 'KB')
if __name__ == '__main__': save(build(), sys.argv[1])
