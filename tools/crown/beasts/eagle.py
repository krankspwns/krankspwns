"""Sky Talon: a white-headed raptor with layered flight feathers."""
from clay import *
def eagle():
    m = Model('eagle'); H = V(52, 22, 0)
    for a in (('root', None, (0, 0, 0)), ('tail', 'root', (-38, 4, 0)), ('neck', 'root', (28, 9, 0)), ('head', 'neck', H), ('jaw', 'head', H + V(12, -5, 0)), ('crown', 'head', H + V(-4, 12, 0)), ('browl', 'head', H + V(9, 12.5, 11)), ('browr', 'head', H + V(9, 12.5, -11))): m.joint(*a)
    m.seg('root', (-30, 2, 0), (20, 0, 0), 24); m.seg('tail', (-44, 4, 0), (-60, 4, 0), 14); m.seg('neck', (32, 11, 0), (44, 18, 0), 17); m.seg('head', H, H + V(10, 0, 0), 16)
    torso = lambda P: many(14, ell(P, (-6, 1, 0), (46, 20, 20), .06), ell(P, (16, -2, 0), (28, 23, 22)), cone(P, (30, 9, 0), (50, 21, 0), 18, 13), ell(P, (-40, 4, 0), (22, 10, 13)), ell(sym(P), (-8, -13, 11), (18, 15, 9), .4))
    def skull(P):
        Q = P - H; S = sym(Q)
        d = many(7, ell(Q, (0, 2, 0), (21, 16.6, 16.6)), ell(Q, (12, -1, 0), (11, 9, 9)))
        d = smin(d, cone(S, (0, 13.5, 8), (12, 13, 7.5), 4, 3), 4); return smax(d, -ell(S, (10.5, 4.6, 14.5), (8, 7.5, 4.5)), 2)
    m.field = lambda P: np.minimum(torso(P), skull(P))
    white = lambda x: 1 / (1 + np.exp(-(x - 34) / 2.5))
    def coat(P, N): w = np.zeros((len(P), 4)); k = white(P[:, 0]); w[:, 1] = k; w[:, 3] = (1 - k) * np.clip((P[:, 1] - 8) / 16, 0, 1) * .6; w[:, 0] = 1 - k - w[:, 3]; return w
    Pb, Nb = m.solid(torso, (-70, -34, -32), (70, 42, 32), 3.0, FEATHER, coat, only={'root', 'tail', 'neck'}); Ph, Nh = m.solid(skull, H + V(-24, -20, -20), H + V(28, 24, 20), 1.5, FUR, lambda P, N: np.tile(slot(0, 1), (len(P), 1)), bone='head')
    def plume(p, n):
        c = coat(p[None], n[None])[0]; return (c * .75 + slot(0, 0, 0, 1) * .25 if rng.random() < .45 else c), c * .8 + slot(0, .35, .65) * .2
    m.plant(Pb, Nb, 520, 5.2, lambda P: P[:, 0] < 48, lambda p: V(-1, -.12, 0), lambda p: 11 + 5 * (p[0] < 30), 4.4, plume, mat=FEATHER, lift=.14, curl=.10, thick=.16, n=5, only={'root', 'tail', 'neck'})
    m.plant(Pb, Nb, 150, 4.6, lambda P: (P[:, 0] > 28) & (P[:, 0] < 56), lambda p: V(-1, -.5, 0), 14, 4.6, plume, lift=.24, curl=.22, n=5, ring=5, only={'root', 'neck'})
    m.plant(Ph, Nh, 110, 3.6, lambda P: P[:, 0] < H[0] + 4, lambda p: V(-1, .22 * (p[1] > H[1] + 6), 0), lambda p: 12 + 9 * (p[1] > H[1] + 7) * (p[0] < H[0] - 4), 4.0, lambda p, n: (slot(0, .9, 0, .1 * rng.random()), slot(0, 1)), lift=.34, curl=.12, n=4, ring=5, bone=None, only={'head'})
    # hooked beak
    b = H + V(15, 0, 0)
    m.tube([(*b, 8.8, 8.4), (*(b + V(8, 2, 0)), 8.2, 7), (*(b + V(16, .2, 0)), 6.4, 5), (*(b + V(21.5, -6.5, 0)), 3.8, 3), (*(b + V(21.4, -15.5, 0)), 0, 0)], HORN, slot(0, 0, 1), wtip=slot(0, 0, .6, .4), ring=12, n=22, up=(0, 1, 0), uvf=lambda U: U * V(.4, 1), bone='head')
    m.tube([(*(b + V(-4, -6, 0)), 4.6, 6.4), (*(b + V(7, -7.2, 0)), 3.6, 4.8), (*(b + V(16, -7.6, 0)), 0, 0)], HORN, slot(0, 0, 1), ring=8, up=(0, 1, 0), bone='jaw'); m.tube([(*(b + V(-2, -4.4, 0)), 3, 1.2), (*(b + V(12, -5.6, 0)), 0, 0)], WET, slot(0, 0, 1), ring=6, bone='jaw')
    for s, k in ((1, 'l'), (-1, 'r')):
        m.ball(H + V(8.4, 4.6, s * 9.4), 7.4, EYE, slot(1), n=18, look=(.62, .02, s * .78), bone='head'); m.ball(b + V(8, 3, s * 5.6), (2.2, 1.4, 1), WET, slot(0, 0, 0, 1), n=8, bone='head')
        m.tube([(*(H + V(-4, 13, s * 14.5)), .3), (*(H + V(7, 13.4, s * 13.4)), 2.8), (*(H + V(18, 9.6, s * 8.2)), .9)], FUR, slot(0, .8, 0, .2), ring=8, bone='brow' + k)
        # wing: shoulder, elbow, wrist
        A, B, C = V(10, 11, s * 14), V(-6, 13, s * 50), V(14, 13, s * 88); w = ['wing' + k, 'wing' + k + '2', 'wing' + k + '3']
        m.joint(w[0], 'root', A); m.joint(w[1], w[0], B); m.joint(w[2], w[1], C); m.seg(w[0], A, B, 12); m.seg(w[1], B, C, 11); m.seg(w[2], C, C + V(-6, 0, s * 60), 14); only = set(w)
        arm = lambda P: chain(P, [A, B, C, C + V(-4, 0, s * 22)], [9.5, 7, 5.6, 3], 8, (1, .50, 1)); lo = V(-24, 0, min(s * 4, s * 122)); hi = V(34, 27, max(s * 4, s * 122)); Pw, Nw = m.solid(arm, lo, hi, 2.8, FEATHER, lambda P, N: np.tile(slot(.55, 0, 0, .45), (len(P), 1)), only=only)
        def quill(p, d, l, wd, c, tip, wj, y=0, th=.10, lift=.06): m.blade(p + V(0, y, 0), d, (0, 1, 0), l, wd, FEATHER, c, wtip=tip, lift=lift, curl=.10, thick=th, n=8, W=wj)
        up = lambda p: m.weigh(np.array([p], F), only)[0]
        for i in range(10):   # primaries fan off the hand
            u = i / 9; a = .16 + u * 1.12; p = C + V(-3 - 3 * u, 0, s * (24 - 22 * u)); quill(p, V(-np.sin(a), 0, s * np.cos(a)), 86 - 24 * u, 7.6, slot(.45, 0, 0, .55), slot(0, 0, 0, 1), up(C + V(0, 0, s * 20)), y=.35 * i)
        for i in range(13):   # secondaries along the forearm and shoulder
            u = i / 12; p = C + (B - C) * u / .55 if u < .55 else B + (A - B) * (u - .55) / .45; quill(p, V(-1, 0, s * (.42 - .55 * u)), 62 - 10 * u, 8.2, slot(.75, 0, 0, .25), slot(.25, 0, .1, .65), up(p), y=-.3 * i)
        for row, (n, l, wd, y, c, tip) in enumerate(((19, 40, 6.6, 3.2, slot(.9, 0, 0, .1), slot(.7, 0, .3)), (22, 27, 5.6, 5.4, slot(1, 0, .1), slot(.55, .05, .4)), (24, 16, 4.8, 7.4, slot(.8, 0, .2), slot(.35, .10, .55)))):
            for side in (1, -1):
                for i in range(n):
                    u = i / (n - 1) * 1.28 - .28
                    p = C + V(-2, 0, s * 26 * (-u / .28)) if u < 0 else (C + (B - C) * u / .55 if u < .55 else B + (A - B) * (u - .55) / .45); m.blade(p + V(2 - row * -2.5, y * side * .8, 0), V(-1, -.05 * side, s * (.75 if u < 0 else .42 - .55 * u)), (0, side, 0), l * rng.uniform(.92, 1.08), wd, FEATHER, c, wtip=tip, lift=.05, curl=.12, thick=.12, n=5, W=up(p))
        m.plant(Pw, Nw, 170, 4.6, lambda P: np.ones(len(P), bool), lambda p: V(-1, 0, s * .15), 13, 4, lambda p, n: (slot(.8, 0, .1, .1), slot(.45, .1, .45)), mat=FEATHER, lift=.1, curl=.1, thick=.14, n=5, ring=5, only=only)
        # feet
        q = V(-6, -18, s * 11); m.joint('leg' + k, 'root', q); m.joint('foot' + k, 'leg' + k, q + V(6, -20, 0))
        m.tube([(*q, 6.5), (*(q + V(3, -10, 0)), 4), (*(q + V(6, -20, 0)), 3.4)], HORN, slot(0, 0, 1), ring=8, n=8, bone='leg' + k)
        for i in range(16): m.blade(q + V(rng.uniform(-8, 8), rng.uniform(-4, 8), s * rng.uniform(1, 5)), V(.15, -1, 0), V(.2, 0, s), rng.uniform(12, 19), 4.2, FEATHER, slot(.7, 0, 0, .3), wtip=slot(.5, .2, .3), n=5, bone='leg' + k)
        f = q + V(6, -20, 0)
        for d in (V(1, -.25, -.5), V(1, -.25, 0), V(1, -.25, .5), V(-.9, -.35, 0)):
            e = f + d * 13; m.tube([(*f, 5.2), (*(f + d * 6 + V(0, 1.5, 0)), 5.0), (*e, 4.2)], HORN, slot(0, 0, 1), ring=8, n=7, bone='foot' + k); m.claw(e, e + d * 9 + V(0, -1, 0), e + d * 10 + V(0, -15, 0), 4.2, w=(0, 0, 0, 1), bone='foot' + k)
    for i in range(11):
        a = (i - 5) / 5; p = V(-40, 4 + .5 * abs(i - 5), a * 6); m.blade(p, V(-1, -.04, a * .52), (0, 1, 0), 66 - 8 * abs(a), 9, FEATHER, slot(0, .85, .15), wtip=slot(0, 1), lift=.02, curl=.05, thick=.09, n=8, bone='tail')
        m.blade(p + V(5, 4, 0), V(-1, -.02, a * .45), (0, 1, 0), 36, 7.6, FEATHER, slot(.7, 0, 0, .3), wtip=slot(.3, .4, .3), lift=.05, curl=.1, thick=.12, n=6, bone='tail')
    for i in range(7): a = (i - 3) / 3; m.blade(H + V(-4 - abs(a) * 3, 13 - abs(a) * 2, a * 7), V(-1, .75 - .3 * abs(a), a * .3), (0, 1, 0), 32 - 7 * abs(a), 4, FEATHER, slot(0, .2, .8), wtip=slot(0, 0, 1), lift=.1, curl=.3, n=7, bone='crown')
    return m
