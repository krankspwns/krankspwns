# The rock under the HD map, and the sky islands' rock in the painted sky.
# python rocks.py DIR     swaps new cliffs into the baked *.bin files in DIR (run after map.py; no re-bake needed)
# Needs only numpy: blocks come from stretched cells, so it takes seconds.
import gzip, json, struct, sys
import numpy as np
TAU = 2 * np.pi
def lattice(q, seed):       # one random triple per whole-number cell
    h = (q[..., 0] * 73856093 ^ q[..., 1] * 19349663 ^ q[..., 2] * 83492791 ^ seed * 2654435) & 0xffffffff
    out = []
    for k in (0x9e3779b1, 0x85ebca6b, 0xc2b2ae35): x = (h * k) & 0xffffffff; x ^= x >> 15; x = (x * 0x2c1b3c6d) & 0xffffffff; x ^= x >> 12; out.append((x & 0xffff) / 65535.)
    return np.stack(out, -1)
def cells(p, seed):         # nearest block, how far its edge is, and its own random numbers
    b = np.floor(p).astype(np.int64); best = np.full(p.shape[:-1], 9.); second = best.copy(); who = np.zeros(p.shape)
    for d in np.stack(np.meshgrid(*[(-1, 0, 1)] * 3, indexing='ij'), -1).reshape(-1, 3):
        q = b + d; r = lattice(q, seed); f = np.linalg.norm(q + r - p, axis=-1); near = f < best
        second = np.where(near, best, np.minimum(second, f)); who = np.where(near[..., None], lattice(q, seed + 77), who); best = np.where(near, f, best)
    return second - best, who
def smooth(p, seed):        # plain value noise, -1..1
    b = np.floor(p).astype(np.int64); f = p - b; f = f * f * (3 - 2 * f); o = 0
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1): o = o + lattice(b + (i, j, k), seed)[..., 0] * (f[..., 0] if i else 1 - f[..., 0]) * (f[..., 1] if j else 1 - f[..., 1]) * (f[..., 2] if k else 1 - f[..., 2])
    return o * 2 - 1
def rock(R, depth, seed, top, colour, n, rows, block, tight=True):
    """z up, centred on 0,0. Returns per-corner position, normal, box uv, crack depth and colour."""
    a = np.arange(n) * TAU / n; t = np.linspace(0, 1, rows) ** 1.12; T, A = np.meshgrid(t, a, indexing='ij'); ca, sa = np.cos(A), np.sin(A)
    prof = np.interp(T, (0, .04, .13, .26, .42, .60, .80, 1), (1, 1.02, .99, .90, .76, .55, .31, .03)); free = np.clip((T - .015) / .08, 0, 1)
    z = top - depth * T; p = np.stack([ca * R * (.35 + .65 * prof), sa * R * (.35 + .65 * prof), z * .42], -1) / block
    e1, w1 = cells(p, seed); e2, w2 = cells(p * 2.3 + 5, seed + 9); soft = smooth(p * .55, seed + 3)
    crack = np.clip(1 - e1 / .16, 0, 1); fine = np.clip(1 - e2 / .13, 0, 1)
    ledge = z / (block * .62) + w1[..., 1] * .8; ledge = (ledge - np.floor(ledge)) ** 2          # each layer juts out over the one below
    push = block * (.62 * (w1[..., 0] - .45) + .20 * (w2[..., 0] - .5) + .24 * (ledge - .4) - .34 * crack - .10 * fine) + R * .06 * soft
    r = np.maximum(R * prof + push * free * np.clip(prof * 2.2, .12, 1), .02 * R)
    r = np.minimum(r, R * (1 - .035 * np.clip(T / .03, 0, 1) if tight else 1.2))          # the waterfalls hang just outside the rim
    hang = np.where(w1[..., 2] > .62, (w1[..., 2] - .62) * 1.15, -.10 * w1[..., 2]) * np.clip((T - .22) / .3, 0, 1) * (1 - T * .35)
    z = z - depth * hang * (1 - .6 * crack); P = np.stack([r * ca, r * sa, z], -1)
    shade = (1 - .62 * crack) * (1 - .28 * fine) * (.80 + .34 * w1[..., 1]) * (.90 + .22 * ledge) * (1 - .30 * T)
    C = np.clip(np.asarray(colour)[None, None] * shade[..., None] * (1 + (w1[..., 2:3] - .5) * np.array((.16, 0, -.14))), 0, 1)
    i, k = np.meshgrid(np.arange(rows - 1), np.arange(n), indexing='ij'); i, k, k1 = i.ravel(), k.ravel(), (k.ravel() + 1) % n
    I = np.concatenate([np.stack([i * n + k, (i + 1) * n + k, (i + 1) * n + k1], 1), np.stack([i * n + k, (i + 1) * n + k1, i * n + k1], 1)]); P, C, K = P.reshape(-1, 3), C.reshape(-1, 3), crack.ravel()
    F = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); area = np.linalg.norm(F, axis=1); keep = area > 1e-7; I, F = I[keep], F[keep] / area[keep, None]
    V = np.zeros_like(P)
    for c in range(3): np.add.at(V, I[:, c], F)
    V /= np.maximum(np.linalg.norm(V, axis=1), 1e-9)[:, None]; N = V[I] * .35 + F[:, None] * .65; N /= np.linalg.norm(N, axis=-1, keepdims=True)
    big = np.abs(F).argmax(1); U = np.stack([np.where(big == 0, P[I][..., 1].T, P[I][..., 0].T).T, np.where(big == 2, P[I][..., 1].T, P[I][..., 2].T).T], -1) * .30
    U -= np.floor(U.min(1, keepdims=True)); return P[I].reshape(-1, 3), N.reshape(-1, 3), U.reshape(-1, 2), K[I].ravel(), C[I].reshape(-1, 3)
