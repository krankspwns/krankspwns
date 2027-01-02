#!/usr/bin/env python3
# Converts the web version's baked Last Train rooms (public/models/last-train) for the Unity player.
# Each GLB becomes a gzip .bytes mesh file in Unity's left-handed space (z mirrored, winding reversed,
# v flipped), each RGB atlas a JPEG and each painted pass layer a PNG. --check compares instead of writing.
import gzip, io, json, struct, sys, os, hashlib
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
SRC = os.path.join(ROOT, 'public/models/last-train')
OUT = os.path.join(ROOT, 'prototypes/last-train/Native/Resources/TrainSets')
SETS = ['station', 'hall', 'cabin', 'inner', 'lounge', 'exit']
PASS = ['sky', 'far', 'wood', 'trees', 'snow']
SIZES = {5120: ('b', 1, 127.0), 5121: ('B', 1, 255.0), 5122: ('h', 2, 32767.0), 5123: ('H', 2, 65535.0), 5125: ('I', 4, None), 5126: ('f', 4, None)}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read(j, binary, index):
    acc = j['accessors'][index]
    view = j['bufferViews'][acc['bufferView']]
    fmt, size, scale = SIZES[acc['componentType']]
    width = WIDTH[acc['type']]
    stride = view.get('byteStride', size * width)
    base = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    out = []
    for i in range(acc['count']):
        row = struct.unpack_from('<' + fmt * width, binary, base + i * stride)
        if acc.get('normalized') and scale:
            row = tuple(max(v / scale, -1.0) for v in row)
        out.append(row)
    return out


def text(s):
    b = s.encode('utf-8')
    return struct.pack('<B', len(b)) + b


def convert(name):
    data = open(os.path.join(SRC, name + '.glb'), 'rb').read()
    magic, _, _ = struct.unpack_from('<III', data, 0)
    assert magic == 0x46546C67
    length = struct.unpack_from('<I', data, 12)[0]
    j = json.loads(data[20:20 + length])
    binary = data[20 + length + 8:]
    nodes = [n for n in j['nodes'] if 'mesh' in n]
    out = io.BytesIO()
    out.write(b'LTS1' + struct.pack('<H', len(nodes)))
    summary = []
    for node in nodes:
        assert 'rotation' not in node and 'scale' not in node and 'matrix' not in node, node.get('name')
        t = node.get('translation', [0, 0, 0])
        mesh = j['meshes'][node['mesh']]
        out.write(text(node.get('name', '')) + struct.pack('<3f', t[0], t[1], -t[2]) + struct.pack('<H', len(mesh['primitives'])))
        for p in mesh['primitives']:
            assert p.get('mode', 4) == 4
            material = j['materials'][p['material']]['name']
            pos = read(j, binary, p['attributes']['POSITION'])
            nor = read(j, binary, p['attributes']['NORMAL']) if 'NORMAL' in p['attributes'] else [(0.0, 1.0, 0.0)] * len(pos)
            uv = read(j, binary, p['attributes']['TEXCOORD_0'])
            idx = [i[0] for i in read(j, binary, p['indices'])] if 'indices' in p else list(range(len(pos)))
            out.write(text(material) + struct.pack('<I', len(pos)))
            out.write(b''.join(struct.pack('<3f', x, y, -z) for x, y, z in pos))
            out.write(b''.join(struct.pack('<3b', *(max(-127, min(127, round(c * 127))) for c in (x, y, -z))) for x, y, z in nor))
            out.write(b''.join(struct.pack('<2f', u, 1.0 - v) for u, v in uv))
            tris = []
            for k in range(0, len(idx), 3):
                tris += [idx[k], idx[k + 2], idx[k + 1]]
            out.write(struct.pack('<I', len(tris)) + struct.pack('<%dI' % len(tris), *tris))
            summary.append((node.get('name'), material, len(pos), len(tris) // 3))
    return gzip.compress(out.getvalue(), mtime=0), summary, j


def image(src, rgb):
    im = Image.open(src)
    b = io.BytesIO()
    if rgb:
        im.convert('RGB').save(b, 'JPEG', quality=90, optimize=True)
    else:
        im.convert('RGBA').save(b, 'PNG', optimize=True)
    return b.getvalue()


def main():
    check = '--check' in sys.argv
    files = {}
    atlases = {}
    for name in SETS:
        blob, summary, j = convert(name)
        files[name + '.bytes'] = blob
        parts = json.load(open(os.path.join(SRC, name + '.json')))
        # Same mirroring as the meshes, so pivots, slides and turn axes stay in Unity space.
        for info in parts.values():
            info['pivot'][2] = -info['pivot'][2]
            info['slide'][2] = -info['slide'][2]
            if isinstance(info['turn'], list):
                axis, angle = info['turn']
                info['turn'] = [[-axis[0], -axis[1], axis[2]], angle]
        files[name + '-parts.json'] = json.dumps(parts, sort_keys=True).encode()
        names = sorted({m['name'].split('-')[0] for m in j['materials']})
        atlases[name] = names
        for atlas in names:
            files[name + '-' + atlas + '.jpg'] = image(os.path.join(SRC, name + '-' + atlas + '.webp'), True)
        print(name, sum(s[2] for s in summary), 'vertices', sum(s[3] for s in summary), 'triangles', 'atlases', names)
    for layer in PASS:
        rgb = layer in ('sky', 'snow')
        files['pass-' + layer + ('.jpg' if rgb else '.png')] = image(os.path.join(SRC, 'pass-' + layer + '.webp'), rgb)
    files['atlases.json'] = json.dumps(atlases, sort_keys=True).encode()
    bad = []
    for f, blob in sorted(files.items()):
        path = os.path.join(OUT, f)
        if check:
            # Images are re-encoded, so only the meshes and part tables must match byte for byte.
            if not os.path.exists(path) or (not f.endswith(('.jpg', '.png')) and open(path, 'rb').read() != blob):
                bad.append(f)
        else:
            os.makedirs(OUT, exist_ok=True)
            open(path, 'wb').write(blob)
    if check:
        extra = set(os.listdir(OUT)) - set(files) if os.path.isdir(OUT) else set()
        if bad or extra:
            print('Stale train sets:', bad, sorted(extra))
            sys.exit(1)
        print('Train sets match the web models')


main()
