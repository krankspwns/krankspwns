# Last part of island.py in `pano` mode: the citadel and far islands, painted over the cloud sky.
from PIL import Image
W_ = int(os.environ.get('PANO', 1024)); HAZE = (1.0, .68, .60)
rest = [o for o in OBJ]; bpy.ops.object.select_all(action='DESELECT')
for o in rest: o.select_set(True)
bpy.context.view_layer.objects.active = rest[0]; bpy.ops.object.join(); far = rest[0]
bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, '../../../public/models/vault/kingdom.glb')); new_ = [o for o in bpy.context.selected_objects]
keep = ('Treasury', 'Balconies', 'Sun dial', 'Vault gardens', 'Palm fans', 'Escapement', 'Regalia', 'Astral core')
city = bpy.data.objects.new('city', None); COL.objects.link(city); cm = bpy.data.materials.new('city'); cm.use_nodes = True; n, l = cm.node_tree.nodes, cm.node_tree.links; a = n.new('ShaderNodeVertexColor'); l.new(a.outputs[0], n['Principled BSDF'].inputs['Base Color']); n['Principled BSDF'].inputs['Roughness'].default_value = .7
for o in new_:
    if o.type == 'MESH' and os.environ.get('CITY') == '0': o.hide_render = True; continue      # the HD map has the real one
    if o.type == 'MESH':
        nm = o.name; q = o
        while q and not nm.startswith(keep): q = q.parent; nm = q.name if q else ''
        if not q: o.hide_render = True; continue
        o.data.materials.clear(); o.data.materials.append(cm); ca = o.data.color_attributes; a.layer_name = ca[0].name if len(ca) else ''
for o in new_:
    if not o.parent: o.parent = city
city.rotation_euler.z = pi; city.scale = (3.7,) * 3; city.location = (0, -128, -5)
def copy(x, y, z, s, a, tall=1):
    for src in (far, LEAF): o = bpy.data.objects.new('far', src.data); o.location = (x, y, z); o.scale = (s, s, s * tall); o.rotation_euler.z = a; COL.objects.link(o)
for v in ((44, 62, 5, 1.0, 2.6, .8), (-118, 96, 24, 2.6, .9, 1.25), (-52, 190, 44, 1.7, .3, 1.5), (170, 60, -10, 3.2, 1.9, .7), (30, 330, 10, 3.6, 3.5, 1.1), (96, 210, 62, 1.5, 4.4, 1.6), (92, -84, 20, 1.3, 4.0, 1.2), (-150, -60, -4, 2.9, 5.2, .8), (-320, 30, 70, 3.2, 1.2, 1.4), (300, 190, 60, 4.2, .6, 1.2), (-250, 260, 6, 3.0, 2.2, .7)): copy(*v)
far.hide_render = LEAF.hide_render = True
for m in list(MATS.values()) + [cm, lm]:       # warm air between us and them
    n, l = m.node_tree.nodes, m.node_tree.links; out = next(x for x in n if x.type == 'OUTPUT_MATERIAL'); src = out.inputs[0].links[0].from_socket; cam = n.new('ShaderNodeCameraData'); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (*HAZE, 1); e.inputs[1].default_value = .78
    f = n.new('ShaderNodeMath'); f.operation = 'MULTIPLY'; f.inputs[1].default_value = -1 / 420; g = n.new('ShaderNodeMath'); g.operation = 'EXPONENT'; x = n.new('ShaderNodeMixShader'); l.new(cam.outputs['View Distance'], f.inputs[0]); l.new(f.outputs[0], g.inputs[0]); l.new(g.outputs[0], x.inputs[0]); l.new(e.outputs[0], x.inputs[1]); l.new(src, x.inputs[2]); l.new(x.outputs[0], out.inputs[0])
cd = bpy.data.cameras.new('c'); cd.type = 'PANO'; (cd if hasattr(cd, 'panorama_type') else cd.cycles).panorama_type = 'EQUIRECTANGULAR'; cd.clip_end = 2000; co = bpy.data.objects.new('c', cd); COL.objects.link(co); co.location = (0, 0, 1.6); co.rotation_euler = (pi / 2, 0, 0); S.camera = co
R = S.render; R.resolution_x, R.resolution_y = W_, W_ // 2; R.film_transparent = True; R.image_settings.file_format = 'OPEN_EXR'; R.image_settings.color_mode = 'RGBA'; R.image_settings.color_depth = '32'; R.filepath = f'{OUT}/_p.exr'; S.view_settings.view_transform = 'Standard'; bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(f'{OUT}/_p.exr'); im.colorspace_settings.name = 'Non-Color'; a = np.empty(W_ * W_ // 2 * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(W_ // 2, W_, 4)[::-1]
sky = np.load(f'{OUT}/sky.npy').astype(np.float32); sky = np.stack([np.asarray(Image.fromarray(sky[..., i]).resize((W_, W_ // 2), Image.BICUBIC)) for i in range(3)], -1)
v = a[..., :3] * .80 + sky * (1 - a[..., 3:]); t = v * 1.0; t = t * (1 + t / 12) / (1 + t * .46); t = np.clip(t, 0, 1) ** (1 / 2.2); g_ = t.mean(-1, keepdims=True); t = np.clip(g_ + (t - g_) * 1.34, 0, 1)
Image.fromarray((t * 255).astype('uint8')).save(f'{OUT}/sky.webp', quality=88, method=6); os.remove(f'{OUT}/_p.exr'); print('PANO', round(time.time() - T0), 's')
