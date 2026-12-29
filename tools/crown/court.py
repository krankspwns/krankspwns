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
        pose=build()
        for i in range(8):
            pose(i/7,tau*i/8)
            s.render.filepath=str(out/f'{name}-{i}.png')
            b.ops.render.render(write_still=True)
        for o in list(rig.children): b.data.objects.remove(o,do_unlink=True)
        rig.rotation_euler=(0,0,0)
    return wrap

@bake('shark',3.9)
def reef():
    ball(-.13,0,.07,1.12,.414,.443,blue)
    ball(-.12,0,-.132,.78,.356,.283,pearl)
    horn((-1.23,0,0),(-.43,0,.026),.075,blue,.33)
    tail=blade([(-.99,.02),(-1.41,.52),(-1.74,.693),(-1.412,.047),(-1.66,-.48),(-1.38,-.346)],0,blue,.093)
    blade([(-.55,.28),(-.47,.61),(-.61,.97),(-.22,.71),(.03,.31)],0,blue,.133)
    blade([(-.5,.77),(-.58,.94),(-.32,.77),(-.085,.48)],-.072,gold)
    for k in (-1,1):
        blade([(-.055,.049),(-.424,-.464),(-.75,-.622),(-.43,-.096)],.37*k,blue,.135)
        for i in range(3):
            ball(.074+.077*i,.407*k,.076,.019,.019,.138,hot,-.35)
    # Independently hinged jaws. Centre of bite = (1.12,-.13).
    jaws=[]
    ball(.422,0,-.13,.261,.287,.244,silk)
    ball(.377,-.154,-.106,.198,.188,.244,blue)
    for k in (-1,1):
        objs=[]
        for j in range(9):
            x=.657+j*.092
            objs.append(horn((x,-.176,-.13+k*.115),(x-.025,-.181,-.13-k*.017),.047,pearl))
        objs.append(ball(1,0,-.13+k*.122,.46,.22,.079,silk))
        objs.append(ball(.929,0,-.13+k*.225,.564,.329,.174,blue if k>0 else pearl))
        if k==1:
            objs.append(ball(.77,0,.193,.471,.33,.19,blue))
            objs.append(ball(.742,-.336,.126,.132,.037,.081,black,-.32))
            objs.append(ball(.782,-.37,.119,.078,.023,.043,fire,-.28))
            objs.append(ball(.702,-.352,.203,.213,.041,.035,gold,.21))
        jaws.extend((o,o.location.copy(),k,o.rotation_euler.y) for o in objs)
    def pose(u,a):
        tail.rotation_euler.z=.34*u
        for obj,p,k,r in jaws:
            obj.rotation_euler.y=r-.394*k*u
            obj.location.z=p.z+k*(p.x-.44)*.416*u
            obj.location.x=p.x-.045*u
    return pose

@bake('dragon',2.12)
def wyrm():
    ball(-.098,0,.06,.46,.306,.375,jade)
    for j in range(5):
        z=.29-j*.123
        horn((-.3,-.12,z),(-.9+.035*j,-.09,z+.3-.128*j),.137,red)
        horn((-.31,-.245,z),(-.75+.026*j,-.16,z+.221-.099*j),.08,gold)
    for k in [-1,1]:
        horn((-.22,k*.119,.266),(-.72,k*.19,.635),.111,rim)
        horn((-.401,k*.142,.437),(-.45,k*.15,.615),.052,gold)
    ball(.345,0,.013,.369,.218,.147,jade)
    ball(.57,0,.052,.156,.238,.128,gold)
    ball(.584,-.22,.084,.045,.019,.033,black)
    ball(.065,-.298,.105,.174,.047,.11,black,.24)
    ball(.103,-.335,.102,.093,.047,.073,fire)
    ball(.119,-.378,.102,.019,.014,.064,black)
    ball(-.014,-.322,.214,.281,.059,.055,gold,.36)
    horn((-.024,-.31,.313),(.195,-.29,.281),.069,rim)
    for i in range(5):
        x=.257+.084*i
        horn((x,-.147,-.069),(x+.018,-.16,-.155-.07*(i==4)),.034,pearl)
    jaw=ball(.34,0,-.196,.346,.158,.081,rim)
    fang=horn((.552,-.135,-.186),(.591,-.138,-.067),.041,pearl)
    def pose(u,a):
        jaw.rotation_euler.y=u*.389
        jaw.location.z=-.196-u*.119
        fang.location.z=-.126-u*.206
    return pose

