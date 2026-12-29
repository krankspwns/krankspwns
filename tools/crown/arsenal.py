"""blender -b -t 2 -P tools/crown/arsenal.py -- /tmp/crown
Then python3 tools/crown/pack-arsenal.py /tmp/crown. One unit = 100 CSS px.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from studio import *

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
# Crown blade. Separate steel bevels, inset fuller, diamond prongs and filigree.
# Two specular bands travel down the edge as it rolls.
disc((-.84,0,0),.067,.47,black,1)
for i in range(8):
    disc((-.999+i*.052,0,0),.071,.019,rim if i%3==0 else gold,1)
for x,m,r in [(-1.058,gold,.105),(-1.12,blue,.075),(-1.17,rim,.036)]:
    disc((x,0,0),r,.07,m,1)
for side in (-1,1):
    def face(pts,y,d,m):
        relief([(x,z*side) for x,z in pts][::side],y,d,m,.004)
    face([(-.6,-.01),(1.18,0),(.78,.117),(-.23,.16),(-.32,.208),(-.52,.153)],0,.068,steel)
    face([(-.54,0),(1.14,0),(.74,.078),(-.32,.129),(-.39,.163)],-.036,.033,blue)
    face([(-.51,0),(.975,0),(.62,.032),(-.31,.064)],-.059,.018,hot)
    face([(-.5,0),(-.04,.096),(-.24,.109),(-.47,.181)],-.082,.055,gold)
    for i in range(3):
        z=.535-.094*i
        x=-.51+i*.098
        face([(-.6,.041),(x+.161,z-.184),(x+.12,z-.106),(x-.153,z),(x-.082,z-.12),(-.69,.089)],-.041*i,.105,gold)
        face([(-.57,.104),(x+.085,z-.147),(x-.102,z-.045)],-.041*i-.055,.036,blue)
        face([(-.57,.118),(x+.044,z-.145),(x-.079,z-.067)],-.041*i-.075,.017,rim)
    for i in range(4):
        x=-.13+i*.163
        face([(x,.041),(x+.044,.074),(x,.098),(x-.039,.074)],-.057,.016,rim)
for r,y,m in [(.212,-.09,gold),(.177,-.142,black),(.14,-.17,rim)]:
    disc((-.56,y,0),r,.061,m,2)
b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.147,location=(-.56,-.215,0))
gem=finish(hot)
for f in gem.data.polygons: f.use_smooth=False
bake('swords',[(i*.127-.21,0,0) for i in range(10)])
