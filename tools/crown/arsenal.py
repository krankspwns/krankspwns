"""blender -b -t 2 -P tools/crown/arsenal.py -- /tmp/crown
Then python3 tools/crown/pack-arsenal.py /tmp/crown. One unit = 100 CSS px.
"""
import bpy as b
from math import sin, cos, pi, tau
from mathutils import Vector
from pathlib import Path
import sys

out = Path(sys.argv[-1])
out.mkdir(exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
s = b.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = 14
s.cycles.max_bounces = 3
s.cycles.sample_clamp_indirect = 1.4
s.cycles.use_denoising = False
s.render.resolution_x, s.render.resolution_y = 448, 256
s.render.resolution_percentage = 100
s.render.film_transparent = True
s.view_settings.view_transform = 'AgX'
s.view_settings.look = 'AgX - Medium High Contrast'
s.world = b.data.worlds.new('Vault')
s.world.color = (.18,.23,.32)

def metal(name, rgb, gloss=.7, glow=0):
    m = b.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF').inputs
    p['Base Color'].default_value = (*rgb,1)
    p['Metallic'].default_value = gloss
    p['Roughness'].default_value = .23
    p['Emission Color'].default_value = (*rgb,1)
    p['Emission Strength'].default_value = glow
    return m

gold = metal('Honey gold',(1,.46,.054))
rim = metal('Champagne',(1,.8,.35))
blue = metal('Cobalt enamel',(.016,.073,.33),.43)
steel = metal('Moon silver',(.48,.73,.94))
black = metal('Blued steel',(.011,.018,.052))
silk = metal('Grip',(.14,.012,.028),.25)
hot = metal('Aether',(.01,.71,1),.25,2)
white = metal('Starlight',(.64,.93,1),.24,2)
for p,energy,size,tint in [((-3,-4,4),390,4,(1,.92,.76)),((3,-2,-3),190,3,(.58,.8,1)),((1,2,3),440,3,(1,.72,.37)),((0,-5,0),110,2,(.83,.89,1))]:
    b.ops.object.light_add(type='AREA',location=p)
    l=b.context.object
    l.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
    l.data.energy,l.data.size,l.data.color=energy,size,tint
b.ops.object.camera_add(location=(0,-9,0))
s.camera=b.context.object
s.camera.rotation_euler=(pi/2,0,0)
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=2.8
b.ops.object.empty_add()
rig=b.context.object

def finish(m,e=0):
    o=b.context.object
    o.parent=rig
    o.data.materials.append(m)
    for face in o.data.polygons: face.use_smooth=True
    if e:
        mod=o.modifiers.new('Polish','BEVEL')
        mod.width,mod.segments,mod.harden_normals=e,3,True
        o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return o

def disc(p,r,h,m,axis=0,e=.008):
    b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=h,location=p,rotation=[(0,0,0),(0,pi/2,0),(pi/2,0,0)][axis])
    return finish(m,e)

def dome(p,size,m):
    b.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=20,location=p)
    finish(m).scale=size

def relief(coords,y,depth,m,e=.008):
    mesh=b.data.meshes.new('Inlay')
    n=len(coords)
    mesh.from_pydata([(x,v,z) for v in (y+depth/2,y-depth/2) for x,z in coords],[],
        [list(reversed(range(n))),list(range(n,2*n))]+[[i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n)])
    o=b.data.objects.new('Inlay',mesh)
    s.collection.objects.link(o)
    b.context.view_layer.objects.active=o
    finish(m,e)

def bake(name,angles):
    palettes=[((.016,.073,.33),(.01,.84,.93)),((.44,.012,.026),(1,.24,.007)),((.155,.015,.42),(.18,.49,1))]
    for tier,(enamel,energy) in enumerate(palettes,1):
        for material,c in [(blue,enamel),(hot,energy)]:
            nodes=material.node_tree.nodes.get('Principled BSDF').inputs
            nodes['Base Color'].default_value=(*c,1)
            nodes['Emission Color'].default_value=(*c,1)
        for i,a in enumerate(angles):
            rig.rotation_euler=a
            s.render.filepath=str(out/f'{name}-{tier}-{i}.png')
            b.ops.render.render(write_still=True)
    for o in list(rig.children): b.data.objects.remove(o,do_unlink=True)
    rig.rotation_euler=(0,0,0)

