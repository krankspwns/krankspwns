# python lamps.py RAW OUT AREA     bakes lantern light onto a finished RAW/AREA.bin (see pack.mjs) -> OUT/AREA-l.webp
# Kept apart from sun and sky, so the game can turn the lamps up as evening comes.
import bpy, gzip, json, math, os, struct, sys, time
import numpy as np
from math import pi, radians
from mathutils import Matrix, Vector
from PIL import Image
RAW, OUT, AREA = sys.argv[1:4]; HERE = os.path.dirname(os.path.abspath(__file__)); T0 = time.time(); SIZE = int(os.environ.get('LM', 2048)); SPP = int(os.environ.get('SPP', 48))
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; COL = S.collection; COURT = AREA in ('court', 'vault'); FILE = AREA; MARK = AREA.endswith('-mark'); AREA = AREA.removesuffix('-mark')
raw = gzip.decompress(open(f'{RAW}/{FILE}.bin', 'rb').read()); z = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4 + z]); data = np.frombuffer(raw[4 + z:], np.uint8)
def column(at, n, parts, w):
    x = data[at:at + n * parts * w].reshape(w, parts * n).astype(np.int64); v = np.cumsum(sum(x[k] << (8 * k) for k in range(w)).reshape(parts, n), 1) & (256 ** w - 1)
    return (np.where(v > 32767, v - 65536, v) if w == 2 else v).T
white = bpy.data.materials.new('white'); white.use_nodes = True; nt = white.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); d_ = nt.nodes.new('ShaderNodeBsdfDiffuse'); d_.inputs[0].default_value = (.62, .54, .46, 1); nt.links.new(d_.outputs[0], o_.inputs[0]); target = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = target
P, V, F, smooth, at = [], [], [], [], 0
for name, nv, ni, wide, narrow, index in head['meshes']:
    if name.endswith(('crystal', 'globe')) or name == 'cliff': continue        # the lantern glass must not block its own light
    W = column(wide, nv, 7, 2); I = column(index, ni, 1, 4).reshape(-1, 3); P.append(np.stack([W[:, 0], -W[:, 2], W[:, 1]], 1) / 512); V.append((W[:, 5:7] + 32768) / 65535); F.append(I + at); smooth.append(np.full(len(I), name == 'turf')); at += nv
P, V, F, smooth = np.concatenate(P), np.concatenate(V), np.concatenate(F), np.concatenate(smooth)
me = bpy.data.meshes.new('still'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f4').ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype('i4').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype='i4')); me.polygons.foreach_set('use_smooth', smooth)
uv = me.uv_layers.new(name='light'); uv.data.foreach_set('uv', V[F.ravel()].astype('f4').ravel()); me.update(calc_edges=True); me.materials.append(white); still = bpy.data.objects.new('still', me); COL.objects.link(still)
# the vault and landmarks, which the game draws itself
bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, '../../../public/models/vault/kingdom.glb')); new_ = list(bpy.context.selected_objects); G = 31.0
want = {'vault': ('nothing',), 'court': ('Treasury', 'Balconies', 'Vault gardens'), 'verdant': ('Emerald arch', 'Palm fans'), 'astral': ('Orrery', 'Amethyst', 'Astral core'), 'glacier': ('Frozen gate', 'Fir boughs', 'Glacier'), 'inferno': ('Foundry', 'Sunbreaker')}['vault' if MARK else AREA]
mark = bpy.data.objects.new('mark', None); COL.objects.link(mark)
for o in new_:
    q = o
    while q.parent and not q.name.startswith(want): q = q.parent
    if o.type == 'MESH' and q.name.startswith(want): o.data.materials.clear(); o.data.materials.append(white)
    elif o.type == 'MESH': o.hide_render = True
for o in new_:
    if not o.parent: o.parent = mark
if COURT: mark.location = (0, 34.5, 2.15)
else: mark.location = (G + 7.9, -G - 7.9, 1.6); mark.rotation_euler.z = -3 * pi / 4
def lamp(p, watts, r=.10): l = bpy.data.lights.new('l', 'POINT'); l.energy = watts; l.shadow_soft_size = r; o = bpy.data.objects.new('l', l); o.location = p; COL.objects.link(o)
if AREA == 'vault':                                                # the jewel, door lanterns and light bouncing off the hoard
    V = lambda x, y, z: Vector((x, y + 34.5, z + 2.15)); lamp(V(0, -6.9, 3.2), 330, .5)
    for s in (-1, 1):
        lamp(V(s * 7.5, -5.6, 1.4), 170, .5)
        for t in (-1, 1): lamp(V(s * 15.75 + t * 2.95, -5.75, 2.75), 60)
        for x, y, z in ((12, -6.2, 13), (19, -5, 10)): lamp(V(s * x, y, z), 90, .3)
