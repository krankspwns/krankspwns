# Front is -Y. Lid and lock are built in hinge-local coordinates.
root.name='Treasures'
def part(name):
 global origin
 origin=empty(name,Z,root)
teal=mat('Lagoon','086178')
shade=mat('Deep lacquer','08253D')
pearl=mat('Gold edge','FFE69B')
copper=mat('Recess','994017')
ruby=mat('Heart','F82161')
velvet=mat('Velvet','631544')
part('Brilliant')
pts=[(0,0,-1)];faces=[];tones=[]
for j,(r,z,turn) in enumerate([(.71,-.32,.5),(.99,.135,0),(1,.215,0),(.83,.47,.5),(.52,.72,0)]):
 for i in range(10):
  a=(i+turn)*tau/10
  pts.append((r*cos(a),r*sin(a),z))
  u=1+j*10+i;v=1+j*10+(i+1)%10
  if not j:faces.append((0,v,u));tones.append(i%3)
  elif j==2:faces.append((u-10,v-10,v,u));tones.append(5)
  else:
   if j in (1,4):u=1+j*10+(i+1)%10;v=1+j*10+(i+2)%10
   faces.extend([(1+(j-1)*10+i,1+(j-1)*10+(i+1)%10,u),(1+(j-1)*10+(i+1)%10,v,u)])
   tones.extend([(i+j)%4,2+(3*i+j)%4])
