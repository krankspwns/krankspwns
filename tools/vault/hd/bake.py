# Second half of map.py: unwrap, bake sun and sky apart, scatter plants, export.
# Sun and sky stay separate so the game can still move from afternoon to dusk, and a garden can
# be dealt to any corner: its sun is baked for all four.
from PIL import Image
import struct
CORNERS = [SUN] if COURT else [Matrix.Rotation(i * pi / 2, 3, 'Z') @ SUN for i in range(4)]
# things that throw shade but are drawn by the game
bpy.ops.import_scene.gltf(filepath=os.path.join(HD, '../../../public/models/vault/kingdom.glb')); new_ = list(bpy.context.selected_objects)
want = {'vault': ('nothing',), 'court': ('Treasury', 'Balconies', 'Vault gardens'), 'verdant': ('Emerald arch', 'Palm fans'), 'astral': ('Orrery', 'Amethyst', 'Astral core'), 'glacier': ('Frozen gate', 'Fir boughs', 'Glacier'), 'inferno': ('Foundry', 'Sunbreaker')}['vault' if MARK else AREA]
mark = bpy.data.objects.new('mark', None); COL.objects.link(mark); PROP = []
grey = bpy.data.materials.new('grey')
for o in new_:
    q = o
    while q.parent and not q.name.startswith(want): q = q.parent
    if o.type == 'MESH' and q.name.startswith(want): o.data.materials.clear(); o.data.materials.append(grey); PROP.append(o)
    elif o.type == 'MESH': o.hide_render = True
for o in new_:
    if not o.parent: o.parent = mark
