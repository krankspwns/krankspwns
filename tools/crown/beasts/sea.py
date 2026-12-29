"""Riptide shark and the Kraken."""
from clay import *
from scipy.interpolate import PchipInterpolator
def shark():
    m = Model('shark')
    for a in (('root', None, (0, 0, 0)), ('mid', 'root', (-6, 2, 0)), ('back', 'mid', (-42, 3, 0)), ('tail', 'back', (-78, 5, 0)), ('jaw', 'root', (46, -2, 0)), ('browl', 'root', (68, 32, 28)), ('browr', 'root', (68, 32, -28)), ('helm', 'root', (70, 40, 0))): m.joint(*a)
    m.seg('root', (20, 0, 0), (100, 0, 0), 34); m.seg('mid', (-32, 2, 0), (-4, 0, 0), 28); m.seg('back', (-68, 4, 0), (-42, 3, 0), 17); m.seg('tail', (-104, 6, 0), (-80, 5, 0), 12)
    X = np.array([-104, -88, -64, -36, 0, 36, 68, 92, 108, 118, 122]); RY = np.array([3, 6.5, 13, 26, 39, 45, 42, 34, 24, 12, .5]); RZ = np.array([5, 6, 11.5, 22, 34, 41, 40, 33, 24, 12, .5]); CY = np.array([6, 5.5, 4, 2.5, 1, 1, 4, 7, 8.5, 9, 9])
    fine = np.linspace(X[0], X[-1], 700); FY, FZ, FC = (PchipInterpolator(X, a)(fine) for a in (RY, RZ, CY)); FY[-60:] = np.minimum(FY[-60:], FY[-60] * np.sqrt(np.clip(1 - np.linspace(0, 1, 60) ** 2, .0002, 1))); FZ[-60:] = np.minimum(FZ[-60:], FZ[-60] * np.sqrt(np.clip(1 - np.linspace(0, 1, 60) ** 2, .0002, 1)))
    smile = lambda x: -15 + 17 * (np.clip(102 - x, 0, 64) / 60) ** 2.2      # lowest at the chin, curling up at the cheeks
    def hull(P):
        x = P[..., 0]; ry = np.interp(x, fine, FY); rz = np.interp(x, fine, FZ); y = P[..., 1] - np.interp(x, fine, FC)
        k = np.sqrt((y / ry) ** 2 + (P[..., 2] / rz) ** 2); return smax((k - 1) * np.minimum(ry, rz) * .86, np.maximum(-104 - x, x - 122), 3)
    def upper(P):
        S = sym(P); d = smin(hull(P), cone(S, (54, 31, 20), (74, 31, 17), 4.4, 3.6), 7)
        for i in range(5): x = 16 + i * 6.4; d = smax(d, -np.maximum(np.abs(P[..., 0] - x - .16 * P[..., 1]) - 1.5, np.maximum(np.abs(P[..., 1] - 2) - 14 + i, 20 - np.abs(P[..., 2]))), 2)
        d = smax(d, -ell(S, (69, 18, 41), (10.5, 10.5, 6)), 2); d = smax(d, -ell(S, (106, 12, 20), (3, 2, 4)), 1.2)
        return smax(d, np.minimum(smile(P[..., 0]) - P[..., 1], P[..., 0] - 46), .5)
    def jawf(P):
        x = P[..., 0]; d = np.maximum(smax(hull(P) + .15 + .9 * np.clip((48 - x) / 6, 0, 1), P[..., 1] - smile(x) + 1.0, 1.2), 38 - x)
        return smax(d, -np.maximum(np.maximum(hull(P) + 6, 48 - x), smile(x) - 9 - P[..., 1]), 1.5)
    m.field = lambda P: np.minimum(upper(P), jawf(P) + 1)
    def paint(P, N):
        x, y, z = P.T; line = -4 + 3.2 * np.sin(x * .09) + 1.4 * np.sin(x * .31) + np.where(x > 70, (x - 70) * .10, 0); pale = 1 / (1 + np.exp((y - line) / .9)); w = np.zeros((len(P), 4)); w[:, 1] = pale; w[:, 3] = (1 - pale) * np.clip((y - 18) / 12, 0, 1) * .75
        for a, b, c in (): w[:, 2] = np.maximum(w[:, 2], np.exp(-((y - b - c * (x - a)) / 1.3) ** 2) * (np.abs(x - a) < 14) * (z > 0))
        gum = (x > 43) & (N[:, 1] < -.35) & (y < smile(x) + 2) & (hull(P) < -.6); w[gum] = (0, 0, .55, .45); w[:, 0] = np.clip(1 - w[:, 1:].sum(1), 0, 1); w[gum, 0] = 0; return w
    def lower(P, N): w = np.tile(slot(0, 1), (len(P), 1)); w[(hull(P) < -3.5)] = (0, 0, .6, .4); return w
    m.solid(upper, (-110, -48, -44), (130, 52, 44), 2.4, WET, paint, only={'root', 'mid', 'back', 'tail'}); m.solid(jawf, (36, -48, -44), (126, 8, 44), 2.0, WET, lower, bone='jaw')
    def fin(rows, up, w=slot(1), wtip=slot(0, 0, 0, 1), **kw): m.tube(rows, WET, w, wtip=wtip, ring=12, n=16, up=up, uvf=lambda U: U * 0, **kw)
    fin([(2, 26, 0, 24, 6), (-8, 48, 0, 17, 4.4), (-22, 70, 0, 9, 2.6), (-34, 82, 0, 1, .4)], (1, 0, 0), only={'root', 'mid'}); fin([(-62, 14, 0, 7, 2.4), (-70, 24, 0, 2, .6)], (1, 0, 0), only={'back'}); fin([(-58, -8, 0, 7, 2.4), (-67, -18, 0, 2, .6)], (1, 0, 0), only={'back'})
    fin([(-92, 6, 0, 11, 4), (-106, 26, 0, 12, 3.4), (-122, 50, 0, 8, 2.2), (-140, 72, 0, 1, .3)], (1, 0, 0), bone='tail'); fin([(-92, 5, 0, 10, 4), (-104, -12, 0, 10, 3), (-114, -30, 0, 6, 1.8), (-124, -42, 0, 1, .3)], (1, 0, 0), bone='tail')
    for s, k in ((1, 'l'), (-1, 'r')):
        q = V(20, -14, s * 25); m.joint('fin' + k, 'root', q); fin([(*q, 17, 5), (*(q + V(-12, -14, s * 22)), 14, 4), (*(q + V(-32, -28, s * 42)), 8.5, 2.4), (*(q + V(-52, -38, s * 56)), 1, .3)], (1, 0, 0), bone='fin' + k); fin([(-40, -14, s * 11, 8, 2.6), (-52, -24, s * 18, 1.5, .5)], (1, 0, 0), only={'mid', 'back'})
        m.ball((67, 18, s * 30.2), 11.4, EYE, slot(1), n=18, look=(.52, .03, s * .85), bone='root'); m.tube([(57, 32.5, s * 34, .4), (68, 33.5, s * 33, 2.6), (80, 29, s * 28, .7)], WET, slot(.15, 0, 0, .85), ring=8, bone='brow' + k)
    def tooth(p, out, h, r, bone): t = V(-out[2], 0, out[0]); m.tube([(*(p - V(0, h * .25, 0)), r, r * .45), (*(p + V(0, h * .3, 0)), r * .82, r * .4), (*(p + V(0, h, 0) - out * h * .12), 0, 0)], HORN, slot(1), ring=6, n=5, up=t, bone=bone)
    def rim(x, y): return float(np.interp(x, fine, FZ)) * np.sqrt(max(.02, 1 - ((y - float(np.interp(x, fine, FC))) / float(np.interp(x, fine, FY))) ** 2))
    for sd in (1, -1):
        for i in range(8):      # a cheerful picket of teeth that shows even with the mouth shut
            x = 54 + i * 7.6; y = float(smile(x)); z = rim(x, y) * .95; e = unit(V(.35 + i * .08, 0, sd)); tooth(V(x, y + 1.5, sd * z), e, -(6.4 + .5 * (i % 3)), 3.7, 'root')
        for i in range(6): x = 60 + i * 8; y = float(smile(x)); z = rim(x, y) * .86; e = unit(V(.35 + i * .1, 0, sd)); tooth(V(x, y - 2.5, sd * z), e, 5.6, 3.2, 'jaw')
    m.tube([(52, -12, 0, 10, 4), (72, -18, 0, 13, 4.4), (92, -20, 0, 9, 3), (100, -20, 0, 0, 0)], WET, slot(0, 0, 1), ring=10, bone='jaw')
    # plated brow and crest for the stronger forms
    top = lambda x: float(np.interp(x, fine, FC) + np.interp(x, fine, FY))
    m.tube([(112, top(112) + .5, 0, 4, 1.8), (98, top(98) + 1, 0, 10, 2.4), (78, top(78) + 1.4, 0, 13, 2.8), (54, top(54) + 1.2, 0, 10, 2.4), (38, top(38), 0, 3, 1.4)], METAL, slot(1), ring=12, n=22, up=(0, 0, 1), bone='helm')
    for i in range(3): x = 94 - i * 16; m.claw((x, top(x) + 1, 0), (x - 5, top(x) + 10, 0), (x - 15, top(x) + 19 - i * 2, 0), 4.6 - i * .3, w=(.4, .6), mat=METAL, bone='helm')
    m.ball((101, top(101) + 2.2, 0), (4, 3, 4), GLOW, slot(1), n=10, bone='helm')
    return m