faces.append(tuple(range(41,51)));tones.append(3)
palette=[mat('Prism',c*3) for c in ['39','61','91','B0','DE','FF']]
gem=mesh('Crown cut',pts,faces,Z,palette[0])
for m in palette[1:]:gem.data.materials.append(m)
for f,t in zip(gem.data.polygons,tones):f.use_smooth=False;f.material_index=t
# The crown and winged lock should read from the chase camera as well as head-on.
blue=mat('Royal blue','173A99')
navy=mat('Midnight','0A1239')
bronze=mat('Shadow gold','A84708')
sky=mat('Light','52FBFF')
azure=[mat('Star sapphire',c) for c in ['1736B7','006DF1','11D4FF','A1FFFF','F1FFFF']]
def jewel(p,r,rot=Z):
 pts=[];fs=[]
 for z,w in [(0,1),(.33,.76),(.71,.31)]:
  for i in range(8):
   a=i*pi/4
   pts.append((w*r*cos(a),w*r*sin(a)*1.11,z*r))
 for k in (0,8):
  for i in range(8):
   u=k+i;v=k+(i+1)%8
   fs.extend([(u,v,u+8),(u+8,v,v+8)])
 fs.append(tuple(range(16,24)))
 o=mesh('Cabochon',pts,fs,p,azure[0],rot)
 for m in azure[1:]:o.data.materials.append(m)
 for i,f in enumerate(o.data.polygons):
  f.use_smooth=False;f.material_index=([2,3,4,3,2,1,0,1][i//2%8]+i%2)%5 if i<32 else 3
def star(x,y,h,r,m):
 plate([(x+sin(i*pi/4)*r*(.33 if i%2 else 1),h+cos(i*pi/4)*r*(.33 if i%2 else 1)) for i in range(8)],y,.013,m,.002)
part('Coffer')
box((0,0,.35),(1.44,.93,.58),navy,.067)
for h,w,d,t,m in [(.096,1.52,1,.12,bronze),(.14,1.55,1.014,.084,gold),(.189,1.46,.98,.027,pearl),(.37,1.46,.956,.30,blue),(.555,1.5,.99,.066,gold),(.602,1.51,1,.04,sky),(.646,1.55,1.025,.061,pale)]:
 box((0,0,h),(w,d,t),m,min(t*.27,.032))
box((0,0,.681),(1.31,.81,.023),velvet,.011)
for i in range(32):
 x=(i%8-3.5)*.148;y=(i//8-1.5)*.185
 cyl((x,y,.704+.019*cos(i*2)),.103,.036,pale if i%3 else gold,(.21*sin(i),.17*cos(i),0),10,.005)
for j in range(7):jewel((.48*cos(j*2.4),.24*sin(j*2.4),.738),.08,(.22,.14*j,0))
for s in (-1,1):
 for d in (-1,1):
  box((s*.631,d*.4,.098),(.283,.262,.185),gold,.036)
  box((s*.631,d*.4,.166),(.308,.293,.056),pale,.016)
  box((s*.647,d*.403,.36),(.219,.201,.43),gold,.032)
  box((s*.648,d*.5,.359),(.134,.041,.31),bronze,.017)
  for h in (.25,.46):ball((s*.648,d*.53,h),(.033,.022,.033),pearl,8)
  star(.648*s,-.546 if d<0 else .534,.355,.062,pearl)
  # Three overlapping feathers communicate the wing motif from either approach.
  for j in range(3):
   x=.55-.059*j;z=.574-.115*j
   plate([(s*u,v) for u,v in [(.11,z-.09),(x-.1,z-.054),(x,z),(x-.045,z-.108),(x-.12,z-.146),(.125,z-.165)]],-.534+j*.009 if d<0 else .491,.032,[pale,gold,amber][j],.007)
  cyl((s*.732,d*.275,.35),.05,.04,pale,X,6,.004)
 cyl((s*.74,0,.371),.158,.051,gold,X,8,.01)
 cyl((s*.768,0,.371),.116,.018,navy,X,8,.005)
 jewel((s*.78,0,.38),.088,(0,s*pi/2,0))
 tor((s*.804,0,.273),.132,.022,amber,X,16)
 cyl((s*.419,.47,.67),.06,.306,brass,X,12,.01)
cyl((0,.518,.366),.205,.052,gold,F,8,.006)
jewel((0,.554,.366),.158,(-pi/2,0,0))
part('Canopy')
# Hinge at y=.47, z=.67. A jewel and diadem ride the lid as it opens.
def vault(x,w,r,m):
 points=[(x+side*w/2,-.47+.477*cos(i*pi/16)*r,.036+.381*sin(i*pi/16)*r) for side in (-1,1) for i in range(17)]
 faces=[(i,i+17,i+18,i+1) for i in range(16)]
 faces.extend([tuple(range(16,-1,-1)),tuple(range(17,34)),(0,16,33,17)])
 mesh('Arch',points,[tuple(reversed(f)) for f in faces],Z,m,bev=.007)
vault(0,1.43,1,blue)
for s in (-1,1):
 vault(s*.63,.218,1.051,gold)
 vault(s*.63,.121,1.071,bronze)
 vault(s*.45,.034,1.037,pearl)
 for i in (2,5,8,11,14):
  a=i*pi/16
  ball((s*.63,-.47+.517*cos(a),.036+.411*sin(a)),(.032,)*3,pearl,8)
 cyl((s*.729,-.47,.182),.145,.052,gold,X,8,.009)
 jewel((s*.76,-.47,.182),.105,(0,s*pi/2,0))
box((0,-.47,.039),(1.54,1.044,.078),gold,.015)
box((0,-.47,-.004),(1.29,.804,.037),velvet,.012)
# Velvet lining with a recessed compass rose.
cyl((0,-.47,-.026),.254,.02,gold,n=16,bv=.004)
cyl((0,-.47,-.04),.226,.016,navy,n=16,bv=.004)
jewel((0,-.47,-.055),.166,(pi,0,0))
for s in (-1,1):
 for j in range(3):
  box((s*(.334+j*.101),-.47,-.028),(.093,.093,.016),gold,.004,(0,0,pi/4))
# Crown silhouette with five jewel finials.
crest=[(-.37,.33),(-.443,.625),(-.256,.499),(-.2,.67),(-.11,.555),(0,.794),(.11,.555),(.2,.67),(.256,.499),(.443,.625),(.37,.33)]
plate(crest,-.637,.249,gold,.017)
plate([(x*.91,.38+(h-.38)*.83) for x,h in crest],-.659,.028,amber,.009)
for s in (-1,1):
 for x,h in [(.443,.625),(.2,.67)]:ball((s*x,-.52,h),(.05,.127,.05),pearl,10)
 star(s*.24,-.682,.447,.065,pearl)
ball((0,-.52,.794),(.058,.133,.058),pearl,10)
box((0,-.536,.361),(.802,.319,.085),pale,.018)
cyl((0,-.687,.508),.146,.054,pearl,F,8,.01)
jewel((0,-.722,.508),.111,F)
part('Seal')
for d,r,m in [(0,.273,bronze),(-.032,.254,pearl),(-.055,.218,navy),(-.08,.175,gold)]:
 cyl((0,d,0),r,.046,m,F,8,.009)
for i in range(8):
 a=i*pi/4
 ball((.198*cos(a),-.089,.198*sin(a)),(.017,)*3,sky,6)
jewel((0,-.113,0),.149,F)

# Two extra hinge ornaments, sharing the original three shell meshes.
part('Sunflight')
ivory=mat('Porcelain','FFF7CF')
for s in (-1,1):
 for j in range(4):
  x=.95+.093*j;h=.13+.207*j
  wing=[(.59,.06+j*.058),(x-.12,h-.05),(x,h+.032),(x+.048,h+.163),(x-.17,h+.033),(.55,.15+j*.067)]
  plate([(s*u,v) for u,v in wing],-.45+.048*j,.097,gold,.016)
  plate([(s*u,v) for u,v in [(x-.04,h+.064),(x-.18,h-.007),(.65,.121+j*.065),(x-.16,h+.019)]],-.464+.048*j,.022,ivory,.005)
 cyl((s*.742,-.48,.225),.138,.07,pale,F,10,.009)
 cyl((s*.742,-.53,.225),.099,.054,ruby,F,8,.008)
tor((0,-.24,.543),.437,.036,gold,F,28)
for j in range(11):
 a=j*pi/10
 box((.50*cos(a),-.24,.543+.50*sin(a)),(.096 if j%2 else .18,.048,.054),pale,.012,(0,-a,0))

part('Eclipse')
lilac=mat('Moonstone','C59AFF')
ink=mat('Nightglass','391575')
silver=mat('Stardust','EAEBFF')
magenta=mat('Spectral','FE50ED')
for s in (-1,1):
 # Scimitars of moonlight framing a fan of cut amethyst spires.
 arc=[(.38,.31),(.72,.37),(1.02,.69),(1.07,.93),(1.14,.67),(1.04,.33),(.82,.12),(.52,.12)]
 plate([(s*u,h) for u,h in arc],-.54,.125,silver,.016)
 plate([(s*u,h) for u,h in [(.54,.28),(.81,.35),(1.074,.704),(.985,.363),(.79,.19)]],-.558,.033,ink,.008)
 for j in range(3):
  h=[.58,.87,.66][j];x=.39+j*.201
  obj=lathe((s*x,-.26,.21),[(0,.041),(.13,.135),(h-.21,.112),(h,0)],ink,5,(0,s*(.09+j*.095),0))
  for m in (lilac,magenta,silver):obj.data.materials.append(m)
  for k,f in enumerate(obj.data.polygons):
   f.use_smooth=False;f.material_index=[0,2,1,0,1,0,1,2,0,1,1,3,2,1,0][k%15]
 star(s*.855,-.592,.342,.123,magenta)
 star(s*.855,-.607,.342,.081,silver)
tor((0,-.22,.53),.49,.027,lilac,F,32)
star(0,-.26,1.035,.194,magenta)
star(0,-.28,1.035,.13,silver)
