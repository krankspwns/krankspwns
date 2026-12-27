# Apply bevels, batch rigid pieces per joint.
def select(items):
 b.ops.object.select_all(action='DESELECT')
 for o in items:o.select_set(True)
 b.context.view_layer.objects.active=items[0]
select([o for o in sc.objects if o.type=='MESH'])
b.ops.object.convert(target='MESH')
for g in [item for item in sc.objects if item.type=='EMPTY']:
 if g.type!='EMPTY':continue
 objs=[o for o in g.children if o.type=='MESH']
 if len(objs)>1:
  select(objs);b.ops.object.join();b.context.object.name=g.name+' armor'
print('Triangles',sum(len(f.vertices)-2 for o in sc.objects if o.type=='MESH' for f in o.data.polygons),flush=True)
b.ops.wm.save_as_mainfile(filepath=os.path.abspath(kind+'.blend'))
# Collapse the studio palette to two draws per joint, keeping the colors on
# the vertices. The game lights the energy inlays independently of the shell.
if kind in ('kingdom','landscape'):exec(open(os.path.join(os.path.dirname(__file__),'daylight.py')).read())
metal=mat('Armor','FFFFFF',.54,.3)
light=mat('Energy','FFFFFF')
for ob in sc.objects:
 if ob.type!='MESH':continue
 data=ob.data
 cols=data.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
 palette=[]
 for m in data.materials:
  p=m.node_tree.nodes.get('Principled BSDF')
  palette.append((p.inputs['Base Color'].default_value[:],p.inputs['Emission Strength'].default_value>0 and any(p.inputs['Emission Color'].default_value[:3])))
 ids=[]
 shadows=occlusion(ob) if kind in ('kingdom','landscape') else None
 # Blend the island sandstone by height instead of assigning flat face colours.
 strata=[]
 if kind=='landscape' and ob.parent.name=='Crag':
  strata=[m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value[:] for m in rocks]
 for f in data.polygons:
  c,lit=palette[f.material_index]
  for i in f.loop_indices:
   k=shadows[data.loops[i].vertex_index] if shadows and not lit else 1
   if strata and data.materials[f.material_index]==rocks[0]:
    x,y,z=ob.matrix_world@data.vertices[data.loops[i].vertex_index].co
    h=min(4.999,max(0,5.19+z*.42+.21*sin(x*1.7+y*.8)))
    low=int(h)
    c=[u+(v-u)*(h-low) for u,v in zip(strata[low],strata[low+1])]
   cols.data[i].color=(c[0]*k,c[1]*k,c[2]*k,1)
  ids.append(int(lit))
 data.materials.clear()
 data.materials.append(metal);data.materials.append(light)
 for f,index in zip(data.polygons,ids):f.material_index=index
b.ops.export_scene.gltf(filepath=os.path.abspath(kind+'.glb'),export_format='GLB',export_yup=True,export_texcoords=False,export_animations=False,export_vertex_color='ACTIVE')
