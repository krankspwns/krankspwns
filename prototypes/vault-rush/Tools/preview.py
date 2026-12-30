"""blender -b -t 6 -P Tools/preview.py"""
import bpy, gzip, json, tempfile, math
from pathlib import Path
import numpy as np
from mathutils import Vector
base = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 14
scene.cycles.use_denoising = False
scene.render.resolution_x, scene.render.resolution_y = 1200,600
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new("Sky")
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.48,.71,1,1)
scene.view_settings.look='AgX - Medium High Contrast'

def place(name,x,y,z,yaw=0):
    with gzip.open(base/'Unity6/Assets/Resources'/(name+'.bytes')) as f:
        d=json.loads(f.readline())
        images=[]
        for length in d['textures']:
            with tempfile.NamedTemporaryFile(suffix='.png') as t:
                t.write(f.read(length));t.flush()
                image=bpy.data.images.load(t.name);image.pack();images.append(image)
        for m in d['meshes']:
            stride=20 if m['skin'] else 12
            a=np.frombuffer(f.read(4*stride*m['count']),'<f4').reshape(-1,stride)
            idx=np.frombuffer(f.read(4*m['tri']),'<u4')
            assert idx.max()<len(a) and np.isfinite(a).all()
            if m['skin']:
                assert a[:,12:16].max()<len(d['nodes']) and np.allclose(a[:,16:].sum(axis=1),1,atol=.01)
            mesh=bpy.data.meshes.new(name)
            mesh.from_pydata((a[:,[0,2,1]]*[1,-1,1]).tolist(),[],idx.reshape(-1,3).tolist())
            mesh.polygons.foreach_set('use_smooth',np.ones(len(idx)//3,dtype=bool))
            mesh.normals_split_custom_set_from_vertices((a[:,[3,5,4]]*[1,-1,1]).tolist())
            mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT').data.foreach_set('color',a[:,6:10].flatten())
            obj=bpy.data.objects.new(name,mesh)
            scene.collection.objects.link(obj)
            obj.location=(x,-z,y)
            obj.rotation_euler.z=math.radians(yaw)
            mat=bpy.data.materials.new(name);mesh.materials.append(mat);mat.use_nodes=True
            nodes=mat.node_tree.nodes;link=mat.node_tree.links.new
            bsdf=nodes.get('Principled BSDF')
            vc=nodes.new('ShaderNodeVertexColor');vc.layer_name='Tint'
            color=vc.outputs[0]
            if m['texture']>=0:
                mesh.uv_layers.new().data.foreach_set('uv',a[idx,10:12].flatten())
                tex=nodes.new('ShaderNodeTexImage');tex.image=images[m['texture']]
                mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
                link(color,mix.inputs[1]);link(tex.outputs[0],mix.inputs[2]);color=mix.outputs[0]
            link(color,bsdf.inputs['Base Color'])
            bsdf.inputs['Metallic'].default_value=m['metal']*.76
            bsdf.inputs['Roughness'].default_value=.32
            if m['glow']:
                link(color,bsdf.inputs['Emission Color']);bsdf.inputs['Emission Strength'].default_value=2
        assert not f.read()
place('vault',0,2.15,-34.5)
place('court',0,0,0)
place('golden',-.95,.15,-.8,32)
place('fox',1.75,.15,1.7,-50)
place('panda',3,.15,1,-53)
place('rabbit',-3.35,.15,1.5,48)
bpy.ops.object.light_add(type='SUN',location=(-6,-5,9))
sun=bpy.context.object;sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
sun.data.energy=4;sun.data.angle=.13;sun.data.color=(1,.86,.68)
bpy.ops.object.camera_add(location=(0,-13.4,4.6))
cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,2.02))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=38;scene.camera=cam
scene.render.filepath=str(base/'Comparison/assets.png')
bpy.ops.render.render(write_still=True)
