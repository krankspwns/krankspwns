# Second half of island.py: unwrap, bake light and wear, scatter plants, export.
from PIL import Image
for m in bpy.data.materials:
    if 'Principled BSDF' in (m.node_tree.nodes if m.node_tree else {}): m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0
def join(objs, name, drop=lambda c, n: False):
    for o in objs:
        if any(drop(f.center, f.normal) for f in o.data.polygons):
            bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if drop(f.calc_center_median(), f.normal)], context='FACES'); bm.to_mesh(o.data); bm.free()
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name; return objs[0]
rest = [o for o in OBJ if o is not cliff and len(o.data.polygons)]
SET = {'still': (join(rest, 'still', lambda c, n: n.z < -.9 and c.z < .06 or c.z < -.75), int(os.environ.get('LM', 2048))), 'cliff': (join([cliff], 'cliff'), 512)}
for o, size in SET.values():
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; u = o.data.uv_layers.new(name='light'); o.data.uv_layers.active = u; u.active_render = False
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.2, island_margin=.0008 if size > 1024 else .004, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
print('UNWRAPPED', round(time.time() - T0), 's', flush=True)
def px(im): a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)[..., :3]
def bake(o, kind, size, spp, **k):
    im = bpy.data.images.new(kind, size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; o.data.uv_layers.active = o.data.uv_layers['light']
    for m in MATS.values(): n = m.node_tree.nodes; n['BAKE'].image = im; n.active = n['BAKE']
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; Cy.samples = spp; bpy.ops.object.bake(type=kind, margin=4, margin_type='EXTEND', **k); return im
exec(open(os.path.join(HERE, '../../last-train/cabin_bake.py')).read().split('def denoise(im):')[1].join(['def denoise(im):', '']).split('def tone')[0])
Cy.use_adaptive_sampling = False; RANGE = 5.
for g, (o, size) in SET.items():
    L = denoise(bake(o, 'DIFFUSE', size, SPP, pass_filter={'DIRECT', 'INDIRECT'})); x = np.clip(L / RANGE, 0, 1); x = np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
    np.save(f'{OUT}/{g}-light.npy', L.astype(np.float16)); Image.fromarray((x[::-1] * 255).astype('uint8')).save(f'{OUT}/{g}-light.webp', quality=90, method=6); print('LIGHT', g, float(L.mean()), round(time.time() - T0), 's', flush=True)
# Wear: red marks worn edges, green marks corners where dirt gathers, blue is a slow noise for moss, damp and stains.
for m in MATS.values():
    n, l = m.node_tree.nodes, m.node_tree.links; e = n.new('ShaderNodeEmission'); b = n.new('ShaderNodeBevel'); b.inputs[0].default_value = .035; b.samples = 6; ge = n.new('ShaderNodeNewGeometry'); d = n.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; k = n.new('ShaderNodeMapRange'); k.inputs[1].default_value = .995; k.inputs[2].default_value = .80
    ao = n.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .55; ao.samples = 8; c = n.new('ShaderNodeCombineColor'); l.new(b.outputs[0], d.inputs[0]); l.new(ge.outputs['Normal'], d.inputs[1]); l.new(d.outputs['Value'], k.inputs[0]); l.new(k.outputs[0], c.inputs[0]); l.new(ao.outputs['AO'], c.inputs[1]); tc = n.new('ShaderNodeTexCoord'); nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .55; nz.inputs['Detail'].default_value = 6; nz.inputs['Roughness'].default_value = .62; nr = n.new('ShaderNodeMapRange'); nr.inputs[1].default_value = .32; nr.inputs[2].default_value = .68; l.new(tc.outputs['Object'], nz.inputs['Vector']); l.new(nz.outputs[0], nr.inputs[0]); l.new(nr.outputs[0], c.inputs[2]); l.new(c.outputs[0], e.inputs[0]); l.new(e.outputs[0], n['Material Output'].inputs[0])
LEAF.hide_render = True; o, size = SET['still']; W = denoise(bake(o, 'EMIT', size, 10)); Image.fromarray((np.clip(W[::-1], 0, 1) * 255).astype('uint8')).save(f'{OUT}/still-wear.webp', quality=82, method=6); print('WEAR', round(time.time() - T0), 's', flush=True)
# ---------- scatter ----------
dg = bpy.context.evaluated_depsgraph_get(); dg.update(); hit = lambda p, d, far=60: S.ray_cast(dg, p, d, distance=far)
JIT = [Vector(RNG.normal(0, 1, 3)).normalized() for _ in range(14)]
def shade(p, n, leafy=False):       # sunlight and open sky, 0..1 each
    q = p + n * .03; s = sum(not hit(q + SUN * .22 + JIT[i] * .10, SUN)[0] for i in range(6)) / 6; up = [j if j.z > 0 else -j for j in JIT]; a = sum(not hit(q + j * .2, j, 3)[0] for j in up) / len(up); return s, a
SC = {}
def put(kind, p, n, size, spin, s): SC.setdefault(kind, []).append([p.x, p.z, -p.y, n.x, n.z, -n.y, size, spin, *s])
for p, o_n in leaf: put('blossom', p, o_n, RNG.uniform(.55, .92), RNG.uniform(0, 6.28), shade(p, o_n))
still = SET['still'][0]; names = [m.name for m in still.data.materials]
def ground(x, y, z=.95): ok, p, n, i, ob, _ = hit(Vector((x, y, z)), Vector((0, 0, -1)), 3); return (p, n, names[still.data.polygons[i].material_index]) if ok and ob.name == 'still' else (None, None, None)
c = 0
while c < 5200:
    a, r = RNG.uniform(0, tau), 11.2 * RNG.uniform() ** .5; x, y = r * cos(a), r * sin(a); p, n, m = ground(x, y); c += 1
    if m == 'turf': 
        d = mnoise.noise(Vector((x * .7, y * .7, 4))); far = not paved(x, y)
        if RNG.uniform() < (.95 if far else .5) and d > -.35: put('grass', p - Vector((0, 0, .02)), Vector((0, 0, 1)), RNG.uniform(.55, 1.0) * (1.15 + d if far else .55), RNG.uniform(0, 6.28), shade(p, Vector((0, 0, 1))))
for _ in range(900):
    a, r = RNG.uniform(0, tau), 11 * RNG.uniform() ** .5; x, y = r * cos(a), r * sin(a); p, n, m = ground(x, y)
    if m == 'turf' and not paved(x, y) and (math.hypot(x + 6.1, y - 1.2) < 2.4 or abs(r - R0) < .9 or r > 9.9 or math.hypot(x - 7.5, y) < 1.7) and RNG.uniform() < .42: put('fern', p, Vector((0, 0, 1)), RNG.uniform(.45, .85), RNG.uniform(0, 6.28), shade(p, Vector((0, 0, 1))))
    if m == 'turf' and not paved(x, y) and RNG.uniform() < .30: put('flower', p, Vector((0, 0, 1)), RNG.uniform(.7, 1.2), RNG.uniform(0, 6.28), shade(p, Vector((0, 0, 1))))
for _ in range(1300):       # fallen petals, thick under the tree
    a, r = RNG.uniform(0, tau), abs(RNG.normal(0, 4.2)); x, y = -5.2 + r * cos(a), .6 + r * sin(a)
    if math.hypot(x, y) > 11: continue
    p, n, m = ground(x, y, 1.9)
    if p and n.z > .7: put('petal', p + n * .012, n, RNG.uniform(.06, .11), RNG.uniform(0, 6.28), shade(p, n))
def vine(p, out, length, spread=.16):
    side = Vector((-out.y, out.x, 0)); q = Vector(p); t = 0
    while t < length:
        q = q + Vector((0, 0, -.13)) + side * RNG.normal(0, .055); t += .13; ok, h, n, *_ = hit(q + out * .6, -out, 1.0)
        for _ in range(2 if t < length * .6 else 1): z = (h + n * .05 if ok else q) + side * RNG.normal(0, spread * (1 - .6 * t / length)) + Vector((0, 0, RNG.normal(0, .05))); nn_ = ((n if ok else out) + Vector((0, 0, .5)) + Vector(RNG.normal(0, .25, 3))).normalized(); put('ivy', z, nn_, RNG.uniform(.24, .42), RNG.uniform(0, 6.28), shade(z + nn_ * .1, nn_))
def polar(a, r, z): a = radians(a); return Vector((r * cos(a), r * sin(a), z)), Vector((-cos(a), -sin(a), 0))
for a in (28, 31, 39, 41, 46, 64, 67, 69, 111, 113, 117, 134, 137, 143, 146, 150, 153): p, o_n = polar(a, R0 - .1, PLAT + .10); vine(p, o_n, RNG.uniform(.5, 1.2))
for x, L in ((-2.7, 3.4), (-2.45, 2.2), (-2.15, 1.3), (-1.75, .9), (2.55, 1.5), (2.72, 2.6), (.9, .7)): vine((x, 9.45, 6.55), Vector((0, -1, 0)), L)
for a, L in ((50, 1.6), (52, .9), (63, 2.3), (66, 1.2), (116, 1.9), (119, .8), (129, 1.5), (132, 2.4)): p, o_n = polar(a, CR - .42, PLAT + 4.9); vine(p, o_n, L)
data = b''; info = {}
for k, v in SC.items(): a = np.array(v, np.float32); info[k] = [len(data) // 4, len(a)]; data += a.tobytes()
open(f'{OUT}/plants.bin', 'wb').write(data); json.dump(dict(plants=info, solid=[[round(x, 3), round(-y, 3), round(r, 3)] for x, y, r in solid], falls=[[round(v, 3) for v in (f[0], f[2], -f[1], f[3], f[5], -f[4])] for f in FALLS], range=RANGE, sun=[SUN.x, SUN.z, -SUN.y]), open(f'{OUT}/island.json', 'w')); print('PLANTS', info, flush=True)
# ---------- export ----------
bpy.ops.object.select_all(action='DESELECT')
for o, _ in SET.values(): o.select_set(True); o.data.color_attributes.active_color = o.data.color_attributes['Color']
bpy.ops.export_scene.gltf(filepath=f'{OUT}/raw.glb', export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
import struct
raw = open(f'{OUT}/raw.glb', 'rb').read(); n = struct.unpack_from('<I', raw, 12)[0]; g = json.loads(raw[20:20 + n]); D = raw[20 + n + 8:]; out = bytearray(); views, accs = [], []
def read(i): a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; x = np.frombuffer(D, t, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c); return x.astype(np.float32) / np.iinfo(t).max if a.get('normalized') else x
def wr(arr, ct, ty, target, norm=False, **k):
    while len(out) % 4: out.append(0)
    stride = arr.itemsize * arr.shape[1]; views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': arr.nbytes, 'target': target, **({'byteStride': stride} if target == 34962 else {})}); out.extend(arr.tobytes()); accs.append({'bufferView': len(views) - 1, 'componentType': ct, 'type': ty, 'count': len(arr), **({'normalized': True} if norm else {}), **k}); return len(accs) - 1
tri = 0
for me in g['meshes']:
    for p in me['primitives']:
        at_ = p['attributes']; P = read(at_['POSITION']); N_ = read(at_['NORMAL']); U = read(at_['TEXCOORD_0']); V = read(at_['TEXCOORD_1']); K = read(next(at_[k] for k in at_ if k.startswith('COLOR'))); I = read(p['indices']); assert np.abs(U).max() < 16, np.abs(U).max(); b = np.zeros((len(P), 4), np.int8); b[:, :3] = np.round(N_ * 127); q = np.full((len(P), 4), 255, np.uint8); q[:, :3] = np.round(np.clip(K[:, :3], 0, 1) ** .5 * 255); tri += len(I) // 3
        p['attributes'] = {'POSITION': wr(P, 5126, 'VEC3', 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': wr(b, 5120, 'VEC3', 34962, True), 'TEXCOORD_0': wr(np.round(U / 16 * 32767).astype(np.int16), 5122, 'VEC2', 34962, True), 'TEXCOORD_1': wr(np.round(np.clip(V, 0, 1) * 65535).astype(np.uint16), 5123, 'VEC2', 34962, True), 'COLOR_0': wr(q, 5121, 'VEC4', 34962, True)}; p['indices'] = wr(I.astype(np.uint32 if len(P) > 65535 else np.uint16), 5125 if len(P) > 65535 else 5123, 'SCALAR', 34963)
while len(out) % 4: out.append(0)
g.update(bufferViews=views, accessors=accs, buffers=[{'byteLength': len(out)}], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization']); j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
open(f'{OUT}/island.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(out)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(out), b'BIN\0') + out)
for f in ('raw.glb', '_n.exr', '_d.exr'): os.path.exists(f'{OUT}/{f}') and os.remove(f'{OUT}/{f}')
print('DONE', tri, 'triangles', round(time.time() - T0), 's')
