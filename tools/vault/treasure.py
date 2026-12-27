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
part('Coffer')
box((0,0,.34),(1.41,.91,.61),shade,.082)
for i in range(3):box((0,0,.205+i*.143),(1.435,.94,.136),teal,.019)
for h,w,d,t,m in [(.084,1.51,.99,.13,gold),(.149,1.47,.96,.025,pearl),(.573,1.47,.96,.086,copper),(.626,1.53,1,.057,pale),(.664,1.47,.96,.03,pearl)]:
 box((0,0,h),(w,d,t),m,.012)
box((0,0,.681),(1.31,.81,.023),velvet,.011)
for i in range(32):
 x=(i%8-3.5)*.147;y=(i//8-1.5)*.185
 cyl((x,y,.705+.019*cos(i*2)),.103,.036,pale if i%3 else gold,(.21*sin(i),.17*cos(i),0),10,.006)
for s in (-1,1):
 box((s*.583,0,.361),(.159,1,.56),gold,.025)
 for d in (-1,1):
  box((s*.583,d*.496,.36),(.08,.023,.405),copper,.01)
  for h in (.211,.501):ball((s*.583,d*.514,h),(.039,.022,.039),pearl,8)
  box((s*.63,d*.394,.093),(.253,.234,.177),brass,.033)
  box((s*.63,d*.394,.115),(.264,.247,.078),gold,.016)
  plate([(s*x,h) for x,h in [(.13,.29),(.41,.43),(.49,.51),(.42,.31),(.24,.25)]],-.492 if d<0 else .476,.016,pale,.004)
 cyl((s*.721,0,.36),.137,.055,gold,X,8,.01)
 tor((s*.768,0,.28),.134,.027,amber,(0,pi/2,0),16)
 cyl((s*.419,.47,.67),.06,.306,brass,X,12,.01)
part('Canopy')
# Hinge at y=.47, z=.67. Curved ribs run over the lid.
def vault(x,w,r,m):
 points=[(x+side*w/2,-.47+.477*cos(i*pi/16)*r,.036+.381*sin(i*pi/16)*r) for side in (-1,1) for i in range(17)]
 faces=[(i,i+17,i+18,i+1) for i in range(16)]
 faces.extend([tuple(range(16,-1,-1)),tuple(range(17,34)),(0,16,33,17)])
 mesh('Arch',points,[tuple(reversed(f)) for f in faces],Z,m,bev=.007)
vault(0,1.43,1,teal)
for x in (-.67,-.491,0,.491,.67):
 vault(x,.119,1.064,gold)
 vault(x,.056,1.08,pearl if x==0 else amber)
 for i in (2,5,8,11,14):
  a=i*pi/16
  ball((x,-.47+.517*cos(a),.036+.411*sin(a)),(.026,)*3,pearl,8)
box((0,-.47,.039),(1.51,1.044,.078),gold,.015)
box((0,-.47,-.004),(1.27,.804,.037),velvet,.012)
for s in (-1,1):
 cyl((s*.729,-.47,.182),.132,.052,gold,X,8,.009)
 cyl((s*.758,-.47,.182),.088,.022,shade,X,8,.004)
part('Seal')
for d,r,m in [(0,.263,brass),(-.031,.239,pearl),(-.053,.202,shade)]:
 cyl((0,d,0),r,.046,m,F,8,.009)
plate([(-.147,.086),(-.064,.014),(0,.126),(.064,.014),(.147,.086),(.102,-.066),(-.102,-.066)],-.099,.029,pale,.008)
box((0,-.089,-.102),(.193,.026,.028),gold,.005)
ball((0,-.115,-.008),(.036,.024,.052),ruby,8)