@bake('kraken',2.88)
def abyss():
    ball(0,0,.11,.629,.424,.749,indigo)
    arms=[]
    for k in (-1,1):
        for i in range(3):
            horn((k*.402,0,.352-.16*i),(k*(.8+.065*i),0,.706-.231*i),.154,indigo)
            ball(k*(.451+.014*i),-.281,.48-i*.133,.079,.054,.049,hot)
        ball(k*.304,-.359,-.066,.26,.072,.177,black,-k*.4)
        ball(k*.312,-.417,-.063,.189,.069,.105,hot,-k*.4)
        ball(k*.318,-.49,-.068,.034,.012,.092,black)
        ball(k*.302,-.39,.078,.335,.052,.068,gold,-k*.35)
        for j in range(3):
            for i in range(13):
                t=i/12
                x=k*(.08+j*.139+t*(.15+j*.245))
                z=-.33-.452*sin(t*2.41)+t*j*.182
                r=.123-.099*t
                o=ball(x,-.27+j*.059,z,r,r,r,indigo)
                arms.append((o,x,z,j,t,k))
                if i%2==0:
                    o=ball(x,-.27+j*.059-r,z,r*.48,.019,r*.36,violet)
                    arms.append((o,x,z,j,t,k))
    for i in range(-2,3):
        horn((i*.138,-.271,.405),(i*.182,-.232,.908-abs(i)*.111),.109,gold)
    ball(0,-.436,.319,.097,.071,.139,violet)
    def pose(u,a):
        for o,x,z,j,t,k in arms:
            o.location.x=x+.101*sin(a+t*5+j)*t
            o.location.z=z+.104*cos(a+t*5+k)*t
    return pose

@bake('eagle',3.63)
def falcon():
    for i in range(-3,4):
        ball(-.895,i*.037,i*.063,.55,.057,.081,pearl,-i*.109)
    ball(-.121,0,.016,.755,.23,.293,indigo)
    ball(.435,0,.11,.4,.28,.313,pearl)
    for j in range(5):
        horn((.343,-.143,.307-.091*j),(-.152,-.215,.419-j*.147),.119,pearl)
    blade([(.637,.19),(.972,.131),(1.114,-.03),(1.077,-.216),(.964,-.098),(.613,-.086)],0,gold,.289)
    ball(.601,-.257,.149,.137,.063,.093,black,.22)
    ball(.644,-.308,.14,.061,.031,.062,fire)
    ball(.549,-.289,.225,.213,.051,.039,rim,.28)
    feathers=[]
    for k in [-1,1]:
        for i in range(10):
            x=.294-i*.087
            z=.925-i*.052
            for length,m,dy in [(1,blue if i%2 else indigo,0),(.79,steel,.052),(.637,gold,.087),(.446,blue,.119)]:
                o=blade([(x,-.061),(x+.149,.242),(x+.086,.49*length),(x-(.677+i*.023)*length,z*length),(x-.15,.251)],k*(.223+dy+i*.006),m,.068)
                feathers.append((o,k,i,k*(.223+dy+i*.006)))
    def pose(u,a):
        for o,k,i,y in feathers:
            angle=1.27+1.065*sin(a-i*.059+k*.26)
            o.rotation_euler.x=-k*angle
            o.location.z=y*k*sin(angle)
            o.location.y=y*(1-cos(angle))
    return pose

