"""Shadow Strike: a masked ninja in layered cloth, plate and wrapped leather."""
from clay import *
def ninja():
    m = Model('ninja')
    for a in (('root', None, (0, 0, 0)), ('chest', 'root', (0, 10, 0)), ('head', 'chest', (4, 46, 0)), ('crown', 'head', (6, 84, 0))): m.joint(*a)
    m.seg('root', (0, -14, 0), (0, 2, 0), 17); m.seg('chest', (0, 14, 0), (0, 34, 0), 21); m.seg('head', (4, 54, 0), (6, 70, 0), 20)
    limbs = {}
    for s, k in ((1, 'l'), (-1, 'r')):
        A = [V(0, 32, s * 23), V(0, 5, s * 28), V(0, -21, s * 28)]; Lg = [V(0, -16, s * 10), V(3, -53, s * 11.5), V(-2, -89, s * 11.5)]; limbs[k] = (s, A, Lg)
        m.joint('arm' + k, 'chest', A[0]); m.joint('arm' + k + '2', 'arm' + k, A[1]); m.joint('hand' + k, 'arm' + k + '2', A[2]); m.joint('leg' + k, 'root', Lg[0]); m.joint('leg' + k + '2', 'leg' + k, Lg[1]); m.joint('foot' + k, 'leg' + k + '2', Lg[2])
        m.seg('arm' + k, A[0], A[1], 9); m.seg('arm' + k + '2', A[1], A[2], 8); m.seg('hand' + k, A[2], A[2] + V(2, -10, 0), 7); m.seg('leg' + k, Lg[0], Lg[1], 11); m.seg('leg' + k + '2', Lg[1], Lg[2], 9); m.seg('foot' + k, Lg[2], Lg[2] + V(12, -6, 0), 8)
    folds = lambda P, f, a: a * (np.sin(P[..., 1] * f + 2.2 * np.sin(P[..., 0] * .22) + P[..., 2] * .25) + .5 * np.sin(P[..., 1] * f * 1.9 + P[..., 0] * .4))
    def torso(P):
        d = many(9, ell(P, (0, 26, 0), (15, 17, 22)), ell(P, (0, 6, 0), (12, 16, 15.5)), ell(P, (0, -12, 0), (14, 11, 16.5)), cone(P, (1, 38, 0), (3, 50, 0), 8, 7)); d = smin(d, cone(sym(P), (0, 33, 14), (0, 32, 22), 9.5, 8.5), 6); return d + folds(P, .5, .45)
    m.field = torso
    dark = lambda P, N: np.tile(slot(.75, 0, 0, .25), (len(P), 1))
    m.solid(torso, (-24, -28, -34), (26, 56, 34), 2.0, CLOTH, dark, only={'root', 'chest'})
    # crossed collar, cuirass plates, sash
    for s in (1, -1): m.tube([(-9, 41, s * 11, 4.6, 1.4), (7, 38, s * 10, 4.6, 1.5), (14, 25, s * 2, 4.4, 1.5), (13, 9, -s * 6, 4, 1.3)], CLOTH, slot(0, 0, 1), ring=8, n=16, up=(0, .5, s), only={'chest'})
    for i in range(3): m.tube([(15.0 * np.cos(a), 1 - i * 5.2 + 1.2 * np.cos(a * 2), 17.6 * np.sin(a), 3.2, 1.7) for a in np.linspace(0, 2 * np.pi, 17)], CLOTH, slot(0, 0, 1) if i != 1 else slot(0, .15, .85), ring=8, n=36, up=(0, 1, 0), only={'root'})
    for s in (1, -1):
        for i in range(3): m.tube([(12 - i * .8, 31 - i * 7, s * 3, 4.6, 1.6), (15 - i, 30 - i * 7, s * 10, 4.6, 1.8), (8 - i, 30 - i * 7, s * 19, 4.2, 1.5)], METAL, slot(1), ring=8, n=12, up=(0, 1, 0), only={'chest'})
    m.ball((17, -4, 0), (3.2, 6.5, 6.5), METAL, slot(0, 1), bone='root'); m.ball((19.4, -4, 0), (1.8, 3.6, 3.6), GLOW, slot(1), bone='root')
    for x, z, a in ((9, 9, .1), (12, -5, -.1), (-6, 14, .3), (-8, -14, -.3)): m.tube([(x, -15, z, 6.5, 1.4), (x + (3 if x > 0 else -3), -28, z * 1.2, 7.4, 1.4), (x + (4 if x > 0 else -4), -43, z * 1.35, 5.5, 1.1), (x + (4 if x > 0 else -4), -48, z * 1.4, 0, 0)], CLOTH, slot(.85, 0, .15), wtip=slot(.2, 0, .8), ring=8, n=14, up=(0, 0, 1) if x > 0 or True else None, bone='root')
    # hood and kitsune mask
    H = V(4, 62, 0)
    def hood(P):
        Q = P - H; d = many(8, ell(Q, (-2, 3, 0), (21, 22, 19.5)), ell(Q, (-12, -2, 0), (15, 17, 15)), cone(Q, (-10, 14, 0), (-26, 8, 0), 9, 2)); d = smax(d, -ell(Q, (17, -1, 0), (15, 16.5, 14.5)), 2.5); return d + folds(P, .42, .35)
    m.solid(hood, H + V(-34, -24, -26), H + V(26, 30, 26), 1.8, CLOTH, lambda P, N: np.tile(slot(.55, 0, 0, .45), (len(P), 1)), bone='head')
    def mask(P):
        Q = P - H; S = sym(Q); d = ell(Q, (3, -1, 0), (15.5, 17, 14.2)); d = smin(d, cone(S, (12, -6, 0), (27, -9, 0), 7.2, 3.4), 8); d = smin(d, cone(S, (12, 6, 4), (15, 9, 11), 3.6, 2.6), 5); d = smin(d, ell(S, (12, -7, 9), (6, 5, 5)), 5)
        d = smax(d, -cone(S, (19, 1.0, 4.2), (13, 6.2, 13.2), 3.5, 1.7), 1.2); return smax(d, -(Q[..., 0] - 1), 1.5)
    def face(P, N):
        q = P - H; az = np.abs(q[:, 2]); w = np.tile(slot(1), (len(P), 1)); y = q[:, 1]
        red = np.maximum.reduce([np.exp(-((y - 11.5 - .60 * (az - 6)) / 1.5) ** 2) * (az > 3) * (az < 13), np.exp(-(az / 1.9) ** 2) * (y > 10), np.exp(-((y + 4.5 + .32 * (az - 9)) / 1.1) ** 2) * (az > 8.5), np.exp(-((y + 8.8 + .32 * (az - 9)) / 1.1) ** 2) * (az > 8)])
        t = np.clip((az - 4.2) / 9, 0, 1); dark = np.clip(2.2 - np.hypot(y - 1 - 5.2 * t, np.maximum(0, np.maximum(3.2 - az, az - 14))) / 1.9, 0, 1) * (q[:, 0] > 5); dark = np.maximum(dark, (q[:, 0] > 27.5) * 1.); dark = np.maximum(dark, np.exp(-((y + 13 - .25 * az) / .8) ** 2) * (q[:, 0] > 12) * (az < 8)); red = red * (1 - dark)
        k = np.clip(red, 0, 1); w[:, 2] = k; w[:, 3] = dark; w[:, 0] = np.clip(1 - k - dark, 0, 1); return w
    m.solid(mask, H + V(-2, -22, -20), H + V(34, 20, 20), 1.15, SKIN, face, bone='head')
    m.tube([(*(H + V(19 * np.cos(a) - 1, 8 + 1.5 * np.cos(a), 18.6 * np.sin(a))), 3.6, 1.5) for a in np.linspace(1.0, 2 * np.pi - 1.0, 13)], CLOTH, slot(0, 0, 1), ring=8, n=26, up=(0, 1, 0), bone='head')
    m.ball(H + V(9, 3, 0), (4, 6, 13), SKIN, slot(0, 0, 0, 1), bone='head')
    for s in (1, -1):
        m.tube([(*(H + V(15.6, 1.4, s * 4.0)), .4), (*(H + V(14.4, 3.2, s * 7.6)), 2.5), (*(H + V(11.2, 5.6, s * 12)), 1.4), (*(H + V(10.4, 6.6, s * 13.2)), 0)], GLOW, slot(1), ring=8, n=12, bone='head')
        b = H + V(4, 14, s * 9.5); m.tube([(*b, 6.6, 3), (*(b + V(1, 9, s * 2.5)), 5.2, 2.2), (*(b + V(-1, 20, s * 5)), 0, 0)], SKIN, slot(1), wtip=slot(.4, 0, .6), ring=10, n=12, up=(.35, 0, s), uvf=lambda U: U * 0, bone='head'); m.tube([(*(b + V(1.8, 1, s * .8)), 3.6, 1.6), (*(b + V(2.4, 8, s * 2.8)), 2.7, 1), (*(b + V(.8, 15, s * 4.4)), 0, 0)], SKIN, slot(0, 0, 1), ring=8, n=10, up=(.35, 0, s), uvf=lambda U: U * 0, bone='head')
        for i in range(2): m.claw(H + V(12, 17, s * (2 + i * 5)), H + V(13, 24 - i * 3, s * (3 + i * 7)), H + V(10, 33 - i * 7, s * (4 + i * 10)), 2.4, mat=METAL, bone='crown')
    # limbs, wraps and guards
    for k, (s, A, Lg) in limbs.items():
        arm = {'arm' + k, 'arm' + k + '2', 'hand' + k}; leg = {'leg' + k, 'leg' + k + '2', 'foot' + k}
        def fa(P): return chain(P, [A[0], A[1], A[2]], [9.2, 7.6, 6.0], 6) + folds(P, .55, .55) * (P[..., 1] > -6)
        m.solid(fa, V(-15, -30, min(s * 10, s * 42)), V(16, 46, max(s * 10, s * 42)), 1.9, CLOTH, dark, only=arm | {'chest'})
        def fl(P): return smin(chain(P, [Lg[0], Lg[1], Lg[2]], [12.5, 9.6, 6.0], 8), ell(P, Lg[1] + V(-2, 12, 0), (13, 18, 11)), 8) + folds(P, .42, .7) * (P[..., 1] > -62)
        m.solid(fl, V(-20, -100, min(-s * 2, s * 30)), V(22, 0, max(-s * 2, s * 30)), 2.2, CLOTH, dark, only=leg | {'root'})
        for i in range(8): y = A[1][1] - 6 - i * 2.6; m.tube([(6.9 * np.cos(a), y + 1.1 * np.sin(a + i), A[1][2] + 6.9 * np.sin(a), 1.7, .8) for a in np.linspace(0, 2 * np.pi, 11)], CLOTH, slot(.1, .55, 0, .35), ring=6, n=20, up=(0, 1, 0), bone='arm' + k + '2')
        for i in range(9): y = Lg[1][1] - 12 - i * 2.9; t = (Lg[1][1] - y) / 36; m.tube([(3 - 5 * t + (8.2 - 1.6 * t) * np.cos(a), y + np.sin(a + i), Lg[1][2] + (8.2 - 1.6 * t) * np.sin(a), 1.8, .8) for a in np.linspace(0, 2 * np.pi, 11)], CLOTH, slot(.1, .55, 0, .35), ring=6, n=20, up=(0, 1, 0), bone='leg' + k + '2')
        for i in range(3): m.tube([(4 - i, 38 - i * 6, s * (19 + i * 3), 5, 1.6), (0, 41 - i * 6.6, s * (27 + i * 3.4), 6.6, 1.8), (-6 + i, 37 - i * 6, s * (21 + i * 3), 5, 1.6)], METAL, slot(1) if i < 2 else slot(.3, .7), ring=8, n=12, up=(0, 1, s * .6), only={'arm' + k, 'chest'})
        m.tube([(8.2, A[1][1] - 5, s * 28, 5, 1.6), (8.8, A[1][1] - 14, s * 28, 5.4, 1.8), (7.4, A[2][1] + 1, s * 28, 3.4, 1.3)], METAL, slot(1), ring=8, n=10, up=(0, 0, 1), bone='arm' + k + '2')
        m.ball(Lg[1] + V(8.5, 0, 0), (3.6, 8, 7), METAL, slot(1), bone='leg' + k + '2'); m.tube([(11, -64, s * 11.5, 5, 1.6), (9.5, -76, s * 11.5, 5.4, 1.7), (6, -87, s * 11.5, 3.6, 1.3)], METAL, slot(1), ring=8, n=10, up=(0, 0, 1), bone='leg' + k + '2')
        hnd = A[2]; m.solid(lambda P: many(3, ell(P, hnd + V(1, -7, 0), (5.6, 7.4, 4.4)), *[chain(P, [hnd + V(3 - j * 2.2, -12, 0), hnd + V(7 - j * 2.2, -17, 0), hnd + V(4.5 - j * 2.2, -20.5, 0)], [2.4, 2.1, 1.6], 1.5) for j in (-.6, .5, 1.6, 2.6)], chain(P, [hnd + V(4, -5, 0), hnd + V(9, -9, 0), hnd + V(10, -13, 0)], [2.7, 2.3, 1.7], 2)), hnd + V(-10, -26, -9), hnd + V(16, 5, 9), 1.3, CLOTH, slot(.2, 0, 0, .8), bone='hand' + k)
        ft = Lg[2]; m.solid(lambda P: smax(many(5, ell(P, ft + V(1, -4, 0), (8, 7.4, 6.6)), cone(P, ft + V(4, -6, 0), ft + V(15, -8, s * 2), 6, 4.6), cone(P, ft + V(9, -7, -s * 3), ft + V(17, -8, -s * 4.4), 3, 2.6)), -(P[..., 1] - ft[1] + 11.5), 1.2), ft + V(-12, -16, -14), ft + V(24, 8, 14), 1.6, CLOTH, slot(.2, 0, 0, .8), bone='foot' + k)
        # twin scarf tails, each on its own chain
        w0 = V(-9, 45, s * 4); par = 'chest'; names = [f'scarf{k}{j}' for j in range(6)]
        for j in range(6): m.joint(names[j], par, w0 + V(-22 * j, 0, 0)); par = names[j]; m.seg(names[j], w0 + V(-22 * j, 0, 0), w0 + V(-22 * j - 22, 0, 0), 6)
        m.tube([(*(w0 + V(-22 * j, 0, 0)), h, 1.3) for j, h in enumerate((5, 7.5, 9.5, 11, 11.5, 9.5, .3))], CLOTH, slot(0, 0, 1), wtip=slot(0, .25, .75), ring=10, n=36, up=(0, 1, 0), only=set(names))
    m.tube([(3 + 12.5 * np.cos(a), 45 + 2 * np.cos(a), 12.5 * np.sin(a), 5.2, 3.6) for a in np.linspace(0, 2 * np.pi, 17)], CLOTH, slot(0, 0, 1), ring=10, n=36, up=(0, 1, 0), bone='chest')
    for s in (1, -1):   # twin blades on the back
        d = V(-.10, .74, s * .62); p = V(-17, 14, 0) - d * 34; m.tube([(*(p + d * t), 3.1, 2) for t in np.linspace(0, 48, 7)], CLOTH, slot(.2, 0, 0, .8), ring=8, up=(1, 0, 0), bone='chest'); m.tube([(*(p + d * t), 2.3, 1.9) for t in np.linspace(50, 72, 6)], CLOTH, slot(0, .3, .7), ring=8, up=(1, 0, 0), bone='chest'); m.ball(p + d * 49, (5, 2.4, 5), METAL, slot(0, 1), n=10, bone='chest'); m.ball(p + d * 73, 2.8, METAL, slot(0, 1), n=8, bone='chest')
    return m