# Sliding siege barrel with a recessed bore and fluted brass shroud.
dome((-.29,0,0),(.34,.307,.307),blue)
for x,r,h,m in [(.27,.261,1.4,black),(-.47,.27,.077,gold),(-.38,.32,.12,black),(-.32,.325,.038,rim),
    (-.08,.32,.43,blue),(.13,.325,.053,gold),(.19,.272,.054,hot),(.42,.244,.41,steel),
    (.63,.28,.12,black),(.59,.284,.032,gold),(.69,.27,.046,hot),(.82,.31,.2,blue),
    (.93,.34,.102,gold),(.98,.306,.045,rim),(1.007,.26,.025,black),(1.023,.211,.018,hot),(1.036,.18,.017,black)]:
    disc((x,0,0),r,h,m,1)
for i in range(12):
    a=tau*i/12
    disc((.41,.244*sin(a),.244*cos(a)),.026,.32,gold,1)
    dome((.813,.31*sin(a),.31*cos(a)),(.051,.023,.023),rim)
for side in (1,-1):
    relief([(-.46,side*.19),(-.55,side*.44),(-.27,side*.34),(.1,side*.21)],0,.08,gold)
disc((-.12,0,.338),.065,.094,gold)
dome((-.12,0,.405),(.065,.065,.078),hot)
bake('barrel',[(0,0,-.37)])
# Independent wheel with a star hub and tyre studs.
for y,r,h,m in [(0,.39,.26,black),(-.128,.372,.05,gold),(-.158,.321,.042,blue),(-.19,.261,.03,black),(-.217,.16,.06,gold),(-.245,.124,.035,steel)]:
    disc((0,y,0),r,h,m,2)
for i in range(12):
    a=tau*i/12
    disc((.345*cos(a),-.16,.345*sin(a)),.015,.029,rim,2)
    if i%2==0:
        relief([(r*cos(a+da),r*sin(a+da)) for r,da in [(.12,-.29),(.31,0),(.12,.29)]],-.207,.045,gold)
dome((0,-.26,0),(.11,.06,.11),hot)
bake('wheel',[(0,0,0)])
# Eight-fold repeating flight deck, viewed from below.
dome((0,0,.18),(.51,.51,.39),blue)
for z,r,h,m in [(.206,.58,.063,gold),(.15,.68,.05,hot),(.089,.82,.1,steel),(.012,.995,.094,black),
    (.03,1.016,.027,gold),(-.046,.967,.036,hot),(-.098,.85,.065,blue),(-.14,.71,.068,gold),
    (-.18,.56,.04,black),(-.21,.34,.055,hot),(-.246,.26,.055,gold)]:
    disc((0,0,z),r,h,m)
dome((0,0,-.25),(.2,.2,.087),white)
for i in range(8):
    a=tau*i/8
    def mount(r,z): return (r*cos(a),r*sin(a),z)
    disc(mount(.878,.025),.175,.128,gold)
    disc(mount(.878,.09),.131,.04,blue)
    dome(mount(.878,.12),(.075,.075,.067),hot)
    disc(mount(.6,-.165),.09,.086,steel)
    dome(mount(.6,-.218),(.059,.059,.035),hot)
    for j in range(3):
        u=a+(j+1)*tau/32
        dome((.998*cos(u),.998*sin(u),-.005),(.027,.027,.02),white)
    dome(mount(.39,.31),(.041,.041,.062),rim)
bake('ufo',[(-.23,0,tau*i/80) for i in range(10)])
# A double-edged sword rolls about the blade axis. Tip at x=1.18.
disc((-.8,0,0),.052,.49,silk,1)
for i in range(8): disc((-.98+i*.051,0,0),.058,.019,gold,1)
dome((-1.06,0,0),(.096,.093,.093),gold)
for side in (-1,1):
    relief([(-.57,0),(-.44,side*.14),(.82,side*.072),(1.18,0)],0,.062,steel if side==1 else blue)
    relief([(-.55,0),(-.33,side*.058),(.98,0)],-.035,.014,hot,.003)
    for i in range(3):
        x=-.62+i*.099
        relief([(x,side*.033),(x-.128,side*(.41-i*.079)),(x+.064,side*.226),(x+.19,side*.034)],0,.094,gold)
        relief([(x+.035,side*.064),(x-.07,side*(.315-i*.056)),(x+.117,side*.085)],-.052,.025,rim)
disc((-.56,0,0),.157,.17,gold,2)
disc((-.56,-.09,0),.123,.048,black,2)
dome((-.56,-.115,0),(.107,.079,.107),hot)
bake('swords',[(i*.145,0,0) for i in range(10)])
