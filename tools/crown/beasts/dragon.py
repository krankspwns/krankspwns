"""Jade Dragon: a long river dragon with antlers, whiskers and a storm mane."""
from clay import *
STEP, N0 = 24, 34
def dragon():
    m = Model('dragon'); bones = 15; H = V(40, 6, 0)
    m.joint('root', None, (0, 0, 0))
    for i in range(bones): m.joint(f's{i}', 'root', (N0 - STEP * i, 0, 0))      # posed freely along a curve
    m.joint('head', 'root', H); m.joint('jaw', 'head', H + V(2, -9, 0)); m.joint('crown', 'head', H + V(0, 20, 0))
    for s, kk in ((1, 'l'), (-1, 'r')): m.joint('brow' + kk, 'head', H + V(13, 23, s * 16))
    def spine(P):
        W = np.zeros((len(P), len(m.joints))); u = np.clip((N0 - P[:, 0]) / STEP, 0, bones - 1.001); i = u.astype(int); f = u - i; a = np.arange(len(P))
        W[a, i + 1] = 1 - f; W[a, i + 2] = f; return W
    k = [0, .08, .2, .4, .6, .78, .92, 1]; r = [15, 18, 23, 23.5, 20, 13.5, 7.5, 3]; L = STEP * (bones - 1)
    m.body = [(N0 - L * a, 0, 0, b, b * 1.06) for a, b in zip(k, r)]
    under = lambda UV: np.sin(UV[:, 1] * 2 * np.pi) < -.52
    def tint(UV, P):
        a = np.sin(UV[:, 1] * 2 * np.pi); w = np.zeros((len(P), 4)); b = under(UV); w[:, 0] = 1; top = np.clip((a - .35) / .5, 0, 1); w[:, 3] = top * .75; w[:, 0] -= w[:, 3]; w[b] = (0, 1, 0, 0); return w
    def uvf(UV): UV = UV.copy(); b = under(UV); UV[b, 1] = .5 / 20; return UV
    m.tube(m.body, SKIN, slot(1), ring=30, n=150, tint=tint, uvf=uvf, wf=spine)
    for i in range(34):      # swept dorsal flames
        x = 20 - i * 10; u = (N0 - x) / L; rad = np.interp(u, k, r); h = 21 * (1 - .55 * u) * (1.15 if i % 2 else .85)
        m.blade((x, rad * .8, 0), (-.72, .70, 0), (0, 0, 1), h, 6.4 * (1 - .4 * u), FUR, slot(0, 0, 1), wtip=slot(0, .5, .5), lift=0, curl=0, thick=.34, n=5, W=spine(np.array([[x, 0, 0]]))[0])
    for i in range(46):      # tail plume
        a = rng.uniform(0, 2 * np.pi); x = N0 - L + rng.uniform(0, 30); d = V(-1, .55 * np.sin(a), .55 * np.cos(a)); m.blade((x, 3 * np.sin(a), 3 * np.cos(a)), d, (0, np.sin(a), np.cos(a)), rng.uniform(24, 46), 3.6, FUR, slot(0, 0, 1), wtip=slot(0, .45, .55), lift=.2, curl=.35, n=6, ring=5, W=spine(np.array([[x, 0, 0]]))[0])
    def mane(n, x0, x1, lo, hi, joint=None):
        for i in range(n):
            x = rng.uniform(x0, x1); a = rng.uniform(-.25, np.pi + .25); rad = np.interp((N0 - x) / L, k, r) * .85 if joint is None else 17
            c = (H if joint else V(0, 0, 0)); p = V(x, c[1] + rad * np.sin(a), rad * np.cos(a)); nn = V(0, np.sin(a), np.cos(a))
            kw = dict(bone=joint) if joint else dict(W=spine(np.array([[x, 0, 0]]))[0])
            m.blade(p, V(-1, .22 * np.sin(a) + .06, .30 * np.cos(a)), nn, rng.uniform(lo, hi), 4.2, FUR, slot(0, 0, 1) if i % 3 else slot(0, .25, .75), wtip=slot(0, .4, .6), lift=.34, curl=.30, n=7, ring=5, droop=.05, **kw)
    mane(70, -44, 26, 26, 44); mane(64, H[0] - 12, H[0] + 2, 28, 52, 'head')
    # legs
    for s, kk in ((1, 'l'), (-1, 'r')):
        for name, b, big in (('arm', 3, 1.), ('leg', 8, 1.08)):
            x = N0 - STEP * b; q = [V(x, -7, s * 17), V(x - 11, -31 * big, s * 27), V(x + 9, -48 * big, s * 29)]
            m.joint(name + kk, f's{b}', q[0]); m.joint(name + kk + '2', name + kk, q[1]); m.joint(name + kk + '3', name + kk + '2', q[2])
            only = {name + kk, name + kk + '2', name + kk + '3'}
            m.seg(name + kk, q[0], q[1], 10); m.seg(name + kk + '2', q[1], q[2], 8); m.seg(name + kk + '3', q[2], q[2] + V(14, -4, 0), 8)
            f = lambda P, q=q: many(5, chain(P, [q[0] + V(0, 5, -s * 5), q[1], q[2]], [15, 9, 6.4], 6), ell(P, q[2] + V(6, -2, 0), (10, 6.5, 8.5)))
            lo = np.minimum(np.minimum(q[0], q[1]), q[2]) - 20; hi = np.maximum(np.maximum(q[0], q[1]), q[2]) + 24
            m.solid(f, lo, hi, 2.2, SKIN, lambda P, N: np.tile(slot(1, 0, 0, .12), (len(P), 1)), only=only)
            for o in (-1.1, -.36, .36, 1.1):
                c = q[2] + V(10, -3, o * 6.5); m.tube([(*c, 4.4), (*(c + V(9, -1, o * 4)), 3.6), (*(c + V(14, -5, o * 5)), 3.0)], SKIN, slot(1), ring=8, n=7, uvf=lambda U: U * 0, bone=name + kk + '3'); m.claw(c + V(13, -4, o * 5), c + V(22, -5, o * 6.5), c + V(25, -15, o * 7), 3.3, w=(.9, 0, 0, .1), bone=name + kk + '3')
            for i in range(9): m.blade(q[1] + V(-3, rng.uniform(-4, 8), rng.uniform(-5, 5)), V(-1, .35, s * .3), V(0, .3, s), rng.uniform(16, 28), 3.2, FUR, slot(0, 0, 1), wtip=slot(0, .5, .5), n=5, ring=5, bone=name + kk + '2')
    # head: everything past the eyes is drawn in to give a short, rounded snout
    SN = .70
    sq = lambda x: np.where(np.asarray(x) > 20, 20 + (np.asarray(x) - 20) * SN, x)
    def un(P): Q = P - H; return np.stack([np.where(Q[..., 0] > 20, 20 + (Q[..., 0] - 20) / SN, Q[..., 0]), Q[..., 1], Q[..., 2]], -1)
    def at(x, y, z): return H + V(float(sq(x)), y, z)
    def skull(P):
        Q = un(P); S = sym(Q)
        d = many(10, ell(Q, (-2, 6, 0), (26, 23, 23)), cone(Q, (12, 3, 0), (50, 0, 0), 16, 11, (1, .84, 1.12)), ell(S, (3, -4, 14), (17, 11, 10)))
        d = smin(d, ell(Q, (55, 4, 0), (10, 8.6, 13)), 6); d = smin(d, cone(S, (-2, 21, 10), (15, 21.5, 9.5), 6, 5), 6); d = smin(d, cone(S, (30, 9, 5), (52, 9, 6), 3, 4.4), 5)
        d = smin(d, ell(S, (46, -5, 8.5), (10, 6, 5)), 4); d = smin(d, cone(S, (-4, 2, 19), (14, -2, 17), 4, 3), 4)
        d = smax(d, -ell(S, (17, 10.5, 20), (11, 10.5, 6)), 3); d = smax(d, -ell(S, (63, 7.5, 6.6), (4.4, 3, 3.6), .4), 2)
        return smax(d, -(Q[..., 1] + 8.6 + 1.5 * np.sin(Q[..., 0] * .12 + 1)), 2.2)
    def jawf(P):
        Q = un(P); S = sym(Q)
        d = many(6, cone(Q, (0, -15, 0), (48, -14.5, 0), 11, 7.4, (1, .8, 1.15)), ell(S, (0, -12, 12), (14, 8, 6)), ell(Q, (48, -15, 0), (8, 6, 9)))
        return smax(smax(d, Q[..., 1] + 10.6 + 1.5 * np.sin(Q[..., 0] * .12 + 1), 1.6), -smax(ell(Q, (24, -9, 0), (30, 5, 8)), 0 * Q[..., 0] - 9, 1), 1.5)
    m.field = lambda P: np.minimum(skull(P), jawf(P))
    def paint(P, N):
        q = un(P); w = np.zeros((len(P), 4)); az = np.abs(q[:, 2]); top = np.clip((q[:, 1] - 11) / 8, 0, 1); lip = np.exp(-((q[:, 1] + 5) / 3.4) ** 2) * (q[:, 0] > 4)
        w[:, 1] = np.clip(lip + np.clip((q[:, 0] - 50) / 8, 0, 1) * .45, 0, 1); w[:, 3] = top * .7 * (1 - w[:, 1]); w[:, 0] = np.clip(1 - w.sum(1), 0, 1)
        w[(N[:, 1] < -.55) & (q[:, 1] < -5) & (az < 13 - .06 * q[:, 0])] = (0, 0, .4, .6); return w
    def lower(P, N): w = np.tile(slot(.35, .65), (len(P), 1)); q = P - H; w[(N[:, 1] > .3) & (np.abs(q[:, 2]) < 9)] = (0, 0, .5, .5); return w
    m.solid(skull, H + V(-32, -24, -30), H + V(70, 32, 30), 1.6, SKIN, paint, bone='head'); m.solid(jawf, H + V(-18, -32, -24), H + V(62, -4, 24), 1.7, SKIN, lower, bone='jaw')
    m.tube([(*(at(8, -12, 0)), 5, 2.4), (*(at(28, -10.5, 0)), 6, 2.6), (*(at(46, -8, 0)), 4, 1.8), (*(at(55, -4, 0)), 0, 0)], WET, slot(0, 0, 1), ring=8, bone='jaw')
    m.ball(H + V(4, -11, 0), (9, 6, 9), GLOW, slot(1), bone='head')
    for s, kk in ((1, 'l'), (-1, 'r')):
        m.ball(H + V(14.5, 10.5, s * 12.6), 11, EYE, slot(1), n=18, look=(.62, .04, s * .78), bone='head')
        for x, l, rr in ((51, 6.5, 2.7), (39, 3, 1.9)): z = s * (12.4 - .045 * (x - 17)); m.claw(at(x, -7, z), at(x + .6, -8 - l * .5, z * 1.03), at(x - 1.5, -8 - l, z * .97), rr, bone='head')
        for x, l, rr in ((45, 4, 2.0),): z = s * (10 - .04 * (x - 17)); m.claw(at(x, -13, z), at(x + .6, -12 + l * .5, z * 1.04), at(x - 1, -11 + l, z), rr, bone='jaw')
        b = H + V(-5, 20, s * 9)
        m.tube([(*b, 5.2), (*(b + V(-15, 17, s * 6)), 4.4), (*(b + V(-38, 28, s * 11)), 3.6), (*(b + V(-56, 46, s * 9)), 2.4), (*(b + V(-60, 62, s * 5)), 0)], HORN, slot(.8, .2), wtip=slot(1), ring=9, n=20, bone='head')
        m.tube([(*(b + V(-51.5, 40.5, s * 9.8)), 3.1), (*(b + V(-56.5, 47, s * 9)), 3.0), (*(b + V(-61, 65, s * 5)), 0)], METAL, slot(1), ring=9, n=10, bone='head')      # gilded tips and rings
        for q0, r0 in ((V(-5, 6, s * 2), 5.9), (V(-26, 22.5, s * 8.6), 4.9)): m.ball(b + q0, (r0, r0 * .62, r0), METAL, slot(1), n=9, bone='head')
        for a, d, l in ((V(-15, 17, s * 6), V(.1, 1, s * .15), 20), (V(-38, 28, s * 11), V(-1, .08, s * .25), 24), (V(-50, 39, s * 10), V(.35, 1, s * .1), 15)): m.claw(b + a, b + a + d * l * .55 + V(0, 1, 0), b + a + d * l + V(2, 3, 0), 3.2, w=(.9, .1), bone='head')
        for i in range(5): a = -.75 + i * .36; m.claw(H + V(-6, 3 + 13 * np.sin(a), s * 18), H + V(-22, 4 + 25 * np.sin(a), s * 26), H + V(-36 + abs(i - 2) * 3, 6 + 36 * np.sin(a), s * 28), 3.4, w=(.4, .6), bone='head')
        m.tube([(*(H + V(5, 22, s * 18)), .3), (*(H + V(13, 24, s * 16.5)), 2.6), (*(H + V(23, 21, s * 11)), .6)], FUR, slot(0, 0, 1), ring=6, bone='brow' + kk)
        # whiskers trail on their own joints
        w0 = at(55, -5, s * 12.5); par = 'head'; ws = [f'wh{kk}{j}' for j in range(5)]
        for j in range(5): m.joint(ws[j], par, w0 + V(-24 * j, 0, 0)); par = ws[j]; m.seg(ws[j], w0 + V(-24 * j, 0, 0), w0 + V(-24 * j - 24, 0, 0), 5)
        m.tube([(*(w0 + V(-24 * j, 0, 0)), 2.6 * (1 - j / 5.05) + .15) for j in range(6)], METAL, slot(1), ring=6, n=26, only=set(ws))
        for i in range(12): m.blade(H + V(rng.uniform(4, 40), -20, s * rng.uniform(0, 7)), V(-.55, -1, s * .1), V(.6, -.2, s * .5), rng.uniform(13, 27), 2.8, FUR, slot(0, 0, 1), wtip=slot(0, .5, .5), lift=.1, curl=-.25, n=6, ring=5, bone='jaw')
    for i in range(5): z = (i - 2) * 6.4; m.claw(H + V(6, 19 - abs(i - 2), z), H + V(5, 28 - abs(i - 2) * 2, z * 1.15), H + V(0, 40 - abs(i - 2) * 5, z * 1.3), 3.8, mat=METAL, bone='crown')
    m.ball(H + V(14, 19, 0), (4, 5, 5), GLOW, slot(1), bone='crown')
    return m
