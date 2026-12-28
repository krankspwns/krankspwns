# Shrink a baked room: byte normals (none where nothing reflects) and short texture coordinates.
# python pack.py room.glb
import json, struct, sys
import numpy as np
def pack(path):
    raw = open(path, 'rb').read(); n = struct.unpack_from('<I', raw, 12)[0]; g = json.loads(raw[20:20 + n]); data = raw[20 + n + 8:]
    out = bytearray(); views, accs = [], []
    def read(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return a, np.frombuffer(data, t, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    def put(arr, meta, target, stride=None):
        while len(out) % 4: out.append(0)
        views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': arr.nbytes, 'target': target, **({'byteStride': stride} if stride else {})}); out.extend(arr.tobytes())
        accs.append({**meta, 'bufferView': len(views) - 1, 'count': len(arr)}); return len(accs) - 1
    for m in g['meshes']:
        for p in m['primitives']:
            kind = g['materials'][p['material']]['name'].split('-')[-1]; at = p['attributes']; keep = {}
            a, pos = read(at['POSITION']); keep['POSITION'] = put(pos, {'componentType': 5126, 'type': 'VEC3', 'min': a['min'], 'max': a['max']}, 34962)
            if kind in ('gloss', 'brass'):
                _, v = read(at['NORMAL']); b = np.zeros((len(v), 4), np.int8); b[:, :3] = np.round(v * 127); keep['NORMAL'] = put(b, {'componentType': 5120, 'type': 'VEC3', 'normalized': True}, 34962, 4)
            _, v = read(at['TEXCOORD_0']); keep['TEXCOORD_0'] = put(np.round(np.clip(v, 0, 1) * 65535).astype(np.uint16), {'componentType': 5123, 'type': 'VEC2', 'normalized': True}, 34962)
            _, v = read(p['indices']); big = v.max() > 65534; p['indices'] = put(v.astype(np.uint32 if big else np.uint16), {'componentType': 5125 if big else 5123, 'type': 'SCALAR'}, 34963); p['attributes'] = keep
    while len(out) % 4: out.append(0)
    g['bufferViews'] = views; g['accessors'] = accs; g['buffers'] = [{'byteLength': len(out)}]; g.pop('images', None); g.pop('textures', None); g.pop('samplers', None)
    g['extensionsUsed'] = ['KHR_mesh_quantization']; g['extensionsRequired'] = ['KHR_mesh_quantization']
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(out)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(out), b'BIN\0') + out)
if __name__ == '__main__':
    for f in sys.argv[1:]: pack(f)