def hound(fox):
    coat=pearl if fox else steel
    dark=red if fox else indigo
    tails=[]
    for i in (range(-4,5) if fox else [0]):
        for j in range(10):
            t=j/9
            x=-.6-.996*t+.017*i*i*t
            z=.142+i*.195*t+.088*sin(6*t+i)
            r=.049+.086*sin(t*pi)**.6 if fox else .083+.109*sin(t*pi)**.61
            o=ball(x,abs(i)*.076,z,.191,r,r,dark if j in (6,7) else coat)
            tails.append((o,i,t,z))
    ball(-.059,0,0,.79,.238,.262,dark)
    ball(.398,0,.099,.37,.309,.343,coat)
    for j in range(6):
        horn((.409,-.153,.356-j*.098),(-.117,-.215,.58-.19*j),.117,coat)
    ball(.696,0,.23,.363,.294,.296,coat)
    for y in [-.137,.137]:
        horn((.575,y,.394),(.326+y,y,.818),.156,dark)
        horn((.588,y-.106,.421),(.377+y,y-.076,.713),.075,gold)
    ball(.938,0,.178,.296,.195,.103,coat)
    ball(1.188,0,.216,.079,.117,.061,black)
    ball(.798,-.266,.269,.132,.041,.071,black,.303)
    ball(.828,-.298,.265,.063,.027,.038,fire if fox else hot,.309)
    ball(.659,-.291,.386,.197,.024,.039,dark,.431)
    for i in range(3):
        ball(.562+i*.053,-.295,.13,.019,.017,.079,dark,-.419)
    ball(.441,-.31,-.037,.056,.044,.32,gold,.493)
    ball(.551,-.335,-.24,.109,.059,.126,hot if fox else violet)
    legs=[]
    for k in [-1,1]:
        for side in [-1,1]:
            x=k*.468
            y=side*.171
            o=ball(x,y,-.141,.291,.134,.136,coat)
            paw=ball(x,y,-.298,.154,.121,.099,dark)
            shin=ball(x,y,-.277,.236,.097,.093,gold)
            legs.append((o,paw,shin,k,side,x))
    for i in range(4):
        x=.854+i*.08
        horn((x,-.109,.143),(x,-.097,.025),.036,pearl)
    jaw=ball(.934,0,.043,.256,.148,.067,coat)
    def pose(u,a):
        for o,i,t,z in tails:o.location.z=z+.109*t*sin(a+i*.344+t*4)
        for o,paw,shin,k,side,x in legs:
            v=.704+.587*sin(a+side*.845)
            o.rotation_euler.y=k*v
            paw.location.x=x+k*(.21*cos(v)+.209)
            paw.location.z=-.145-.32*sin(v)
            shin.location.x=paw.location.x-.134*k
            shin.location.z=paw.location.z+.05
            shin.rotation_euler.y=k*(v-.656)
        jaw.rotation_euler.y=u*.64
        jaw.location.z=.043-u*.142
    return pose

bake('wolf',3.72)(lambda:hound(False))
bake('kitsune',3.72)(lambda:hound(True))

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

@bake('ice',2.24)
def rime():
    for j in range(6):
        a=tau*j/6
        for mat,r in [(blue,.302),(hot,.192)]:
            o=blade([(-1,0),(-.421,r),(1,0)],0,mat,.03)
            o.rotation_euler.x=a
        horn((-.421,.303*sin(a),.303*cos(a)),(1,0,0),.017,white)
        horn((-.421,.303*sin(a),.303*cos(a)),(-1,0,0),.018,steel)
        horn((-.443,0,0),(-.829,.341*sin(a),.341*cos(a)),.106,steel,n=6)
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

@bake('thunder',3.45)
def turbine():
    for r,t,m in [(.843,.164,indigo),(.816,.044,gold),(.667,.038,hot),(.506,.083,steel),(.448,.043,hot)]:
        ring(r,t,m,-.21*(1-r))
    for i in range(8):
        a=tau*i/8
        for y,m,f in [(0,blue,1),(-.078,gold,.88),(-.144,hot,.614)]:
            blade([(x*f,z*f) for x,z in [(-.068,.376),(.425,.566),(.74,.77),(.489,.54),(.726,.424),(.021,.273)]],y,m).rotation_euler.y=a
        ball(.87*cos(a),-.149,.87*sin(a),.079,.079,.079,hot)
    ball(0,0,0,.401,.401,.401,white)
    return lambda u,a:setattr(rig,'rotation_euler',(.126,a/8,0))

@bake('blackhole',3.42)
def singularity():
    void=metal('Event horizon',(.00003,.00003,.00005),0)
    void.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0
    ball(0,0,0,.57,.57,.57,void)
    ring(.569,.026,white)
    ring(.611,.032,violet)
    rings=[]
    for j in range(8):
        o=ring(.673+j*.048,.016 if j%2 else .028,[violet,gold,hot,indigo][j%4])
        rings.append((o,j))
    def bend(u,a):
        for o,j in rings:o.rotation_euler=(.29+.064*sin(a+j*.5),-.32,.18*cos(a+j*.75))
    return bend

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