elif MARK:                                                         # its own stones, the globe or the fire
    M = Matrix.Translation((G + 7.9, -G - 7.9, 1.6)) @ Matrix.Rotation(-3 * pi / 4, 4, 'Z'); V = lambda x, y, z: M @ Vector((x, y, z))
    if AREA == 'astral': lamp(V(0, 0, 7.35), 900, 2.6); lamp(V(0, 0, 4.1), 60, .4)
    elif AREA == 'inferno': lamp(V(0, -3.3, .8), 160, .5)
    else: lamp(V(0, -2.9, 8.2), 60, .3)
    for s in (-1, 1):
        if AREA in ('verdant', 'glacier'): lamp(V(s * 3.55, -2.1, 2.1), 45, .3); lamp(V(s * 2.5, -1.9, 6.5), 45, .3)
        elif AREA == 'astral': lamp(V(s * 5.4, -4, 1.4), 90, .5)
        else: lamp(V(s * 4.3, -1.2, 3.4), 170, .5); lamp(V(s * 4.8, -4, .6), 120, .5)
elif COURT:
    for k in range(4):
        R = Matrix.Rotation(k * pi / 2, 3, 'Z')
        for s in (-1, 1): lamp(R @ Vector((s * 1.85, 12.7, 1.69)), 70); lamp(R @ Vector((s * 2.32, 14.95, 2.78)), 110)
    for s in (-1, 1): lamp((s * 4.6, 28.2, 4.6), 260, .3)          # light spilling from the vault doors
else:
    M = Matrix.Translation((G, -G, 0)) @ Matrix.Rotation(-3 * pi / 4, 4, 'Z')
    for s in (-1, 1): lamp(M @ Vector((s * 4.9, 7.6, 2.12)), 120); lamp(M @ Vector((s * 4.6, -9.6, 2.12)), 120)
    if AREA == 'inferno':                                          # and the glow of the lava all round
        for a in range(20, 161, 35): lamp(M @ Vector((8.6 * math.cos(radians(a)), 12.2 + 8.6 * math.sin(radians(a)), 1.2)), 90, .5)
w = S.world = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
S.render.engine = 'CYCLES'; Cy = S.cycles; Cy.device = 'CPU'; Cy.use_adaptive_sampling = False; Cy.max_bounces = 2; Cy.diffuse_bounces = 1; Cy.sample_clamp_indirect = 2; Cy.samples = SPP; Cy.use_light_tree = True
def px(im): a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)[..., :3]
exec(open(os.path.join(HERE, '../../last-train/cabin_bake.py')).read().split('def denoise(im):')[1].join(['def denoise(im):', '']).split('def tone')[0].replace('/_n', f'/_nl{FILE}').replace('/_d', f'/_dl{FILE}'))
im = bpy.data.images.new('l', SIZE, SIZE, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; target.image = im
bpy.ops.object.select_all(action='DESELECT'); still.select_set(True); bpy.context.view_layer.objects.active = still
bpy.ops.object.bake(type='DIFFUSE', margin=4, margin_type='EXTEND', pass_filter={'DIRECT', 'INDIRECT'}); a = denoise(im).mean(-1); print('LAMPS', AREA, 'mean', float(a.mean()), 'p99', float(np.percentile(a, 99)), round(time.time() - T0), 's', flush=True)
out = Image.fromarray((np.clip(a[::-1] / 1.2, 0, 1) ** .5 * 255).astype('uint8')).resize((512, 512) if MARK else (1024, 1024), Image.BOX); out.convert('RGB').save(f'{OUT}/{FILE}-l.webp', quality=86, method=6)
for f in ('_nl', '_dl'): os.path.exists(f'{OUT}/{f}{FILE}.exr') and os.remove(f'{OUT}/{f}{FILE}.exr')
print('DONE', FILE, os.path.getsize(f'{OUT}/{FILE}-l.webp') >> 10, 'KB', round(time.time() - T0), 's', flush=True)
