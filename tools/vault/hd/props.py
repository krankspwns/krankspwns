# python props.py OUT      shade and wear for chests, crates and carried gear on the HD map
#   OUT/props.dat          per vertex of public/models/vault/{arsenal,treasure}.glb: how sheltered it is, how sharp an edge it sits on. Zero is plain.
import bpy, json, re, struct, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
OUT = sys.argv[1]
def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); data = b[28 + n:]; out = []
    def arr(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}[a['componentType']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        size = np.dtype(t).itemsize * c; step = v.get('byteStride', size); at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.ndarray((a['count'], c), '<' + t, data, at, (step, np.dtype(t).itemsize)).copy()
    def walk(i, M):
        q = j['nodes'][i]; L = np.eye(4); x, y, z, w = q.get('rotation', (0, 0, 0, 1)); s = q.get('scale', (1, 1, 1))
        L[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s
        L[:3, 3] = q.get('translation', (0, 0, 0)); W = M @ L
        if 'mesh' in q:
            assert len(j['meshes'][q['mesh']]['primitives']) == 1; p = j['meshes'][q['mesh']]['primitives'][0]
            P = arr(p['attributes']['POSITION']) @ W[:3, :3].T + W[:3, 3]; N = arr(p['attributes']['NORMAL']) @ np.linalg.inv(W[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
            out.append((q['name'].split()[0], P, N, arr(p['indices']).reshape(-1, 3)))
        for c in q.get('children', ()): walk(c, W)
    for r in j['scenes'][0]['nodes']: walk(r, np.eye(4))
    return out
k = np.arange(48) + .5; z = np.sqrt(1 - k / 48); a = k * 2.399963; r = np.sqrt(1 - z * z); RAYS = np.stack([r * np.cos(a), r * np.sin(a), z], 1)
def cone(n):
    t = np.cross(n, (1, 0, 0) if abs(n[0]) < .7 else (0, 1, 0)); t /= np.linalg.norm(t); return RAYS @ np.stack([t, np.cross(n, t), n])
head, blob = {}, []
for file in ('arsenal', 'treasure'):
    parts = load(f'public/models/vault/{file}.glb')
    for name, P, N, I in parts:
        if name == 'Crown': continue
        # Joints share the weapon's origin, so its other pieces cast shade too.
        kin = [q for q in parts if q[0] == name or file == 'arsenal' and re.match('[a-z]*', q[0])[0] and re.match('[a-z]*', q[0])[0] == re.match('[a-z]*', name)[0]]
        V, F, at = [], [], 0
        for _, p, _, i in kin: V += p.tolist(); F += (i + at).tolist(); at += len(p)
        tree = BVHTree.FromPolygons(V, F); size = np.ptp(P, 0).max(); far = size * .34; thin = size * .055; smooth = {}; memo = {}; W = np.zeros((len(P), 2), 'u1')
        for p, n in zip(np.round(P, 4), N): smooth[tuple(p)] = smooth.get(tuple(p), 0) + n
        for i, (p, n) in enumerate(zip(P, N)):
            key = tuple(np.round(p, 4)) + tuple(np.round(n, 1))
            if key not in memo:
                m = smooth[tuple(np.round(p, 4))]; m = m / max(np.linalg.norm(m), 1e-6); m = m if np.dot(m, n) > .1 else n; o = Vector(p + m * size * .004); inner = Vector(p - m * size * .009)
                shut = np.mean([0 if (d := tree.ray_cast(o, Vector(q), far)[3]) is None else 1 - (d / far) ** .7 for q in cone(m)])
                edge = 1 - np.mean([1 if (d := tree.ray_cast(inner, Vector(q), thin)[3]) is None else d / thin for q in cone(-m)])
                memo[key] = (int(255 * shut), int(255 * edge))
            W[i] = memo[key]
        head[name] = len(P); blob.append(W.tobytes()); print(name, len(P), W.mean(0).round(), flush=True)
h = json.dumps(head).encode(); h += b' ' * (-len(h) % 4); open(f'{OUT}/props.dat', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blob))