def linear(c): return ((np.array([c >> 16, c >> 8 & 255, c & 255]) / 255.) + .0) ** 2.2
COLOURS = {'court': 0xaaa19c, 'verdant': 0xa09c8c, 'astral': 0x9d90ac, 'glacier': 0x8ba4c4, 'inferno': 0x665560}
def cliffs(area):           # world space, z up
    c = linear(COLOURS[area])
    if area == 'court': return [rock(33.0, 27, 3, -.42, c, 230, 30, 4.6)]
    a, b = rock(11.9, 17, 21, -.42, c, 110, 22, 2.7), rock(8.8, 13, 43, -.5, c, 84, 18, 2.4); b[0][:, 1] += 12.16
    q = -3 * np.pi / 4; turn = np.array(((np.cos(q), -np.sin(q), 0), (np.sin(q), np.cos(q), 0), (0, 0, 1))); return [(p @ turn.T + (31, -31, 0), n @ turn.T, *rest) for p, n, *rest in (a, b)]
def swap(folder, area):
    raw = gzip.decompress(open(f'{folder}/{area}.bin', 'rb').read()); size = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4 + size]); old = raw[4 + size:]; blob = bytearray()
    def move(at, n): spot = len(blob); blob.extend(old[at:at + n]); return spot
    def column(a):
        a = np.asarray(a); w = a.dtype.itemsize; d = np.diff(a.astype(np.int64), axis=0, prepend=np.zeros((1, a.shape[1]), np.int64)); u = (d & (256 ** w - 1)).astype(f'<u{w}').T; spot = len(blob)
        blob.extend(u.tobytes() if w == 1 else np.ascontiguousarray(u).view(np.uint8).reshape(-1, w).T.tobytes()); return spot
    for k, (n, q, b) in head['plants'].items(): head['plants'][k] = [n, move(q, n * 12), move(b, n * 8)]
    head['meshes'] = [[m[0], m[1], m[2], move(m[3], m[1] * 14), move(m[4], m[1] * 6), move(m[5], m[2] * 4)] for m in head['meshes'] if m[0] != 'cliff']
    P, N, U, K, C = (np.concatenate(x) for x in zip(*cliffs(area))); flip = np.array((1, 1, -1)); A = np.zeros((len(P), 13), np.int64)
    A[:, :3] = np.round(P[:, [0, 2, 1]] * flip * 512); A[:, 3:5] = np.round(np.clip(U / 16, -1, 1) * 32767); A[:, 5] = np.round(K * 65535) - 32768
    A[:, 7:10] = np.round(N[:, [0, 2, 1]] * flip * 127) + 128; A[:, 10:13] = np.round(np.sqrt(C) * 255)
    un, first, inv = np.unique(A, axis=0, return_index=True, return_inverse=True); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); idx = rank[inv.ravel()].astype(np.uint32).reshape(-1, 1); B = un[order]
    head['meshes'].append(['cliff', len(B), len(idx), column(B[:, :7].astype(np.int16)), column(B[:, 7:].astype(np.uint8)), column(idx)])
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); out = gzip.compress(struct.pack('<I', len(j)) + j + bytes(blob), 9, mtime=0); open(f'{folder}/{area}.bin', 'wb').write(out)
    print(area, len(idx) // 3, 'rock triangles', len(out) // 1024, 'KB')
if __name__ == '__main__':
    for area in COLOURS: swap(sys.argv[1], area)
