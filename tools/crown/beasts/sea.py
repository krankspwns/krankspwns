"""Riptide shark and the Kraken."""
from clay import *
def shark():
    m = Model('shark')
    for a in (('root', None, (0, 0, 0)), ('mid', 'root', (-6, 2, 0)), ('back', 'mid', (-42, 3, 0)), ('tail', 'back', (-78, 5, 0)), ('jaw', 'root', (46, -12, 0))): m.joint(*a)
    m.seg('root', (20, 0, 0), (100, 0, 0), 34); m.seg('mid', (-32, 2, 0), (-4, 0, 0), 28); m.seg('back', (-68, 4, 0), (-42, 3, 0), 17); m.seg('tail', (-104, 6, 0), (-80, 5, 0), 12)
    X = np.array([-104, -88, -64, -36, 0, 36, 68, 92, 108, 118, 122]); RY = np.array([3, 6.5, 12.5, 23, 35, 41, 38.5, 30, 20, 9, .5]); RZ = np.array([5, 6, 11, 20, 30.5, 36.5, 36, 30, 21, 10, .5]); CY = np.array([6, 5.5, 4, 2.5, 1, 1, 4, 7, 8.5, 9, 9])
    def hull(P):
        x = P[..., 0]; ry = np.interp(x, X, RY); rz = np.interp(x, X, RZ); y = P[..., 1] - np.interp(x, X, CY); lower = y < 0
        k = np.sqrt((y / ry) ** 2 + (P[..., 2] / rz) ** 2); return smax((k - 1) * np.minimum(ry, rz) * .86, np.maximum(-104 - x, x - 122), 3)
    def upper(P):
        S = sym(P); d = smin(hull(P), cone(S, (54, 31, 20), (74, 31, 17), 4.4, 3.6), 7)
        for i in range(5): x = 16 + i * 6.4; d = smax(d, -np.maximum(np.abs(P[..., 0] - x - .16 * P[..., 1]) - 1.5, np.maximum(np.abs(P[..., 1] - 2) - 14 + i, 20 - np.abs(P[..., 2]))), 2)
        d = smax(d, -ell(S, (69, 17, 37), (10, 10, 6)), 2); d = smax(d, -ell(S, (106, 12, 20), (3, 2, 4)), 1.2)
        mouth = ell(P, (70, -26, 0), (40, 24, 30)); return smax(d, -mouth, 2.6)
    def jawf(P):
        d = np.maximum(hull(P * V(1, 1, 1.02)), 0 * P[..., 0] - 99); d = smax(d, P[..., 1] + 11.5 - .10 * (P[..., 0] - 46), 2.2); d = smax(d, 36 - P[..., 0], 3); d = smax(d, ell(P, (56, -14, 0), (46, 26, 40)), 4)
        return smax(d, -ell(P, (72, -7, 0), (30, 13, 21)), 2.5)
    m.field = lambda P: np.minimum(upper(P), jawf(P) + 1)
    def paint(P, N):
        x, y, z = P.T; line = -4 + 3.2 * np.sin(x * .09) + 1.4 * np.sin(x * .31) + np.where(x > 70, (x - 70) * .10, 0); pale = 1 / (1 + np.exp((y - line) / .9)); w = np.zeros((len(P), 4)); w[:, 1] = pale; w[:, 3] = (1 - pale) * np.clip((y - 18) / 12, 0, 1) * .75
        for a, b, c in (): w[:, 2] = np.maximum(w[:, 2], np.exp(-((y - b - c * (x - a)) / 1.3) ** 2) * (np.abs(x - a) < 14) * (z > 0))
        gum = ell(P, (70, -26, 0), (42.5, 26.5, 32)) < 0; w[gum] = (0, 0, .55, .45); w[:, 0] = np.clip(1 - w[:, 1:].sum(1), 0, 1); w[gum, 0] = 0; return w
    def lower(P, N): w = np.tile(slot(0, 1), (len(P), 1)); w[ell(P, (72, -7, 0), (32, 14.5, 23)) < 0] = (0, 0, .6, .4); return w
    m.solid(upper, (-110, -40, -38), (140, 44, 38), 2.5, WET, paint, only={'root', 'mid', 'back', 'tail'}); m.solid(jawf, (34, -40, -36), (112, 0, 36), 2.0, WET, lower, bone='jaw')
    def fin(rows, up, w=slot(1), wtip=slot(0, 0, 0, 1), **kw): m.tube(rows, WET, w, wtip=wtip, ring=12, n=16, up=up, uvf=lambda U: U * 0, **kw)
    fin([(2, 26, 0, 24, 6), (-8, 48, 0, 17, 4.4), (-22, 70, 0, 9, 2.6), (-34, 82, 0, 1, .4)], (1, 0, 0), only={'root', 'mid'}); fin([(-62, 14, 0, 7, 2.4), (-70, 24, 0, 2, .6)], (1, 0, 0), only={'back'}); fin([(-58, -8, 0, 7, 2.4), (-67, -18, 0, 2, .6)], (1, 0, 0), only={'back'})
    fin([(-92, 6, 0, 11, 4), (-106, 26, 0, 12, 3.4), (-122, 50, 0, 8, 2.2), (-140, 72, 0, 1, .3)], (1, 0, 0), bone='tail'); fin([(-92, 5, 0, 10, 4), (-104, -12, 0, 10, 3), (-114, -30, 0, 6, 1.8), (-124, -42, 0, 1, .3)], (1, 0, 0), bone='tail')
    for s, k in ((1, 'l'), (-1, 'r')):
        q = V(20, -14, s * 25); m.joint('fin' + k, 'root', q); fin([(*q, 17, 5), (*(q + V(-12, -14, s * 22)), 14, 4), (*(q + V(-32, -28, s * 42)), 8.5, 2.4), (*(q + V(-52, -38, s * 56)), 1, .3)], (1, 0, 0), bone='fin' + k); fin([(-40, -14, s * 11, 8, 2.6), (-52, -24, s * 18, 1.5, .5)], (1, 0, 0), only={'mid', 'back'})
        m.ball((67, 17, s * 27.4), 11.8, EYE, slot(1), n=18, look=(.52, .03, s * .85), bone='root'); m.tube([(59, 29, s * 31, .3), (68, 30.5, s * 29, 1.8), (77, 28.5, s * 25, .3)], WET, slot(.3, 0, 0, .7), ring=6, bone='root')
    def tooth(p, out, h, r, bone): t = V(-out[2], 0, out[0]); m.tube([(*(p - V(0, h * .25, 0)), r, r * .45), (*(p + V(0, h * .3, 0)), r * .82, r * .4), (*(p + V(0, h, 0) - out * h * .12), 0, 0)], HORN, slot(1), ring=6, n=5, up=t, bone=bone)
    for row, (f, h) in enumerate(((1, .62),)):
        for i in range(1, 17, 3):
            a = (i - 8.5) / 8 * 1.46; e = V(np.cos(a), 0, np.sin(a)); big = 1 - .42 * abs(i - 8) / 8
            p = V(68 + 31 * f * np.cos(a), 0, 22 * f * np.sin(a)); p[1] = -26 + 24 * np.sqrt(max(0, 1 - ((p[0] - 70) / 40) ** 2 - (p[2] / 30) ** 2)) + 2.0; tooth(p, e, -11 * h * big, 3.9 * big * (1 if row == 0 else .8), 'root')
        for i in range(2, 13, 3):
            a = (i - 7) / 7 * 1.42; e = V(np.cos(a), 0, np.sin(a)); big = 1 - .40 * abs(i - 7) / 7; p = V(68 + 26 * f * np.cos(a), -13 - (1.5 if row else 0), 19 * f * np.sin(a)); tooth(p, e, 10 * h * big, 3.3 * big * (1 if row == 0 else .8), 'jaw')
    m.tube([(50, -16, 0, 9, 4), (70, -15, 0, 11, 4.4), (86, -13, 0, 7, 3), (92, -12, 0, 0, 0)], WET, slot(0, 0, 1), ring=10, bone='jaw')
    return m