def kraken():
    m = Model('kraken'); m.joint('root', None, (0, 0, 0)); m.joint('head', 'root', (0, 10, 0)); m.joint('crown', 'head', (0, 84, 36)); m.joint('beak', 'head', (0, 11, 46)); m.joint('browl', 'head', (25, 66, 44)); m.joint('browr', 'head', (-25, 66, 44))
    for i in range(8):
        for j in range(9): m.joint(f'a{i}_{j}', 'root', (30 * j, -400 - 60 * i, 0))
    def head(P):      # a big soft dome over a small round face, no wrinkles or jowls
        Q = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
        d = many(26, ell(P, (0, 82, -14), (66, 54, 56), .10), ell(P, (0, 34, 2), (52, 32, 44)), ell(P, (0, 6, 0), (50, 18, 44)))
        d = smin(d, ell(Q, (33, 16, 30), (15, 12, 13)), 12)      # round cheeks
        return smax(d, -ell(Q, (25, 38, 50), (21, 21, 11)), 5)
    m.field = head
    def front(x, y):      # where the face surface sits
        z = np.linspace(85, 10, 600); return float(z[np.argmax(head(np.stack([z * 0 + x, z * 0 + y, z], -1).astype(F)) < 0)])
    def paint(P, N):
        w = np.zeros((len(P), 4)); x, y, z = P.T; cheek = np.exp(-(((np.abs(x) - 39) / 10) ** 2 + ((y - 15) / 7) ** 2)) * (z > 0)
        w[:, 1] = np.clip(cheek * .85 + np.clip((3 - y) / 22, 0, 1) * .45, 0, .9); w[:, 3] = np.clip((y - 62) / 78, 0, 1) * .62 * (1 - w[:, 1]); w[:, 0] = np.clip(1 - w.sum(1), 0, 1); return w
    m.solid(head, (-80, -26, -78), (80, 146, 66), 2.6, WET, paint, bone='head')
    for s, k in ((1, 'l'), (-1, 'r')):
        ez = front(s * 25, 38) - 11
        m.ball((s * 25, 38, ez), 21, EYE, slot(1), n=26, look=(s * .10, -.02, .99), bone='head')
        m.tube([(s * 13, 63, front(s * 13, 63) - .5, .5), (s * 25, 67, front(s * 25, 67) + .3, 3.0), (s * 37, 64.5, front(s * 37, 64.5) - .5, .4)], WET, slot(.1, 0, 0, .9), ring=10, n=16, bone='brow' + k)
        # soft side fins that flap like little wings
        r = V(s * 57, 82, -10); m.joint('fin' + k, 'head', r)
        m.tube([(*(r - V(s * 8, 0, 0)), 15, 6), (*(r + V(s * 10, 6, -3)), 20, 5), (*(r + V(s * 26, 13, -7)), 17, 3.4), (*(r + V(s * 38, 20, -11)), 8, 2), (*(r + V(s * 43, 23, -13)), 0, 0)], WET, slot(.8, 0, .2), wtip=slot(.1, .2, .7), ring=16, n=20, up=(-s * .4, 1, 0), bone='fin' + k)
        for i in range(3): x = s * (15 + i * 15); y = 84 + i * 3; z = front(x, y); m.claw((x, y - 2, z - 3), (x * 1.16, y + 15, z + 13 - i * 2), (x * 1.42, y + 37 - i * 5, z + 13 - i * 3), 5.6 - i * .6, mat=METAL, bone='crown')
    m.tube([(x, 81 + 3 * abs(x) / 15, front(x, 81 + 3 * abs(x) / 15) + .6, 4.2, 2) for x in np.linspace(-50, 50, 15)], METAL, slot(.4, .6), ring=10, n=36, up=(0, 1, 0), bone='crown')
    z = front(0, 82); m.claw((0, 80, z - 3), (0, 99, z + 14), (0, 127, z + 14), 7, mat=METAL, bone='crown'); m.ball((0, 83, z + 1), (6, 8, 4), GLOW, slot(1), bone='crown')
    # a small crooked smile, higher on one side, with a single tooth
    arc = [(x, 11 + 5.5 * (x / 12) ** 2 + .16 * x) for x in np.linspace(-12, 12, 9)]
    m.tube([(x, y, front(x, y) + .3, 3.7 * (1 - (abs(x) / 12.4) ** 2.6) + .5, 1.3) for x, y in arc], WET, slot(0, 0, 0, 1), ring=12, n=30, up=(0, 1, 0), bone='beak')
    m.tube([(x, y - 1.4, front(x, y - 1.4) + 1.0, 1.5 * (1 - (abs(x) / 7) ** 2) + .1, .9) for x, y in arc[2:7]], SKIN, slot(0, 0, 1), ring=8, n=14, up=(0, 1, 0), bone='beak')
    x = 6; m.tube([(x, 15.4, front(x, 15) + .6, 2.2, 1.0), (x, 13.2, front(x, 13) + 1.3, 1.8, .9), (x, 11, front(x, 11) + 1.2, 0, 0)], HORN, slot(1), ring=8, n=7, up=(1, 0, 0), bone='beak')
    for i in range(8):
        y0 = -400 - 60 * i; base = m.index(f'a{i}_0')
        def wf(P, base=base): W = np.zeros((len(P), len(m.joints))); u = np.clip(P[:, 0] / 30, 0, 7.999); k = u.astype(int); a = np.arange(len(P)); W[a, base + k] = 1 - (u - k); W[a, base + k + 1] = u - k; return W
        rad = lambda x: 19.5 * (1 - x / 243) ** .82 + .5
        def tint(U, P): a = np.sin(U[:, 1] * 2 * np.pi); w = np.zeros((len(P), 4)); b = np.clip((-a - .25) / .3, 0, 1); w[:, 1] = b; t = np.clip((a - .3) / .5, 0, 1); w[:, 3] = t * .6; w[:, 0] = np.clip(1 - w[:, 1:].sum(1), 0, 1); return w
        m.tube([(-9, y0, 0, .1, .1), (-6, y0, 0, 13, 13)] + [(x, y0, 0, rad(x), rad(x)) for x in np.linspace(0, 240, 13)], WET, slot(1), ring=14, n=50, tint=tint, uvf=lambda U: U * 0, wf=wf)
        x = 14
        while x < 226:
            r = rad(x); c = r * .36
            for s in (1, -1): p = V(x + (3 if s > 0 else 0), y0 - r * .84, s * r * .46); m.tube([(*(p + V(0, 1.5, 0)), c), (*(p - V(0, c * .45, 0)), c * 1.12), (*(p - V(0, c * .62, 0)), c * .8), (*(p - V(0, c * .2, 0)), c * .42), (*(p - V(0, c * .1, 0)), 0)], WET, slot(.2, .8), wtip=slot(.35, .65), ring=12, n=6, up=(1, 0, 0), uvf=lambda U: U * 0, wf=wf)
            x += c * 2.5 + 1.2
    return m
