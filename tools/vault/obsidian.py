# A sentient geode. Rings of dark metal wrap around a crystal lens and heart.
rock=mat('Basalt','332D59',.46,.3)
edge=mat('Iridescent steel','ACA8F0',.72,.22)
night=mat('Black glass','18132B',.39,.25)
indigo=mat('Indigo','544399',.57,.26)
violet=mat('Crystal','803AE8',.39,.21)
quartz=mat('Quartz','C790FF',.42,.23)
lilac=mat('Ion','B956FF',.21,.23,'AD22FF',2.1)
beam=mat('Starlight','63F4FF',.15,.2,'38DFFF',3)
def prism(p,r,h,tilt=0,lean=0,m=violet):
 o=lathe(p,[(0,.63*r),(.23*h,r),(.67*h,.78*r),(h,.012)],m,5,(lean,tilt,0),.86)
 for a in [indigo,quartz,edge]:o.data.materials.append(a)
 for i,f in enumerate(o.data.polygons):
  f.use_smooth=False
  f.material_index=[1,0,1,0,3,0,1,0,0,1,2,0,2,0,2,1,1][i]
def lens(p,r):
 x,y,z=p
 cyl(p,r,.19,night,F,20,.04)
 tor((x,y-.09,z),r*.82,r*.108,edge,F,20)
 ball((x,y-.11,z),(r*.73,r*.42,r*.73),violet,16)
 tor((x,y-.26,z),r*.47,r*.075,lilac,F,16)
origin=chest=empty('Chest',Z,root)
ball((0,0,1.65),(.84,.62,.54),night,20)
lathe(Z,[(1.45,.69),(1.87,.77),(2.16,1.03),(2.74,1.29),(3.22,1.02),(3.31,.64)],night,20,sy=.72)
for z,r,m in [(1.48,.8,indigo),(1.6,.84,rock),(1.69,.81,lilac),(1.78,.84,edge)]:
 cyl((0,0,z),r,.11,m,Z,16,.025).scale.y=.83
lathe(Z,[(1.88,.76),(2,.91),(2.23,1.15),(2.56,1.29),(2.88,1.27),(3.14,1.19),(3.33,.98),(3.42,.67)],indigo,28,sy=.8)
for s in [-1,1]:
 for i in range(3):
  # Overlapping curved ribs, each recessed farther toward the hips.
  x=s*(.61-.052*i);z=2.76-.217*i
  o=ball((x,-.74+.055*i,z),(.716-.064*i,.235,.189),[edge,rock,night][i],16)
  o.rotation_euler=(0,-s*.5,s*.41)
 box((s*.77,-.926,2.74),(.387,.093,.061),beam,.028,(0,-s*.48,s*.46))
lens((0,-1.016,2.46),.536)
for w,y,m in [(.236,-1.298,rock),(.169,-1.351,beam),(.088,-1.401,heart)]:
 plate([(0,2.46+1.35*w),(w,2.46),(0,2.46-1.35*w),(-w,2.46)],y,.14,m,.021)
origin=empty('Crest',Z,chest)
for s in [-1,1]:
 for j in range(3):prism((s*(.42+j*.33),.56,2.9),.29,1.66-.23*j,s*(.28+.26*j),-.25)
origin=empty('Helmet',(0,-.534,3.52),chest)
ball(Z,(.82,.74,.766),rock,32)
lathe(Z,[(-.09,.832),(.08,.867),(.34,.788),(.56,.611),(.75,.325),(.8,.048)],indigo,32,sy=.925)
# Deep socket, polished floating iris and a narrow pupil.
cyl((0,-.549,-.078),.623,.34,night,F,24,.052)
tor((0,-.69,-.078),.548,.073,edge,F)
tor((0,-.745,-.078),.443,.041,violet,F)
ball((0,-.756,-.078),(.39,.213,.378),night,24)
helmet=origin
origin=empty('Iris',(0,-.91,-.078),helmet)
tor(Z,.283,.034,lilac,F,24)
ball((0,-.017,.001),(.221,.116,.27),beam,24)
ball((0,-.121,.001),(.078,.046,.197),night,16)
ball((-.085,-.165,.108),(.047,.022,.047),heart,12)
for i in range(8):
 a=i*tau/8
 box((.338*sin(a),.018,.338*cos(a)),(.034,.043,.084 if i%2 else .117),beam if i%2 else lilac,.01,(0,a,0))
