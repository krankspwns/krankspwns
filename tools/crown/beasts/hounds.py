"""Moonfang wolf and Foxfire kitsune."""
from clay import *
def hound(fox):
    H = V(76, 34, 0) if fox else V(74, 30, 0)          # head joint
    lean = .82 if fox else 1.0
    m = Model('kitsune' if fox else 'wolf')
    m.joint('root', None, (0, 0, 0)); m.joint('hips', 'root', (-38, 6, 0)); m.joint('chest', 'root', (22, 4, 0)); m.joint('neck', 'chest', (46, 16, 0))
    m.joint('head', 'neck', H); m.joint('jaw', 'head', H + V(4, -9, 0))
    m.seg('hips', (-58, 5, 0), (-34, 5, 0), 26); m.seg('root', (-26, 5, 0), (-2, 5, 0), 26); m.seg('chest', (10, 2, 0), (42, 2, 0), 28); m.seg('neck', (50, 16, 0), (62, 25, 0), 20); m.seg('head', H, H + V(24, 0, 0), 22)
    for s, k in ((1, 'l'), (-1, 'r')):
        z = 15 * lean * s
        for leg, q in (('fore' + k, [(34, -2, z), (27, -30, z), (34, -58, z * .95), (41, -75, z * .95)]), ('hind' + k, [(-46, 2, z), (-33, -27, z * 1.05), (-58, -51, z), (-50, -75, z)])):
            up = 'chest' if leg[0] == 'f' else 'hips'
            m.joint(leg, up, q[0]); m.joint(leg + '2', leg, q[1]); m.joint(leg + '3', leg + '2', q[2])
            m.seg(leg, q[0], q[1], 11); m.seg(leg + '2', q[1], q[2], 8); m.seg(leg + '3', q[2], q[3], 9)
        m.joint('ear' + k, 'head', H + V(-8, 17, s * 11))
    R = lean
    def torso(P):
        S = sym(P)
        d = many(16, ell(P, (24, 1, 0), (36, 31 * R, 25 * R), .12), ell(P, (-14, 5, 0), (40, 23 * R, 19 * R)), ell(P, (-46, 5, 0), (27, 24 * R, 21 * R), -.12))
        d = smin(d, cone(P, (40, 12, 0), (68, 27, 0), 22 * R, 16 * R), 14)
        d = many(9, d, ell(S, (30, -6, 17 * R), (17, 26, 11 * R)), ell(S, (-44, -6, 16 * R), (20, 26, 11 * R), .35))
        return d
    def legs(P):
        S = sym(P); z = 15 * R
        f = chain(S, [(32, -14, z), (27, -32, z), (33, -57, z * .95), (38, -70, z * .95)], [11 * R, 7.6 * R, 5.4 * R, 6 * R], 5)
        h = chain(S, [(-42, -8, z), (-34, -29, z * 1.05), (-57, -51, z), (-51, -70, z)], [14 * R, 9 * R, 5 * R, 5.6 * R], 5)
        for x in (41, -47):
            t = many(3, ell(S, (x, -74, z * .95), (10, 6.5, 8.5)), *[cone(S, (x + 4, -73, z * .95 + o), (x + 12, -76, z * .95 + o * 1.25), 4, 3.6) for o in (-5.2, 0, 5.2)])
            if x > 0: f = smin(f, t, 4)
            else: h = smin(h, t, 4)
        return np.minimum(f, h)
    # Head, in joint space
    L = .94 if fox else .84; W = .84 if fox else 1.08
    def skull(P):
        Q = P - H; S = sym(Q)
        d = many(9, ell(Q, (-2, 5, 0), (22, 18.5, 19 * W)), ell(S, (-1, -5, 11 * W), (15, 12, 9)), cone(Q, (12, 2, 0), (47 * L, -3, 0), 13 * W, 6.6 * W, (1, 1, 1.05)))
        d = smin(d, cone(S, (6, 13, 9 * W), (23, 8, 7.5 * W), 5, 3.6), 5)                 # brow
        d = smin(d, ell(S, (40 * L, -6, 4.5 * W), (10, 6, 5 * W)), 4)                      # whisker pads
        d = smax(d, -ell(S, (17, 5.5, 15.5 * W), (8.5, 4.6, 6)), 3)                        # sockets
        d = smax(d, -cone(S, (30, 1.5, 9.5 * W), (44, -.5, 7 * W), 1.5, 1), 3)
        return smax(d, -(Q[..., 1] + 9.5 + .055 * np.clip(Q[..., 0] - 20, -20, 40)), 2.5)  # flat palate
    def jawf(P):
        Q = P - H
        d = smin(cone(Q, (0, -13, 0), (40 * L, -14.5, 0), 9.5 * W, 5 * W, (1, .8, 1)), ell(sym(Q), (0, -11, 9 * W), (11, 7, 5)), 6)
        return smax(d, Q[..., 1] + 10.8 - .02 * Q[..., 0], 2)
    m.field = lambda P: np.minimum(np.minimum(torso(P), legs(P)), skull(P))
    def coat(P, N):   # main, pale, accent, dark
        x, y, z = P.T; q = P - H; w = np.zeros((len(P), 4)); az = np.abs(z)
        pale = 1 / (1 + np.exp((y + 13 + np.where(x > 40, -9, 0) + 2.5 * np.sin(x * .3)) / 2.6)) * np.clip((y + 52) / 14, 0, 1)
        head = x > 60; muz = np.clip((q[:, 0] - 14) / 12, 0, 1) * np.clip((3 - q[:, 1]) / 5, 0, 1); cheek = np.clip(1 - ((q[:, 0] + 2) ** 2 / 220 + (q[:, 1] + 8) ** 2 / 90), 0, 1)
        pale = np.where(head, np.maximum(muz, cheek * 1.4), pale); pale = np.clip(pale, 0, 1)
        dark = np.clip((y - 17) / 12, 0, 1) * (x < 46); sock = np.clip((-46 - y) / 10, 0, 1); dark = np.maximum(dark * (.35 if fox else .75), sock * (1 if fox else 0))
        if not fox: pale = np.maximum(pale, sock * .45)
        acc = np.zeros(len(P))
        if fox:
            acc = np.maximum(np.exp(-((az - 9 - .30 * (q[:, 0] - 6)) / 2.2) ** 2) * (np.abs(q[:, 0] - 13) < 13) * (q[:, 1] > 7), np.exp(-((q[:, 1] + 4 + .25 * (q[:, 0] - 4)) / 1.8) ** 2) * (np.abs(q[:, 0] + 1) < 11) * (az > 11)) * head
            acc = np.maximum(acc, np.exp(-(z / 2.6) ** 2) * head * (q[:, 1] > 12) * (np.abs(q[:, 0] - 4) < 13))
        w[:, 2] = acc; w[:, 3] = dark * (1 - acc); w[:, 1] = pale * (1 - acc) * (1 - w[:, 3]); w[:, 0] = np.clip(1 - w.sum(1), 0, 1); return w
    def limb(P, N):
        w = coat(P, N); k = np.clip((P[:, 1] + 46) / 14, 0, 1) * np.clip((np.abs(P[:, 2]) - 9 * R) / 5, 0, 1); k = k[:, None]; return w * (1 - k) + np.array(slot(1, 0, 0, .1)) * k
    def mouth(P, N):
        w = coat(P, N); q = P - H; inside = (N[:, 1] < -.6) & (q[:, 1] < -6) & (np.abs(q[:, 2]) < (10 - .1 * q[:, 0]) * W); w[inside] = (0, 0, .35, .65) if not fox else (0, 0, .5, .5); return w
    def lower(P, N):
        w = np.tile(slot(.12, .88), (len(P), 1)); w[(N[:, 1] > .5)] = (0, 0, .75, .25); return w
    st = 2.7
    Pb, Nb = m.solid(torso, (-86, -40, -40), (88, 52, 40), st, FUR, coat, only={'hips', 'root', 'chest', 'neck', 'head', 'forel', 'forer', 'hindl', 'hindr'})
    legb = {a + b + c for a in ('fore', 'hind') for b in 'lr' for c in ('', '2', '3')}
    for s, k in ((1, 'l'), (-1, 'r')):
        side = lambda P, s=s: smax(legs(P), 2 - s * P[..., 2], 1)
        for a, x0, x1 in (('fore', 8, 62), ('hind', -80, -14)): m.solid(lambda P: side(P), (x0, -84, min(0, s * 32)), (x1, 2, max(0, s * 32)), 2.1, FUR, limb, only={a + k, a + k + '2', a + k + '3'})
    Ph, Nh = m.solid(skull, H + V(-28, -26, -24), H + V(62, 28, 24), 1.45, FUR, mouth, bone='head')
    m.solid(jawf, H + V(-14, -26, -16), H + V(50, -6, 16), 1.6, FUR, lower, bone='jaw')
    m.tube([(*(H + V(8, -10.5, 0)), 5, 2), (*(H + V(24, -9.8, 0)), 5, 2.2), (*(H + V(39 * L, -9, 0)), 3.4, 1.4), (*(H + V(43 * L, -9.6, 0)), 0, 0)], WET, slot(0, 0, 1), ring=8, bone='jaw')
    m.solid(lambda P: smax(many(3, ell(P, H + V(50 * L, 1, 0), (6, 4.6, 6 * W)), ell(P, H + V(51 * L, -3, 0), (4, 4, 3))), -ell(sym(P), H * V(1, 1, 0) + V(55 * L, .5, 3.4), (2.6, 1.8, 1.7)), .8), H + V(40, -10, -9), H + V(66, 9, 9), .9, WET, slot(0, 0, 0, 1), bone='head')
    for s, k in ((1, 'l'), (-1, 'r')):
        m.ball(H + V(16.5, 5.6, s * 10.6 * W), 6.2, EYE, slot(1), look=(.60, .02, s * .80), bone='head')
        m.tube([(*(H + V(9, 7.5, s * 13.6 * W)), .6), (*(H + V(16, 9.6, s * 15.2 * W)), 1.8), (*(H + V(24, 5.2, s * 12.4 * W)), 1.2), (*(H + V(28, 2, s * 10 * W)), 0)], SKIN, slot(0, 0, 0, 1), ring=6, bone='head')
        for x, l, r in ((44, 10, 2.5), (36, 4, 1.7), (31, 4.5, 1.8), (25, 4.5, 2)): m.claw(H + V(x * L, -7.5, s * (6.6 - .02 * x) * W), H + V(x * L + .5, -8 - l * .5, s * 6.8 * W), H + V(x * L - 1.5, -8 - l, s * 6.2 * W), r, bone='head')
        for x, l, r in ((39, 8, 2.1), (32, 3.6, 1.5), (26, 4, 1.6)): m.claw(H + V(x * L, -12, s * 5 * W), H + V(x * L + .5, -11 + l * .5, s * 5.4 * W), H + V(x * L - 1, -11 + l, s * 5.2 * W), r, bone='jaw')
        # ears: a cupped shell with an inner lining
        e = 34 if fox else 25; b = H + V(-8, 13, s * 11 * W); out = V(-.30, 1, s * (.30 if fox else .22))
        m.tube([(*b, 11, 6), (*(b + out * e * .35), 10.5, 4.6), (*(b + out * e * .75 + V(1, 0, 0)), 5.2, 2.2), (*(b + out * e + V(1, 0, 0)), 0, 0)], FUR, slot(1, 0, 0, .2), wtip=slot(0, 0, 0, 1), ring=10, up=(.72, .1, -s * .55), bone='ear' + k)
        m.tube([(*(b + V(2.4, 2, s * 2.6)), 7.6, 1.6), (*(b + out * e * .4 + V(2.6, 0, s * 2.4)), 6.8, 1.6), (*(b + out * e * .85 + V(2, 0, s * 1)), 0, 0)], FUR, slot(0, .55, .45), ring=8, up=(.72, .1, -s * .55), bone='ear' + k)
        for a, x in (('fore', 41), ('hind', -47)):
            for o in (-6, 0, 6): z = s * (15 * R * .95 + o); m.claw((x + 14, -75, z), (x + 18, -76, z), (x + 20, -80, z), 1.7, w=(0, 0, 0, 1), bone=a + k + '3')
    tips = lambda p, n: (coat(p[None], n[None])[0], None)
    def hair(p, n):
        c = coat(p[None], n[None])[0]; t = c * .7 + slot(0, 1) * .3 if rng.random() < .35 else c; c = c * .8 + slot(0, 0, 0, 1) * .2 if rng.random() < .4 else c; return c, t
    back = lambda p: V(-1, -.18 if p[1] > 0 else -.55, 0)
    m.plant(Pb, Nb, 640, 5.2, lambda P: P[:, 1] > -30, back, 19 if not fox else 13, 2.9 if not fox else 2.4, hair, lift=.30, curl=.14, n=4, ring=5, only={'hips', 'root', 'chest', 'neck'})
    # a heavy ruff for the wolf, a neat bib for the fox
    ruff = lambda P: (P[:, 0] > 34) & (P[:, 0] < 72)
    m.plant(Pb, Nb, 260 if not fox else 130, 4.6, ruff, lambda p: V(-.8, -.35 if p[1] > 14 else -1, 0), 30 if not fox else 21, 3.5 if not fox else 2.9, hair, lift=.42, curl=.2, n=5, ring=5, only={'chest', 'neck'})
    m.plant(Ph, Nh, 120 if not fox else 80, 3.6, lambda P: (P[:, 0] < H[0] + 4) & (np.abs(P[:, 2]) > 8 * W), lambda p: V(-1, -.25, 0), 17 if not fox else 13, 2.6, hair, lift=.42, curl=.16, n=4, ring=5, only={'head'})
    # tails
    tails = 9 if fox else 1
    for i in range(tails):
        a = 0 if tails == 1 else (i - 4) / 4; base = V(-62, 12, a * 6); order = i if fox else 0; par = 'hips'
        n = 5; step = 23 if fox else 21; rest = [base + V(-step * j, 0, 0) for j in range(n + 1)]
        names = [f'tail{i}_{j}' for j in range(n)]
        for j in range(n): m.joint(names[j], par, rest[j]); par = names[j]; m.seg(names[j], rest[j], rest[j + 1], 9)
        prof = [5, 8, 12, 14.5, 13.5, 9, 0] if fox else [7, 10, 14, 15, 13, 8, 0]
        q = [(*(base + V(-step * n * k / 6 * 1.08, 0, 0)), r * .9) for k, r in enumerate(prof)]
        P, _ = m.tube(q, FUR, slot(1), wtip=slot(0, 1) if fox else slot(0, 0, 0, 1), ring=10, n=14, only=set(names))
        Q = P; N = unit(Q * V(0, 1, 1) - base * V(0, 1, 1)); tint = lambda p, n: (lambda u: (slot(1 - u, u * .9 if fox else 0, 0, 0 if fox else u), slot(1 - u, u + .3)))(float(np.clip((base[0] - p[0] - 55) / 45, 0, 1)))
        m.plant(Q, N, 60 if fox else 150, 5.0, lambda P: P[:, 0] < base[0] - 10, lambda p: V(-1, 0, 0), 19 if fox else 25, 3.1, tint, lift=.34, curl=.16, n=4, ring=5, only=set(names))
    # armour: a moon collar for the wolf, a shrine rope with bells for the fox
    if fox:
        ring = [(47 + 2 * np.sin(a), 13 + 23 * np.cos(a), 21 * np.sin(a), 3.4) for a in np.linspace(0, 2 * np.pi, 17)]
        m.tube(ring, CLOTH, slot(0, 0, 1), ring=8, n=40, only={'chest', 'neck'})
        for s in (-1, 1): m.ball((56, -8, s * 9), 5.4, METAL, slot(1), only={'chest', 'neck'})
    else:
        for i in range(9):
            a = (i - 4) * .36 + np.pi; p = V(50, 13 + 27 * np.cos(a), 25 * np.sin(a)); d = unit(p - V(50, 13, 0)); m.claw(p - d * 3 + V(0, 0, 0), p + d * 4 + V(3, 0, 0), p + d * 11 + V(4, 0, 0), 4.2, mat=METAL, only={'chest', 'neck'})
        m.tube([(50 + 2 * np.sin(a), 13 + 26 * np.cos(a), 24 * np.sin(a), 3.6, 2.2) for a in np.linspace(0, 2 * np.pi, 17)], METAL, slot(.4, .6), ring=8, n=40, only={'chest', 'neck'})
        m.ball((61, -13, 0), (4, 7, 7), GLOW, slot(1), only={'chest', 'neck'})
    return m
