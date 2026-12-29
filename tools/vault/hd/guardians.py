# python guardians.py OUT      wear and engraving for the two Guardians on the HD map, from public/models/vault/{golden,obsidian}.glb
#   OUT/guardians.dat           per vertex, in the order the game loads them: how open it is, how sharp an edge it sits on
#   OUT/engraved.webp, chipped.webp   tiles: red and green are a normal map, blue is the line work
import json, math, struct, sys, bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw, ImageFilter
OUT = sys.argv[1]; RNG = np.random.default_rng(5)

def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); data = b[28 + n:]; out = []
    def arr(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}[a['componentType']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        size = np.dtype(t).itemsize * c; step = v.get('byteStride', size); at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.ndarray((a['count'], c), '<' + t, data, at, (step, np.dtype(t).itemsize)).copy()
    def walk(i, M):
        q = j['nodes'][i]; L = np.eye(4)
        if 'matrix' in q: L = np.array(q['matrix']).reshape(4, 4).T
        else:
            x, y, z, w = q.get('rotation', (0, 0, 0, 1)); s = q.get('scale', (1, 1, 1))
            L[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s
            L[:3, 3] = q.get('translation', (0, 0, 0))
        W = M @ L
        if 'mesh' in q:
            for p in j['meshes'][q['mesh']]['primitives']:
                P = arr(p['attributes']['POSITION']) @ W[:3, :3].T + W[:3, 3]; N = arr(p['attributes']['NORMAL']) @ np.linalg.inv(W[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
                out.append((j['materials'][p['material']]['name'], P, N, arr(p['indices']).reshape(-1, 3)))
        for c in q.get('children', ()): walk(c, W)
    for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    return out

def rays(n):
    k = np.arange(n) + .5; z = np.sqrt(1 - k / n); a = k * 2.399963; r = np.sqrt(1 - z * z); return np.stack([r * np.cos(a), r * np.sin(a), z], 1)
RAYS = rays(40)
def cone(n):
    n = np.asarray(n); t = np.cross(n, (1, 0, 0) if abs(n[0]) < .7 else (0, 1, 0)); t /= np.linalg.norm(t); return RAYS @ np.stack([t, np.cross(n, t), n])
head, blob = {}, []
for kind in ('golden', 'obsidian'):
    parts = load(f'public/models/vault/{kind}.glb'); V, F, at = [], [], 0
    for _, P, _, I in parts: V += P.tolist(); F += (I + at).tolist(); at += len(P)
    tree = BVHTree.FromPolygons(V, F); head[kind] = []
    for name, P, N, I in parts:
        if name != 'Armor': continue
        smooth = {}
        for p, n in zip(np.round(P, 3), N): smooth[tuple(p)] = smooth.get(tuple(p), 0) + n
        W = np.zeros((len(P), 2), 'u1'); memo = {}
        for i, (p, n) in enumerate(zip(P, N)):
            key = tuple(np.round(p, 3)) + tuple(np.round(n, 1))
            if key not in memo:
                m = smooth[tuple(np.round(p, 3))]; m = m / max(np.linalg.norm(m), 1e-6); m = m if np.dot(m, n) > .1 else n; o = Vector(p + m * .02); inner = Vector(p - m * .05)
                open_ = np.mean([1 if (d := tree.ray_cast(o, Vector(r), 1.6)[3]) is None else min(1, d / 1.6) ** .7 for r in cone(m)])
                edge = np.mean([1 if (d := tree.ray_cast(inner, Vector(r), .30)[3]) is None else d / .30 for r in cone(-m)])
                memo[key] = (open_, edge)
            W[i] = [int(255 * memo[key][0]), int(255 * (1 - memo[key][1]))]
        head[kind].append(len(P)); blob.append(W.tobytes())
    print(kind, len(head[kind]), sum(head[kind]), flush=True)
h = json.dumps(head).encode(); h += b' ' * (-len(h) % 4); open(f'{OUT}/guardians.dat', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blob))

N = 512
def blur(a, r): k = np.exp(-(np.fft.fftfreq(N)[:, None] ** 2 + np.fft.fftfreq(N)[None] ** 2) * 2 * (math.pi * r) ** 2); return np.real(np.fft.ifft2(np.fft.fft2(a) * k))
def save(h, line, name, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength; l = np.sqrt(gx * gx + gy * gy + 1)
    Image.fromarray((np.clip(np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, line], 2), 0, 1) * 255).astype('u1')).save(f'{OUT}/{name}.webp', quality=92, method=6)
# royal scrollwork: an ogee lattice, paired scrolls and a crown in every bay
K = 4; im = Image.new('L', (N * K, N * K)); d = ImageDraw.Draw(im); T = N * K
def path(pts, w):
    for ox in (-T, 0, T):
        for oy in (-T, 0, T):
            q = [(x * T + ox, y * T + oy) for x, y in pts]
            if max(p[0] for p in q) < -50 or min(p[0] for p in q) > T + 50 or max(p[1] for p in q) < -50 or min(p[1] for p in q) > T + 50: continue
            d.line(q, fill=255, width=int(w * T), joint='curve')
            for e in (q[0], q[-1]): d.ellipse([e[0] - w * T / 2, e[1] - w * T / 2, e[0] + w * T / 2, e[1] + w * T / 2], fill=255)
def spiral(x, y, r, a, turns, s, w): path([(x + s * r * (1 - .86 * t) * math.cos(a + t * turns * 6.283), y + r * (1 - .86 * t) * math.sin(a + t * turns * 6.283)) for t in np.linspace(0, 1, 70)], w)
def dot(x, y, r):
    for ox in (-1, 0, 1):
        for oy in (-1, 0, 1): d.ellipse([(x + ox - r) * T, (y + oy - r) * T, (x + ox + r) * T, (y + oy + r) * T], fill=255)
for cx, cy in ((0, 0), (.5, .5)):
    for s in (-1, 1):
        path([(cx + s * (.25 - .25 * math.cos(2 * math.pi * t)), cy - .5 + t) for t in np.linspace(0, 1, 90)], .012)
        spiral(cx + s * .135, cy + .10, .105, 1.6, 1.35, s, .013); spiral(cx + s * .125, cy - .15, .075, -1.4, 1.2, s, .011)
        path([(cx + s * (.02 + .10 * t), cy + .27 - .10 * t * t) for t in np.linspace(0, 1, 20)], .012)
    path([(cx - .055, cy + .02), (cx - .075, cy - .055), (cx - .03, cy - .02), (cx, cy - .075), (cx + .03, cy - .02), (cx + .075, cy - .055), (cx + .055, cy + .02), (cx - .055, cy + .02)], .012)
    dot(cx, cy + .30, .018); dot(cx, cy - .27, .016); dot(cx, cy - .105, .012)
line = np.asarray(im.resize((N, N), Image.LANCZOS), float) / 255
save(-blur(line, 1.6) + .12 * blur(RNG.normal(size=(N, N)), 5) * 5, line, 'engraved', 5.5)
# struck volcanic glass: flat chips meeting along bright cracks
n = 34; P = RNG.random((n, 2)); tilt = RNG.normal(0, 1, (n, 2)); y, x = np.mgrid[0:N, 0:N] / N; wob = blur(RNG.normal(size=(N, N)), 9); wob /= wob.std(); x = x + .010 * wob; y = y + .010 * np.roll(wob, 170, 0)
dx = (x[..., None] - P[:, 0] + .5) % 1 - .5; dy = (y[..., None] - P[:, 1] + .5) % 1 - .5; D = np.sqrt(dx ** 2 + dy ** 2); o = np.argsort(D, 2)[..., :2]
near = np.take_along_axis(D, o, 2); i = o[..., :1]; gap = near[..., 1] - near[..., 0]
flat = (np.take_along_axis(dx, i, 2) * tilt[i[..., 0]][..., :1] + np.take_along_axis(dy, i, 2) * tilt[i[..., 0]][..., 1:])[..., 0]
ripple = np.sin(near[..., 0] * 150) * .0016 * np.clip(near[..., 0] * 9, 0, 1)
save((flat + ripple) * N / 9 * .8 - .5 * np.exp(-(gap / .012) ** 2) * 2, np.exp(-(gap / .011) ** 2) * np.clip(.55 + .5 * wob, 0, 1), 'chipped', .55)
