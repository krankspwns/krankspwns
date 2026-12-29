"""blender -b -t 2 -P tools/crown/court.py -- [attack ...] /tmp/court"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from studio import *

from random import Random

s.cycles.samples=7
s.render.resolution_x,s.render.resolution_y=432,288
selection=sys.argv[sys.argv.index('--')+1:-1]
pearl=metal('Porcelain',(.87,.87,.95),.16)
indigo=metal('Midnight',(.077,.016,.235),.32)
jade=metal('Jade',(.013,.31,.25),.4)
red=metal('Lacquer',(.67,.012,.015),.43)
fire=metal('Fire',(1,.123,.006),.13,3)
violet=metal('Arcane',(.45,.014,1),.22,2.2)
ash=metal('Basalt',(.034,.017,.023),.3)
# Fine uneven highlights on forged metal, stone and ice.
for mat,scale,strength in [(ash,5,.72),(steel,24,.12),(gold,32,.09),(blue,15,.14)]:
    tree=mat.node_tree
    tex=tree.nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value=scale
    bump=tree.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=strength
    bump.inputs['Distance'].default_value=.011
    tree.links.new(tex.outputs['Fac'],bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'],tree.nodes['Principled BSDF'].inputs['Normal'])

def ball(x,y,z,l,d,h,m,a=0):
    dome((x,y,z),(l,d,h),m)
    b.context.object.rotation_euler.y=a
    return b.context.object

def horn(start,end,r,m,tip=.001,n=20):
    v=Vector(end)-Vector(start)
    b.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=tip,depth=v.length,location=Vector(start)+v*.5)
    obj=finish(m)
    obj.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    return obj

def ring(r,t,m,y=0):
    b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,location=(0,y,0),rotation=(pi/2,0,0))
    return finish(m)

def blade(points,y,m,d=.06):
    relief(points,y,d,m,.009)
    return b.context.object

def bake(name,width):
    def wrap(build):
        if selection and name not in selection:return
        s.camera.data.ortho_scale=width
        s.render.resolution_x,s.render.resolution_y=(1008,672) if name=='assassin' else (432,288)
        s.cycles.samples=12 if name=='assassin' else 7
        pose=build()
        for i in range(8):
            pose(i/7,tau*i/8)
            s.render.filepath=str(out/f'{name}-{i}.png')
            b.ops.render.render(write_still=True)
        for o in list(rig.children): b.data.objects.remove(o,do_unlink=True)
        rig.rotation_euler=(0,0,0)
    return wrap

# Reliefs sit on the animated joints. The silhouettes, legs, mouths,
# individual flight feathers and tails stay articulated in the game.
def stone(x,y,z,r,m):
    b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=r,location=(x,y,z))
    obj=finish(m)
    for f in obj.data.polygons: f.use_smooth=False
    obj.scale=(.89,.77,1.19)

def reflect(u,a):
    rig.rotation_euler.z=.168*sin(a)
    rig.rotation_euler.x=.087*cos(a)

@bake('shark',2.81)
def gills():
    for i in range(3):
        x=i*.355-.34
        for y,z,m,r in [(0,0,black,1),(-.047,.006,steel,.87),(-.102,.019,blue,.71)]:
            blade([(x+v*r,w*r+z) for v,w in [(.32,.72),(-.26,.489),(-.453,.08),(-.417,-.26),(-.138,-.723),(-.153,-.039)]],y-i*.168,m)
        horn((x-.17,-.128-i*.168,.35),(x-.214,-.143-i*.168,-.337),.058,hot)
    return reflect

@bake('eagle',2.92)
def wing():
    for i in range(5):
        x=.265-i*.227
        z=.506-i*.176
        for y,m,v in [(0,gold,1),(-.062,indigo,.785),(-.115,rim,.59)]:
            blade([(x+u*v,z+w*v) for u,w in [(.164,.089),(-.129,.32),(-.628,.21),(-.229,.004),(.201,-.452)]],y+i*.171,m)
    stone(.085,-.165,.452,.159,hot)
    return reflect

@bake('dragon',3.12)
def coronet():
    for i in range(-2,3):
        x=i*.411
        h=.926-abs(i)*.157
        blade([(x-.32,-.456),(x-.36*h,h),(x+.226,.072),(x+.278,-.426)],abs(i)*.069,gold)
        stone(x-.36*h,abs(i)*.069,h,.082,fire)
    for z,r,m in [(-.541,.145,gold),(-.397,.11,red),(-.269,.062,rim)]:
        horn((-1,-.207,z),(1,-.207,z),r,m,r)
    stone(0,-.379,-.18,.294,rim)
    stone(0,-.523,-.18,.213,hot)
    return reflect

@bake('kraken',3.05)
def diadem():
    for k in (-1,1):
        for j in range(3):
            blade([(k*x,z-.187*j) for x,z in [(0,.41),(.624,.472),(1.329,.789),(.93,.189),(.55,.052),(0,.144)]],.084*j,gold if j!=1 else jade)
    for m,r,y in [(gold,.824,-.117),(indigo,.672,-.185),(hot,.519,-.23)]:
        blade([(0,r),(-r*.724,0),(0,-r),(r*.724,0)],y,m)
    stone(0,-.31,.011,.376,blue)
    return reflect

@bake('wolf',3.1)
def moonplate():
    for i in range(4):
        x=.296-i*.314
        for y,r,m in [(0,1,gold),(-.046,.89,black),(-.098,.709,steel)]:
            blade([(x+u*r,z*r-.056*i) for u,z in [(-.61,.831),(.291,.545),(.547,.156),(.388,-.61),(.146,-.12),(-.231,.102)]],i*.14+y,m)
    stone(.421,-.161,.23,.232,hot)
    return reflect

@bake('kitsune',3.1)
def charm():
    for k in (-1,1):
        for j in range(3):
            ball(k*(.936-.232*j),-.123*j,.48-j*.209,.338,.148,.168,red,-k*.621)
            ball(k*(.931-.231*j),-.123*j-.116,.49-j*.209,.235,.056,.068,rim,-k*.621)
    ball(0,-.212,-.265,.527,.409,.537,gold)
    ball(0,-.33,-.257,.568,.373,.064,rim)
    stone(0,-.648,-.245,.159,red)
    return reflect

@bake('katana',4.52)
def katana():
    # x=-.88 at tsuba. Pair of continuous curved edges and a heat-treated hamon.
    disc((-1.424,0,0),.113,1.11,black,1)
    for i in range(11):
        disc((-1.934+i*.091,0,0),.122,.039,red,1).rotation_euler.y=1.18
        ball(-1.928+i*.091,-.118,0,.017,.012,.027,rim)
    for x,r,h in [(-1.973,.139,.076),(-1.01,.139,.067),(-.872,.298,.081),(-.762,.154,.142)]:
        disc((x,0,0),r,h,gold,1)
    for j in range(8):
        a=tau*j/8
        ball(-.868,.279*cos(a),.279*sin(a),.063,.107,.107,red)
    def edge(z): return [(-.81+i*.133,.001*i*i-.006*i+z) for i in range(20)]+[(2.0,.407)]
    blade(edge(.119)+edge(-.122)[-2::-1],0,steel,.091)
    blade(edge(.09)+edge(-.044)[-2::-1],-.051,black,.024)
    blade(edge(.024)+edge(.002)[-2::-1],-.068,fire,.011)
    return lambda u,a:setattr(rig,'rotation_euler',(.36*cos(a),0,-.14))

@bake('ninja',3.19)
def throwing_star():
    for j in range(4):
        def vane(points,y,m):
            o=blade(points,y,m)
            o.rotation_euler.y=j*pi/2
        vane([(-.1,.16),(-.238,.41),(-.411,.51),(.081,.997),(.102,.612),(.497,.148)],0,steel)
        vane([(-.119,.173),(-.262,.471),(.053,.914),(.01,.568),(.34,.166)],-.044,indigo)
        vane([(-.07,.21),(-.17,.456),(.01,.788),(-.036,.429),(.163,.183)],-.083,hot)
    for r,m in [(.341,gold),(.235,black),(.169,rim)]:ring(r,.058,m,-.066)
    return lambda u,a:setattr(rig,'rotation_euler',(.24,pi*u*.5,0))

@bake('ice',2.23)
def lance():
    # A split hexagonal crystal with two layers of bevels and a luminous core.
    for j in range(6):
        a=tau*j/6
        for r,m in [(.314,blue),(.305,steel),(.281,hot)]:
            o=blade([(-.99,0),(-.602,r*.829),(-.352,r),(1,0)],0,m,.064 if m==blue else .105 if m==steel else .13)
            o.rotation_euler.x=a
        p=(-.352,.311*sin(a),.311*cos(a))
        horn(p,(1,0,0),.015,white)
        horn(p,(-.97,0,0),.016,hot)
    return lambda u,a:setattr(rig,'rotation_euler',(a/6,0,0))

@bake('cards',3.24)
def crown():
    for i in range(12):
        a=tau*i/12
        x,y=.69*cos(a),.69*sin(a)
        horn((x,y,-.173),(x*1.245,y*1.245,.546+.249*(i%2)),.178,gold)
        ball(x*1.245,y*1.245,.546+.249*(i%2),.08,.08,.08,rim)
        ball(x,y,-.304,.109,.106,.147,hot if i%2 else red)
    for z,r,h,m in [(-.588,.792,.139,gold),(-.444,.742,.068,rim),(-.288,.711,.289,indigo),(-.115,.798,.097,gold)]:
        disc((0,0,z),r,h,m)
    return lambda u,a:setattr(rig,'rotation_euler',(.169,.069*sin(a),a/6))

@bake('meteors',3.36)
def meteor():
    # Crack open a faceted rock along the borders of its basalt plates.
    b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.812)
    core=finish(fire)
    rng=Random(137)
    for face in core.data.polygons:
        mesh=b.data.meshes.new('Fault')
        r=rng.uniform(1.09,1.27)
        mesh.from_pydata([face.center*(r-.298)]+[(core.data.vertices[i].co*.901+.099*face.center)*r for i in face.vertices],[],[(1,2,3),(2,1,0),(3,2,0),(1,3,0)])
        o=b.data.objects.new('Crust',mesh)
        s.collection.objects.link(o)
        b.context.view_layer.objects.active=o
        finish(ash,.023)
    return lambda u,a:setattr(rig,'rotation_euler',(a,.18,.33))

@bake('comet',3.42)
def nova():
    ball(0,0,0,.536,.536,.536,white)
    for i in range(10):
        a=tau*i/10
        for y,m in [(.08,indigo),(-.026,gold),(-.098,fire)]:
            blade([(-.04,.319),(.356,.704),(.418,.873),(.108,.774),(-.139,.427)],y,m).rotation_euler.y=a
    ring(.552,.071,gold,-.192)
    ring(.443,.042,fire,-.364)
    return lambda u,a:setattr(rig,'rotation_euler',(.352*cos(a),a/10,.338*sin(a)))

@bake('assassin',3.84)
def shadow():
    # Throwing arm rotates behind the mask, planted at the same shoulder as
    # the projectile release point. The scarf remains a live silk trail.
    def limb(start,end,r,m):
        horn(start,end,r,m,.73*r)
        ball(*start,r,r,r,m)
    limb((-.084,0,-.368),(-.656,.1,-.615),.19,black)
    limb((-.656,.1,-.615),(-1.07,.14,-.549),.136,indigo)
    limb((-1.026,.14,-.55),(-1.271,.14,-.667),.122,black)
    limb((0,-.11,-.412),(.49,-.101,-.481),.207,indigo)
    limb((.49,-.11,-.481),(.624,-.118,-.855),.157,black)
    limb((.617,-.11,-.845),(.811,-.11,-.982),.12,black)
    ball(.491,-.24,-.463,.141,.071,.131,gold)
    ball(.491,-.299,-.463,.103,.061,.095,indigo)
    ball(-.082,0,-.122,.334,.258,.471,black,-.32)
    for i in range(4):
        ball(-.094,-.121,-.31+.112*i,.32,.172,.093,indigo if i else gold,.149)
    limb((-.287,-.15,.021),(-.646,-.206,-.216),.146,black)
    limb((-.646,-.206,-.216),(-1.081,-.234,-.125),.127,indigo)
    ball(-1.083,-.24,-.112,.122,.119,.096,black)
    horn((-1.141,-.218,-.108),(-1.561,-.219,.014),.087,steel,n=5)
    ball(.045,-.183,.39,.439,.392,.433,black)
    ball(.044,-.202,.502,.449,.394,.138,indigo)
    ball(.014,-.312,.078,.364,.328,.125,indigo)
    ball(.134,-.496,.356,.336,.167,.302,pearl)
    for k in [-1,1]:
        x=.134+k*.214
        horn((x,-.539,.503),(.134+k*.341,-.533,.807),.131,pearl)
        horn((x,-.627,.511),(.134+k*.318,-.58,.745),.061,gold)
        ball(.134+k*.159,-.64,.378,.138,.031,.056,black,-k*.393)
        ball(.134+k*.151,-.667,.375,.087,.015,.025,hot,-k*.393)
        for i in range(2):
            ball(.134+k*(.203-i*.024),-.614,.277-i*.053,.062,.021,.014,red,-k*.431)
    ball(.134,-.661,.238,.051,.038,.029,black)
    ball(.134,-.657,.539,.04,.031,.071,gold)
    # Inlaid faceplate, knotted sash and gold-laced lamellar armour.
    for k in (-1,1):
        for j in range(3):
            ball(-.089+.175*k,-.274,-.134-j*.094,.02,.015,.017,rim)
            ball(.134+k*(.093+j*.038),-.651,.49+.026*j,.022,.014,.012,red,-k*.6)
        horn((-.289,-.301,-.208),(-.56,-.249,-.44-k*.093),.064,indigo)
        ball(-.394,-.241,-.42+k*.054,.063,.049,.049,gold)
    ball(-.126,-.326,-.273,.103,.04,.1,gold)
    ball(-.126,-.357,-.273,.076,.028,.073,black)
    ball(-.126,-.385,-.273,.043,.021,.041,violet)
    for j in range(3):
        ball(-.302-j*.079,-.303,-.009-j*.031,.122,.054,.076,indigo,.221)
        ball(-.341-j*.079,-.348,-.036-j*.031,.101,.026,.014,gold,.221)
    before=set(rig.children)
    limb((0,0,0),(.464,0,.017),.138,indigo)
    limb((.469,0,.019),(.889,0,.116),.137,black)
    ball(.462,0,.017,.079,.159,.149,gold)
    ball(.934,0,.138,.121,.102,.091,black)
    arm=[(o,o.location.copy(),o.rotation_euler.copy()) for o in rig.children if o not in before]
    from mathutils import Matrix
    def throw(u,a):
        m=Matrix.Rotation(-2.16+u*2.05,3,'Y')
        for o,p,rot in arm:
            o.location=Vector((.09,.123,.05))+m@p
            o.rotation_euler=(m@rot.to_matrix()).to_euler()
    return throw
