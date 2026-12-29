# Second half of cabin.py and carriage.py: unwrap, bake light and colour apart, combine, export.
import numpy as np
FULL = MODE == 'bake'; SIZE = 2048 if FULL else 512
NAME = globals().get('NAME', 'cabin'); STILL = globals().get('STILL', ('room', 'pattern', 'furn')); SIZES = globals().get('SIZES', {}); TWICE = globals().get('TWICE', ('furn', 'move'))
if NAME == 'cabin':
    for o in [o for o in GROUP if o.data.materials[0] in (wall_, carpet)]: GROUP[o] = 'pattern'
for m in bpy.data.materials: m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0
hidden = globals().get('hidden', lambda c, n: abs(c.x) > W + .001 and n.x * c.x > 0 or c.y < -D - .001 and n.y < 0 or c.y > D + .06 and n.y > 0 or c.z < .003 and n.z < -.5)
def join(objs, name):
    # Drop faces nobody can see: outside the shell, or flat against the floor.
    for o in objs:
        bm = bmesh.new(); bm.from_mesh(o.data)
        dead = [f for f in bm.faces if hidden(f.calc_center_median(), f.normal)]
        bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(o.data); bm.free()
        if 'pattern' not in o.data.uv_layers: o.data.uv_layers.new(name='pattern')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    objs[0].name = name; return objs[0]
SETS = {g: [o for o in GROUP if GROUP[o] == g] for g in STILL}
ATLAS = {g: [join(v, g)] for g, v in SETS.items()}
if MOVE: ATLAS['move'] = []
for name, m in MOVE.items():
    o = join(m['objs'], 'part ' + name); p = m['pivot']; o.data.transform(Matrix.Translation(-p)); o.location = p; m['ob'] = o; ATLAS['move'].append(o)
for g, objs in ATLAS.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True); u = o.data.uv_layers.new(name='atlas'); o.data.uv_layers.active = u; u.active_render = True
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.003, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    if g == 'rug':      # one flat sheet: give it the whole texture
        a = objs[0].data.uv_layers
        for i in range(len(a['atlas'].data)): a['atlas'].data[i].uv = a['pattern'].data[i].uv
def pose(open_):
    for m in MOVE.values():
        o = m['ob']; o.location = m['pivot'] + (m['slide'] if open_ else Vector()); t = m['turn']
        if t == 'squash': o.scale.x = .42 if open_ else 1
        elif t: o.rotation_euler = Matrix.Rotation(t[1] if open_ else 0, 3, t[0]).to_euler()
def bake(g, kind, size, spp, **k):
    im = bpy.data.images.new(f'{g}-{kind}', size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    for m in bpy.data.materials: n = m.node_tree.nodes; n['BAKE'].image = im; n.active = n['BAKE']
    bpy.ops.object.select_all(action='DESELECT')
    for o in ATLAS[g]: o.select_set(True)
    bpy.context.view_layer.objects.active = ATLAS[g][0]; C.samples = spp
    bpy.ops.object.bake(type=kind, margin=max(3, size // 256), margin_type='EXTEND', **k); return im
def px(im): a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)[..., :3]
def denoise(im):
    # Intel's denoiser through a throwaway compositor scene.
    p = f'{OUT}/_n.exr'; im.filepath_raw = p; im.file_format = 'OPEN_EXR'; im.save(); s = bpy.data.scenes.new('dn'); t = bpy.data.node_groups.new('dn', 'CompositorNodeTree'); s.compositing_node_group = t
    t.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); i = t.nodes.new('CompositorNodeImage'); i.image = im; d = t.nodes.new('CompositorNodeDenoise'); o = t.nodes.new('NodeGroupOutput')
    t.links.new(i.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], o.inputs[0]); r = s.render; r.engine = 'CYCLES'; r.compositor_device = 'CPU'; s.cycles.samples = 1; r.resolution_x, r.resolution_y = im.size; r.resolution_percentage = 100; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'; r.filepath = f'{OUT}/_d.exr'
    c = bpy.data.objects.new('dc', bpy.data.cameras.new('dc')); s.collection.objects.link(c); s.camera = c; s.view_settings.view_transform = 'Standard'
    bpy.ops.render.render(write_still=True, scene=s.name); i = bpy.data.images.load(f'{OUT}/_d.exr', check_existing=False); a = px(i); bpy.data.images.remove(i); return a
def tone(x):   # soft shoulder, slight lift, then sRGB
    x = np.maximum(x, 0) * 1.95; x = x * (1 + x / 6.5) / (1 + x * .82); x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
import time
for g in ATLAS:
    t0 = time.time(); size = int(SIZE * SIZES.get(g, 1)); L = None
    # Anything under or on a moving part is lit for both positions, so opening it never reveals black.
    for opened, w in ((False, 1), (True, 1 if g == 'move' else .62)) if g in TWICE else ((False, 1),):
        pose(opened); one = denoise(bake(g, 'DIFFUSE', size // 2, SPP, pass_filter={'DIRECT', 'INDIRECT'})) * w; L = one if L is None else np.maximum(L, one)
    L = np.stack([np.asarray(Image.fromarray(L[..., i]).resize((size, size), Image.BICUBIC)) for i in range(3)], -1)
    A = px(bake(g, 'DIFFUSE', size, 2, pass_filter={'COLOR'})); E = px(bake(g, 'EMIT', size, 1))
    rgb = tone(A * L + E * np.minimum(1, 1.05 / np.maximum(E.max(-1, keepdims=True), 1e-6))); Image.fromarray((np.clip(rgb[::-1], 0, 1) * 255).astype('uint8')).save(f'{OUT}/{NAME}-{g}.webp', quality=86, method=6); print('BAKED', g, size, round(time.time() - t0), 's', float(L.mean()))
pose(False)
# One material per atlas and finish; textures travel beside the model.
FIN = {}
for g, objs in ATLAS.items():
    for o in objs:
        kinds = [KIND[s.material.name] for s in o.material_slots]; uniq = list(dict.fromkeys(kinds)); idx = [uniq.index(k) for k in kinds]
        for f in o.data.polygons: f.material_index = idx[f.material_index]
        want = [f.material_index for f in o.data.polygons]; o.data.materials.clear()
        for k in uniq:
            key = f'{g}-{k}'
            if key not in FIN: FIN[key] = bpy.data.materials.new(key)
            o.data.materials.append(FIN[key])
        for f, i in zip(o.data.polygons, want): f.material_index = i
        o.data.uv_layers.remove(o.data.uv_layers['pattern'])
bpy.ops.object.select_all(action='DESELECT')
for objs in ATLAS.values():
    for o in objs: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/{NAME}.glb', export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_materials='EXPORT')
import json
yup = lambda v: [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]
json.dump({n: dict(pivot=yup(m['pivot']), slide=yup(m['slide']), turn=m['turn'] if isinstance(m['turn'], str) or not m['turn'] else [yup(dict(X=(1, 0, 0), Y=(0, 1, 0), Z=(0, 0, 1))[m['turn'][0]]), round(m['turn'][1], 4)]) for n, m in MOVE.items()}, open(f'{OUT}/{NAME}.json', 'w'))
for f in ('_n.exr', '_d.exr', 'paper.png', 'rug.png', 'saloon.png', 'aisle.png', 'board.png'):
    if os.path.exists(f'{OUT}/{f}'): os.remove(f'{OUT}/{f}')
print('DONE', sum(len(o.data.polygons) for a in ATLAS.values() for o in a))
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[0])), 'pack.py')).read().replace("__name__ == '__main__'", 'False'), 'pack', 'exec')); pack(f'{OUT}/{NAME}.glb')