origin=helmet
for s in [-1,1]:
 cyl((s*.76,0,.027),.279,.23,night,X,16)
 cyl((s*.869,0,.027),.196,.088,edge,X,16)
 cyl((s*.919,0,.027),.127,.048,lilac,X,16)
 plate([(s*x,z) for x,z in [(0,.291),(.58,.616),(.889,.65),(.736,.29),(.465,.231),(0,.127)]],-.935,.29,rock,.063,.66)
 plate([(s*.078,.266),(s*.734,.546),(s*.512,.354)],-.949,.12,edge,.018,.62)
 ball((s*.539,-.449,-.327),(.215,.25,.43),indigo,16).rotation_euler.y=-s*.42
 prism((s*.58,.023,.354),.21,.89,s*.61,-.29)
plate([(0,.367),(-.124,.554),(0,.748),(.124,.554)],-.626,.28,quartz,.023)
for s in [-1,1]:
 origin=empty('Leg '+str(s),(s*.607,0,0),root)
 origin.rotation_euler.z=s*.135
 lathe(Z,[(.08,.44),(.5,.58),(.94,.41),(1.45,.36)],rock,18)
 box((0,-.2,.24),(.98,1.21,.46),night,.147)
 box((0,-.19,.33),(1,1.23,.139),indigo,.065)
 box((0,-.19,.497),(.977,1.16,.388),rock,.152)
 for j in range(3):prism(((j-1)*.294,-.49,.402),.166,.493,0,2.04,edge)
 cyl((0,0,.756),.522,.148,edge,Z,20)
 ball((0,-.36,.925),(.46,.31,.364),indigo,20)
 plate([(-.134,.926),(0,1.118),(.134,.926),(0,.751)],-.697,.129,quartz,.034)
 origin=empty('Shoulder '+str(s),(s*1.39,0,3.02),chest)
 origin.rotation_euler.y=s*.38
 ball(Z,(.832,.826,.79),night,24)
 lathe(Z,[(-.12,.906),(.03,.924),(.236,.888),(.436,.791),(.644,.597),(.769,.394),(.83,.13)],indigo,32)
 for z,r,h,m in [(-.125,.933,.135,edge),(-.216,.853,.069,lilac),(-.318,.789,.137,rock)]:
  cyl((0,0,z),r,h,m,Z,28,.028)
 for j in [-1,0,1]:
  prism((s*.37,.4*j,.374),.27,1.014-.29*abs(j),s*.497,-.46*j)
 for j in [-1,0,1]:
  a=.48*j
  ball((.902*sin(a),-.902*cos(a),.097),(.074,.074,.074),edge,12)
 cyl((s*.85,0,.042),.339,.19,night,X,16,.031)
 cyl((s*.948,0,.042),.247,.086,edge,X,16)
 cyl((s*.991,0,.042),.172,.066,violet,X,6)
 origin=empty('Upper arm '+str(s),(s*1.38,0,2.97),chest)
 origin.rotation_euler=(-.08,-s*.54,0)
 cyl((0,0,-.55),.39,.9,rock,Z,16)
 ball((0,0,-.91),(.45,.45,.45),night,16)
 origin=empty('Gauntlet '+str(s),(0,0,-.91),origin)
 origin.rotation_euler=(-.91 if s>0 else -.56,s*.24,0)
 lathe(Z,[(-1,.54),(-.83,.68),(-.59,.728),(-.38,.66),(-.13,.41)],indigo,28)
 for z,r,h,m in [(-.97,.694,.16,rock),(-.887,.737,.074,edge),(-.77,.733,.087,violet),(-.71,.73,.044,beam),(-.33,.685,.16,rock),(-.23,.659,.074,edge)]:
  cyl((0,0,z),r,h,m,Z,24,.018)
 for j in [-1,0,1]:prism((s*.43,.34*j,-.79),.223,1.04-.22*abs(j),s*.721,j*.18)
 lens((0,-.64,-.537),.252)
 origin=empty('Fist '+str(s),(0,0,-.98),origin)
 box((0,0,-.17),(1.09,.815,.596),night,.151)
 for j in [-1,0,1]:
  box((.36*j,-.244,-.31),(.351,.533,.512),rock,.094)
  box((.36*j,-.48,-.286),(.304,.124,.257),indigo,.049)
  prism((.36*j,-.32,-.434),.185,.54-.075*abs(j),-j*.12,pi-.46)
 prism((-s*.39,-.09,-.09),.24,.68,s*2.63,-.3)