if COURT: mark.location = (0, 34.5, 2.15)
else: mark.location = (G + 7.9, -G - 7.9, 1.6); mark.rotation_euler.z = -3 * pi / 4
if CROWNS:
    lm = bpy.data.materials.new('leaf'); lm.use_nodes = True; nn, ll = lm.node_tree.nodes, lm.node_tree.links; nn.clear(); o_ = nn.new('ShaderNodeOutputMaterial'); mx = nn.new('ShaderNodeMixShader'); d_ = nn.new('ShaderNodeBsdfDiffuse'); t_ = nn.new('ShaderNodeBsdfTranslucent'); lc = {'astral': (.95, .42, .58, 1), 'inferno': (.8, .2, .08, 1)}.get(AREA, (.3, .5, .14, 1)); d_.inputs[0].default_value = t_.inputs[0].default_value = lc; ll.new(d_.outputs[0], mx.inputs[1]); ll.new(t_.outputs[0], mx.inputs[2]); ll.new(mx.outputs[0], o_.inputs[0])
    bm = bmesh.new()
    for p, o, s in CROWNS:
        for _ in range(4): q = p + Vector(RNG.normal(0, .15 * s, 3)); u = Vector(RNG.normal(0, 1, 3)).normalized(); v = u.cross(o).normalized() if abs(u.dot(o)) < .95 else Vector((0, 0, 1)); w = .10 * s; bm.faces.new([bm.verts.new(q + (u * a + v * b) * w) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    me = bpy.data.meshes.new('leaves'); bm.to_mesh(me); bm.free(); me.materials.append(lm); LEAF = bpy.data.objects.new('leaves', me); COL.objects.link(LEAF)
su = bpy.data.lights.new('sun', 'SUN'); su.energy = pi; su.angle = .012; so = bpy.data.objects.new('sun', su); COL.objects.link(so)
w = S.world = bpy.data.worlds.new('w'); w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1)
S.render.engine = 'CYCLES'; Cy = S.cycles; Cy.device = 'CPU'; Cy.samples = SPP; Cy.use_denoising = True; Cy.max_bounces = 3; Cy.diffuse_bounces = 2
def light(sun, sky): su.energy = pi if sun is not None else 0; bg.inputs[1].default_value = sky; so.rotation_euler = (sun or SUN).to_track_quat('Z', 'Y').to_euler()
if MODE == 'preview':
    light(SUN, .35); S.render.resolution_x, S.render.resolution_y = 844, 390; S.view_settings.view_transform = 'AgX'; cd = bpy.data.cameras.new('c'); cd.sensor_fit = 'VERTICAL'; cd.angle = radians(66); co = bpy.data.objects.new('c', cd); COL.objects.link(co); S.camera = co
    C2 = lambda x, y, z: M[0] @ Vector((x, y, z))
    if AREA == 'vault': C2 = lambda x, y, z: Vector((x, y, z))
    views = (((0, -17, 3.4), (0, 0, 4.6)), ((8, -11, 1.6), (0, 0, 4)), ((-3, -8, 6), (3, 0, 5.5))) if MARK else (((0, 3, 6.5), (0, 34.5, 9.6)), ((-14, 14, 6), (-9, 36, 8)), ((4, 20, 9), (-2, 34.5, 10.6)), ((9, 24, 3.6), (14, 33, 6))) if AREA == 'vault' else (((3, -13, 2.2), (0, 20, 3)), ((14, -14, 1.8), (30, -30, 2)), ((0, 0, 45), (0, .1, 0))) if COURT else (((1.5, -13, 2), (0, 10, 2)), ((-7, 3, 1.8), (8, -4, 1.6)), ((0, -20, 24), (0, 4, 0)))
    for i, (p, t) in enumerate(views): co.location = p = C2(*p); co.rotation_euler = (C2(*t) - p).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = f'{OUT}/pre-{FILE}{i}.png'; bpy.ops.render.render(write_still=True)
    print('PREVIEW', round(time.time() - T0), 's'); sys.exit()
SIZE = int(os.environ.get('LM', 2048))
for m in bpy.data.materials:
    if m.node_tree and 'Principled BSDF' in m.node_tree.nodes: m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0
def trim(o):     # drop faces nobody can see
    z = [(o.matrix_world @ v.co).z for v in o.data.vertices]; flat = max(z) < .07 and min(z) > -.3; bm = bmesh.new(); bm.from_mesh(o.data)
    dead = [f for f in bm.faces if f.normal.z < -.9 and f.calc_center_median().z < .7 or flat and f.normal.z < .3]; bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(o.data); bm.free()
def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name; return objs[0]
rest = [o for o in OBJ if o not in cliff]
for o in rest: trim(o)
rest = [o for o in rest if len(o.data.polygons)]; shards = [o for o in rest if o.data.materials[0].name.endswith('crystal')]; still = join([o for o in rest if o not in shards], 'still'); shards = join(shards, 'shards'); cliff = join(cliff, 'cliff') if cliff else None
bpy.ops.object.select_all(action='DESELECT'); still.select_set(True); bpy.context.view_layer.objects.active = still; u = still.data.uv_layers.new(name='light'); still.data.uv_layers.active = u
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.2, island_margin=.0007, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
print('UNWRAPPED', AREA, len(still.data.polygons), round(time.time() - T0), 's', flush=True)
def px(im): a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)[..., :3]
def bake(o, kind, size, spp, **k):
    im = bpy.data.images.new(kind, size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; o.data.uv_layers.active = o.data.uv_layers['light']
    for m in MATS.values(): n = m.node_tree.nodes; n['BAKE'].image = im; n.active = n['BAKE']
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; Cy.samples = spp; bpy.ops.object.bake(type=kind, margin=4, margin_type='EXTEND', **k); return im
exec(open(os.path.join(HD, '../../last-train/cabin_bake.py')).read().split('def denoise(im):')[1].join(['def denoise(im):', '']).split('def tone')[0].replace('/_n', f'/_n{FILE}').replace('/_d', f'/_d{FILE}'))
Cy.use_adaptive_sampling = False; ch = lambda im: np.clip(denoise(im).mean(-1), 0, 1) ** .5
WHITE = np.ones(3); light(None, 1.); sky_ = ch(bake(still, 'DIFFUSE', SIZE, SPP, pass_filter={'DIRECT', 'INDIRECT'})); print('SKY', AREA, float(sky_.mean()), round(time.time() - T0), 's', flush=True)
suns = []
for s in CORNERS: light(s, 0.); suns.append(ch(bake(still, 'DIFFUSE', SIZE, max(4, SPP // 3), pass_filter={'DIRECT'}))); print('SUN', AREA, float(suns[-1].mean()), round(time.time() - T0), 's', flush=True)
for m in MATS.values():
    n, l = m.node_tree.nodes, m.node_tree.links; e = n.new('ShaderNodeEmission'); b = n.new('ShaderNodeBevel'); b.inputs[0].default_value = .04; b.samples = 6; ge = n.new('ShaderNodeNewGeometry'); d = n.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; k = n.new('ShaderNodeMapRange'); k.inputs[1].default_value = .995; k.inputs[2].default_value = .80
    l.new(b.outputs[0], d.inputs[0]); l.new(ge.outputs['Normal'], d.inputs[1]); l.new(d.outputs['Value'], k.inputs[0]); l.new(k.outputs[0], e.inputs[0]); l.new(e.outputs[0], n['Material Output'].inputs[0])
wear = np.clip(denoise(bake(still, 'EMIT', SIZE, 8)).mean(-1), 0, 1); print('WEAR', AREA, round(time.time() - T0), 's', flush=True)
def pack(name, *c): Image.fromarray((np.stack(c, -1)[::-1] * 255).astype('uint8')).save(f'{OUT}/{name}.webp', quality=88, method=6)
if COURT: pack(f'{AREA}-a', suns[0], sky_, wear)
else: pack(f'{FILE}-a', *suns[:3]); pack(f'{FILE}-b', sky_, wear, suns[3])
# ---------- scatter ----------
for o in new_: o.hide_viewport = o not in PROP
dg = bpy.context.evaluated_depsgraph_get(); dg.update(); hit = lambda p, d, far=60: S.ray_cast(dg, p, d, distance=far); JIT = [Vector(RNG.normal(0, 1, 3)).normalized() for _ in range(12)]
def shade(p, n):
    q = p + n * .03; up = [j if j.z > 0 else -j for j in JIT]; a = sum(not hit(q + j * .2, j, 3)[0] for j in up) / len(up); return (a, *[sum(not hit(q + s * .22 + JIT[i] * .10, s)[0] for i in range(4)) / 4 for s in CORNERS], *([0] * (4 - len(CORNERS))))
SC = {}; UP = Vector((0, 0, 1))
def put(kind, p, n, size, spin): SC.setdefault(kind, []).append([p.x, p.z, -p.y, n.x, n.z, -n.y, size, spin, *shade(p, n)])
for p, o, s in CROWNS: put(LEAF_KIND, p, o, s * RNG.uniform(.50, .78), RNG.uniform(0, 6.28))
names = [m.name for m in still.data.materials]
def ground(x, y, z=1.3): ok_, p, n, i, ob, _ = hit(Vector((x, y, z)), Vector((0, 0, -1)), 3); return (p, n, names[still.data.polygons[i].material_index]) if ok_ and ob.name == 'still' else (None, None, None)
mid = Vector((0, 0, 0)) if COURT else Vector((G, -G, 0)); spread = 27 if COURT else 21; COUNT = 15000 if COURT else 15000
for c in range(0 if MARK else COUNT):
    a, r = RNG.uniform(0, tau), spread * RNG.uniform() ** .5; x, y = mid.x + r * cos(a), mid.y + r * sin(a)
    if not lawn(x, y): continue
    p, n, m = ground(x, y)
    if m != 'turf': continue
    d = mnoise.noise(Vector((x * .5, y * .5, 4))); b = bush(x, y); q = RNG.uniform()
    if d > -.30 and q < (.6 if COURT else .8): put('grass', p - UP * .02, UP, RNG.uniform(.55, .95) * (1.0 + .7 * d), RNG.uniform(0, 6.28))
    elif q > .985 or b and q > .90: put('fern', p, UP, RNG.uniform(.40, .70), RNG.uniform(0, 6.28))
    elif q > .90 and mnoise.noise(Vector((x * .35, y * .35, 9))) > .05: put('flower', p, UP, RNG.uniform(.8, 1.3), RNG.uniform(0, 6.28))
def vine(p, out, length):
    side = Vector((-out.y, out.x, 0)); q = Vector(p); t = 0
    while t < length:
        q = q + Vector((0, 0, -.16)) + side * RNG.normal(0, .06); t += .16; ok_, h, n, *_ = hit(q + out * .7, -out, 1.4)
        for _ in range(2 if t < length * .6 else 1): z = (h + n * .05 if ok_ else q) + side * RNG.normal(0, .18 * (1 - .6 * t / length)); nn_ = ((n if ok_ else out) + UP * .5 + Vector(RNG.normal(0, .25, 3))).normalized(); put('ivy', z, nn_, RNG.uniform(.30, .52), RNG.uniform(0, 6.28))
if AREA == 'vault' or MARK: plant()
elif COURT:
    for l_ in GAME['beds']:
        for b in l_:
            f = Matrix.Translation((b['x'], -b['z'], .66)) @ Matrix.Rotation(b['a'], 4, 'Z')
            for i in range(17): put('fern', f @ Vector((-1.75 + i * .218, RNG.uniform(-.25, .25), -.05)), UP, RNG.uniform(.42, .60), RNG.uniform(0, 6.28))
            for i in range(44): put('bloom', f @ Vector((RNG.uniform(-1.8, 1.8), RNG.uniform(-.40, .40), -.02)), UP, RNG.uniform(1.0, 1.7), RNG.uniform(0, 6.28))
for _ in range(PETALS):
    a, r = RNG.uniform(0, tau), spread * (.98 if COURT else .55) * RNG.uniform() ** .5; p, n, m = ground(mid.x + r * cos(a), mid.y + r * sin(a), 3)
    if p and n.z > .7: put('petal', p + n * .012, n, RNG.uniform(.06, .12), RNG.uniform(0, 6.28))
for a, r, z, L in VINES: a = radians(a); p = M[0] @ Vector((r * cos(a), r * sin(a), z)); o = (M[0].to_3x3() @ Vector((-cos(a), -sin(a), 0))); vine(p, o, L * RNG.uniform(.6, 1.3))
# ---------- export: one gzip per area. Columns of deltas squeeze far better than raw vertices. ----------
import gzip
blob = bytearray(); head = {'plants': {}, 'meshes': []}
def column(a):          # integer rows -> per-component deltas, bytes split into planes
    a = np.asarray(a); w = a.dtype.itemsize; d = np.diff(a.astype(np.int64), axis=0, prepend=np.zeros((1, a.shape[1]), np.int64)); u = (d & (256 ** w - 1)).astype(f'<u{w}').T; at_ = len(blob)
    blob.extend(u.tobytes() if w == 1 else np.ascontiguousarray(u).view(np.uint8).reshape(-1, w).T.tobytes()); return at_
for k, v in SC.items():
    a = np.array(v, np.float32); a = a[np.lexsort((np.floor(a[:, 2]), np.floor(a[:, 0])))]; n = len(a)
    q = np.zeros((n, 6), np.int16); q[:, :3] = np.round(a[:, :3] * 512); q[:, 3] = np.round(a[:, 6] * 8192); q[:, 4] = np.round((a[:, 7] % 6.2832) * 4096)
    b = np.zeros((n, 8), np.uint8); b[:, :3] = np.round(a[:, 3:6] * 127 + 128); b[:, 3:8] = np.round(np.clip(a[:, 8:13], 0, 1) * 255)
    head['plants'][k] = [n, column(q), column(b)]
total = 0
for o in filter(None, (still, shards, cliff)):
    me = o.data; me.calc_loop_triangles(); nl = len(me.loops); T_ = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', T_); T_ = T_.reshape(-1, 3); tm = np.empty(len(T_), np.int32); me.loop_triangles.foreach_get('material_index', tm)
    vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)[vi]; N_ = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', N_); N_ = N_.reshape(-1, 3)
    def uv(name): a = np.zeros(nl * 2, np.float32); name in me.uv_layers and me.uv_layers[name].data.foreach_get('uv', a); return a.reshape(-1, 2)
    U, V = uv('UVMap'), uv('light'); K = np.empty(len(me.color_attributes['Color'].data) * 4, np.float32); me.color_attributes['Color'].data.foreach_get('color', K); K = K.reshape(-1, 4); K = K[vi] if len(K) == len(me.vertices) else K
    U = U.copy(); big = np.abs(U[T_]).max((1, 2)) > 15.5
    for t in np.where(big)[0]: U[T_[t]] -= np.floor(U[T_[t]].min(0))
    cen = P[T_].mean(1); sec = np.where(np.hypot(cen[:, 0], cen[:, 1]) < 12, 0, 1 + ((np.arctan2(cen[:, 1], cen[:, 0]) + pi) / tau * 8).astype(int) % 8) if COURT and o is still else np.zeros(len(T_), int)
    for mi in np.unique(tm):
        name = 'cliff' if o is cliff else me.materials[mi].name.split('.')[0]
        for s_ in np.unique(sec[tm == mi]):
            L = T_[(tm == mi) & (sec == s_)].ravel(); flip = np.array((1, 1, -1))
            A = np.zeros((len(L), 13), np.int64); A[:, :3] = np.round(P[L][:, [0, 2, 1]] * flip * 512); A[:, 3:5] = np.round(np.clip(U[L] / 16, -1, 1) * 32767) * (name not in ('turf', 'gold', 'crystal')); A[:, 5:7] = np.round(np.clip(V[L], 0, 1) * 65535) - 32768 if o is still else 0
            A[:, 7:10] = np.round(N_[L][:, [0, 2, 1]] * flip * 127) + 128; A[:, 10:13] = np.round(np.clip(K[L, :3], 0, 1) ** .5 * 255); ok3 = A[:, :3].reshape(-1, 9); ok3 = (ok3[:, :3] != ok3[:, 3:6]).any(1) & (ok3[:, :3] != ok3[:, 6:]).any(1) & (ok3[:, 3:6] != ok3[:, 6:]).any(1); A = A[np.repeat(ok3, 3)]
            un, first, inv = np.unique(A, axis=0, return_index=True, return_inverse=True); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); idx = rank[inv.ravel()].astype(np.uint32).reshape(-1, 1); B = un[order]; total += len(idx) // 3
            head['meshes'].append([name, len(B), len(idx), column(B[:, :7].astype(np.int16)), column(B[:, 7:].astype(np.uint8)), column(idx)])
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); z_ = gzip.compress(struct.pack('<I', len(j)) + j + bytes(blob), 9, mtime=0); open(f'{OUT}/{FILE}.bin', 'wb').write(z_)
print('DONE', FILE, total, 'triangles', len(blob) // 1024, 'KB raw', len(z_) // 1024, 'KB packed', {k: v[0] for k, v in head['plants'].items()}, round(time.time() - T0), 's')