def kraken():
    m = Model('kraken'); m.joint('root', None, (0, 0, 0)); m.joint('head', 'root', (0, 10, 0)); m.joint('crown', 'head', (0, 74, 30)); m.joint('beak', 'head', (0, 2, 44))
    for i in range(8):
        for j in range(9): m.joint(f'a{i}_{j}', 'root', (30 * j, -400 - 60 * i, 0))
    def head(P):
        S = sym(P * V(0, 1, 0) + np.stack([P[..., 2], 0 * P[..., 0], P[..., 0]], -1))    # mirror across x: local (z, y, |x|)
        Q = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
        d = many(20, ell(P, (0, 88, -12), (50, 56, 44)), ell(P, (0, 38, 2), (45, 34, 40)), ell(P, (0, 4, 4), (54, 22, 46)))
        d = smin(d, cone(Q, (14, 63, 32), (36, 64, 24), 5, 4), 14); d = smin(d, cone(Q, (30, 14, 32), (46, 34, 22), 9, 6), 7)
        for a, b, c, w in ((14, 86, 132, 2.6),): d = smin(d, cone(Q, (a, b, 34 - a * .35), (a * .7, c, 8 - a * .2), w, w * .7), 5)
        d = smax(d, -ell(Q, (24, 36, 45), (18, 17, 10)), 4)
        return d + .3 * np.sin(P[..., 0] * .32) * np.sin(P[..., 1] * .28 + 1) * np.sin(P[..., 2] * .3)
    m.field = head
    def paint(P, N):
        w = np.zeros((len(P), 4)); y = P[:, 1]; w[:, 1] = np.clip((26 - y) / 24, 0, 1) * .85 * (P[:, 2] > 0); w[:, 3] = np.clip((y - 78) / 44, 0, 1) * .72; q = P * V(.11, .10, .11); s = np.sin(q[:, 0] * 2.1) * np.sin(q[:, 1] * 1.7 + 2) + np.sin(q[:, 0] * 3.9 + 1) * np.sin(q[:, 1] * 3.3); w[:, 2] = np.clip((s - .95) * 2.4, 0, 1) * (y > 52); w[:, 0] = np.clip(1 - w[:, 1:].sum(1), 0, 1); return w
    m.solid(head, (-72, -26, -62), (72, 152, 64), 2.7, WET, paint, bone='head')
    for s in (1, -1):
        m.ball((s * 23, 36, 32), 18, EYE, slot(1), n=22, look=(s * .06, -.02, .99), bone='head'); m.tube([(s * 12, 57.5, 44, .4), (s * 23, 61.5, 41, 2.4), (s * 35, 59.5, 33, .4)], WET, slot(.3, 0, 0, .7), ring=8, n=14, bone='head'); None
        for i in range(4): m.claw((s * (14 + i * 11), 58 + i * 6, 34 - i * 5), (s * (17 + i * 14), 72 + i * 8, 36 - i * 7), (s * (20 + i * 19), 88 + i * 9, 24 - i * 9), 5 - i * .5, mat=METAL, bone='crown')
    m.claw((0, 58, 36), (0, 78, 42), (0, 104, 26), 6.5, mat=METAL, bone='crown'); m.ball((0, 60, 41), (6, 8, 5), GLOW, slot(1), bone='crown')
    m.tube([(0, 11, 42, 5, 8), (0, 8, 49, 4.4, 6), (0, 3.5, 52, 2.6, 3.4), (0, -1, 51, 0, 0)], HORN, slot(0, 0, .3, .7), ring=12, n=14, up=(1, 0, 0), bone='head'); m.tube([(0, 2, 42, 5, 4), (0, -.5, 47, 3.6, 2.6), (0, 0, 50, 0, 0)], HORN, slot(0, 0, .3, .7), ring=10, up=(1, 0, 0), bone='beak')
    for i in range(8):
        y0 = -400 - 60 * i; base = m.index(f'a{i}_0')
        def wf(P, base=base): W = np.zeros((len(P), len(m.joints))); u = np.clip(P[:, 0] / 30, 0, 7.999); k = u.astype(int); a = np.arange(len(P)); W[a, base + k] = 1 - (u - k); W[a, base + k + 1] = u - k; return W
        rad = lambda x: 19.5 * (1 - x / 243) ** .82 + .5
        def tint(U, P): a = np.sin(U[:, 1] * 2 * np.pi); w = np.zeros((len(P), 4)); b = np.clip((-a - .25) / .3, 0, 1); w[:, 1] = b; t = np.clip((a - .3) / .5, 0, 1); w[:, 3] = t * .6; w[:, 2] = (np.sin(P[:, 0] * .30) > .55) * (a > .25) * .8 * (1 - U[:, 0]); w[:, 0] = np.clip(1 - w[:, 1:].sum(1), 0, 1); return w
        m.tube([(-9, y0, 0, .1, .1), (-6, y0, 0, 13, 13)] + [(x, y0, 0, rad(x), rad(x)) for x in np.linspace(0, 240, 13)], WET, slot(1), ring=14, n=50, tint=tint, uvf=lambda U: U * 0, wf=wf)
        x = 14
        while x < 226:
            r = rad(x); c = r * .36
            for s in (1, -1): p = V(x + (3 if s > 0 else 0), y0 - r * .84, s * r * .46); m.tube([(*(p + V(0, 1.5, 0)), c), (*(p - V(0, c * .45, 0)), c * 1.12), (*(p - V(0, c * .62, 0)), c * .8), (*(p - V(0, c * .2, 0)), c * .42), (*(p - V(0, c * .1, 0)), 0)], WET, slot(.2, .8), wtip=slot(.35, .65), ring=8, n=6, up=(1, 0, 0), uvf=lambda U: U * 0, wf=wf)
            x += c * 2.5 + 1.2
    return m
