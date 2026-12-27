# Skybound Kingdom. Use metres, Z up, the same vertex palette and bevels as the Guardians.
root.name='Landscape'
cream=mat('Travertine','FFE5B9')
sand=mat('Honey stone','E6A668')
white=mat('Pearl','FFF5DB')
sea=mat('Lagoon','057E89')
night=mat('Peacock','073354')
aqua=mat('Pool','25CBD2')
glint=mat('Sun glass','FFF59D',em='FFDC68')
def section(name):
 global origin
 origin=empty(name,Z,root)
def flat(o):
 for f in o.data.polygons:f.use_smooth=False
 return o
def polar(a,r,w=0):
 return (cos(a)*r-sin(a)*w,sin(a)*r+cos(a)*w)
def mosaic(points,z,m):
 return flat(mesh('Marquetry',[(x,y,z) for x,y in points],[tuple(range(len(points)))],Z,m))
def band(r,w,z,m,n=96):
 pts=[(*polar(tau*j/n,d),z) for d in [r,r+w] for j in range(n)]
 flat(mesh('Border',pts,[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)],Z,m))
def shard(x,y,z,w,l,m):
 mosaic([(x-w,y),(x,y-l),(x+w,y),(x,y+l)],z,m)
section('Causeway')
# 13m by 11.3m including edge rails. Keep the centre open and the tips flush.
box((0,0,-.71),(11.3,13,1.32),sand,.13)
for j in range(10):
 y=(j-4.5)*1.3
 for s in [-1,1]:
  box((s*3.55,y,-.19),(3.62,1.295,.35),[cream,white,cream][(j+int(s))%3],.038)
 box((0,y,-.14),(3.55,1.295,.293),sea if j%2 else night,.021)
 shard(0,y,.016,.78,.59,gold)
 shard(0,y,.018,.51,.44,pale if j%3==0 else sea)
for s in [-1,1]:
 for x,w,m in [(1.76,.17,gold),(2.06,.12,night),(4.99,.19,amber)]:
  box((s*x,0,-.06),(w,13,.16),m,.029)
 x=s*5.56
 for z,w,h,m in [(-.97,.65,.4,night),(-.68,.72,.14,gold),(.05,.64,.36,cream),(.55,.43,.19,sea),(.71,.57,.15,pale)]:
  box((x,0,z),(w,13,h),m,.05)
 for j in range(-6,7):
  box((x,j,.39),(.26,.36,.43),sand,.04)
 # Segmented arch and a suspended keystone below each handrail.
 for j in range(13):
  a=(j+.5)*pi/13
  box((x,-5.09*cos(a),-6.46+5.09*sin(a)),(.84,1.24,1.52),cream if j%2 else sand,.065,(pi/2-a,0,0))
  box((x+s*.41,-4.56*cos(a),-6.46+4.56*sin(a)),(.22,1.12,.24),gold,.025,(pi/2-a,0,0))
 for side in [-1,1]:
  y=side*4.77
  lathe((x,y,0),[(-7,.22),(-5.8,1.08),(-1.2,.82),(-.45,1.07),(.2,.78),(1.47,.64)],cream,8)
  for z,r,d,m in [(-5.29,1.12,.29,gold),(.34,.83,.21,gold),(.89,.72,.84,night),(1.34,.87,.22,pale),(1.54,.66,.19,gold)]:
   cyl((x,y,z),r,d,m,n=8)
  ball((x,y,1.94),(.49,.49,.63),glint,10)
  for k in range(4):
   a=k*pi/2
   box((x+.49*cos(a),y+.49*sin(a),1.88),(.14,.14,.85),gold,.04,(0,-.23,a))
  lathe((x,y,2.27),[(0,.56),(.21,.43),(.65,.05)],gold,8)
 cyl((x+s*.58,0,-1.13),1.06,.38,night,X,12)
 tor((x+s*.8,0,-1.13),.89,.11,pale,X,16)
 box((x+s*.84,0,-1.13),(.24,.87,.87),gold,.06,(pi/4,0,0))

section('Paving')
# Stagger the joints between rings. One mesh per stone colour.
travertine=[mat('Shell','DFAB8F'),mat('Apricot','EDC19D'),mat('Blush','E3B29B'),mat('Sunstone','F4D0AD')]
def pavement(start,width,rows,z):
 for k,m in enumerate(travertine):
  pts=[];faces=[]
  for j in range(rows):
   r=start+j*width
   n=max(12,round((r+.5)*4))
   for i in range(n):
    if (i*3+j+i//3+j//2)%4!=k:continue
    a=tau*(i+.5*(j%2))/n
    u=len(pts)
    for d,s in [(r+.014,.01),(r+width-.014,.01),(r+width-.014,.99),(r+.014,.99)]:
     pts.append((*polar(a+tau*s/n,d),z))
    faces.append((u,u+1,u+2,u+3))
  flat(mesh('Ashlar',pts,faces,Z,m))
pavement(.6,1,14,-.009)
section('Compass')
for r,w,z,m in [(7.39,.25,.006,amber),(7.43,.14,.008,gold),(6.42,.97,.002,sea),(6.21,.21,.006,gold),(6.27,.04,.008,pale),(1.23,.26,.017,amber)]:
 band(r,w,z,m)
for i in range(32):
 a=i*tau/32
 mosaic([polar(a,r,w) for r,w in [(6.49,0),(6.9,-.16),(7.32,0),(6.9,.16)]],.01,gold)
for i in range(8):
 a=i*pi/4
 d=7.96 if i%2==0 else 5.86
 w=1.15 if i%2==0 else .84
 for z,m,t in [(.012,amber,0),(.014,gold,.1)]:
  mosaic([polar(a,r,s) for r,s in [(.54,0),(1.99,t-w),(d-t,0),(1.99,w-t)]],z,m)
 for side,m in [(-1,night),(1,pale)]:
  mosaic([polar(a,r,s) for r,s in [(.84,0),(2,side*(w-.22)),(d-.6,0)]][::-side],.016,m)
flat(lathe(Z,[(.018,1.33),(.048,1.26),(.055,1.05),(.086,.81),(.095,.32)],gold,32))
band(1.05,.09,.056,pale)
for r in [8,10.03,14.31,14.52]:band(r,.07,.002,gold)
for s in [-1,1]:
 for h,r,m in [(.022,2.09,amber),(.045,1.98,gold),(.057,1.8,cream),(.061,1.52,sand)]:
  cyl((s*10,1.85,h-.05),r,.1,m,n=40)
# Continue the vault's enamel motif out to each of the eight approaches.
for i in range(8):
 a=i*pi/4
 w=2.88 if i%2==0 else 3.38
 for side in [-1,1]:
  for inset,thick,m in [(.27,.13,sea),(.49,.06,gold)]:
   v=(w-inset)*side
   mosaic([polar(a,r,v+t) for r,t in [(16,-thick),(26.9,-thick),(26.9,thick),(16,thick)]],.008,m)
 for j in range(3):
  u=19.8+2.13*j
  for size,z,m in [(1,.01,gold),(.76,.014,sea),(.37,.018,pale)]:
   mosaic([polar(a,u+size*d,size*t) for d,t in [(-1,0),(0,-.62),(1,0),(0,.62)]],z,m)
 for side in [-1,1]:
  a2=a+pi/8+side*.17
  x,y=polar(a2,28.95)
  lathe((x,y,0),[(-6,.04),(-3,.66),(-1,.76),(-.31,.57)],sea,8)
  cyl((x,y,-2.76),.76,.21,gold,n=8,bv=.02)
  cyl((x,y,-1.06),.84,.21,pale,n=8,bv=.02)

# Rounded flights wrap from the centre approach to the flanking paths.
l=json.loads(os.environ['VAULT_LEVELS'])
for name,key in [('Prize steps','dais'),('Lookout','lookout')]:
 section(name)
 cfg=l[key]
 profile=[]
 for j in range(cfg['n']):
  r=cfg['r']-j*cfg['run']
  h=(j+.5)*cfg['rise']
  profile.extend([(h-cfg['rise'],r),(h-.035,r),(h,r-.035)])
  band(r-.096,.055,h+.003,gold if j%3 else amber,64)
  if j%3==0:
   for i in range(16):
    mosaic([polar(i*pi/8,r-u,t) for u,t in [(.27,0),(.19,-.08),(.11,0),(.19,.08)]],h+.004,sea)
 profile.append((cfg['rise']*cfg['n'],r-cfg['run']))
 flat(lathe(Z,profile,cream,64))
 if key=='dais':
  pavement(5.5,.8,3,.01)
  for r in [4.24,5.4,7.9]:band(r,.075,.013,gold)
section('Grand stair')
def tread(r,z,base,m):
 contour=[(l['half']+r,32)]
 for s in (1,-1):
  for j in range(17):
   a=j*pi/32
   contour.append((s*(l['half']+r*cos(a)),l['axis']-r*sin(a)))
 contour.append((-l['half']-r,32))
 n=len(contour)
 faces=[tuple(reversed(range(n,2*n)))]
 for i in range(n):
  k=(i+1)%n
  faces.append((k,i,i+n,k+n))
 flat(mesh('Tread',[(x,y,h) for h in (base,z) for x,y in contour],faces,Z,m))
for j in range(2*l['steps']):
 inset=j*l['run']+(l['landing'] if j>=l['steps'] else 0)
 r=l['radius']-inset
 z=(j+.5)*l['rise']
 tread(r,z-.048,z-.24,sand)
 tread(r+.018,z-.016,z-.055,gold)
 tread(r,z,z-.018,white if j%2 else cream)
 if j in (l['steps']-1,2*l['steps']-1):
  tread(r-.28,z+.012,z,cream)
  for s in [-1,1]:
   for i in range(8):
    a=(i+.5)*pi/16
    shard(s*(l['half']+(r-.95)*cos(a)),l['axis']-(r-.95)*sin(a),z+.023,.34,.35,gold)
 for s in [-1,1]:
  x=s*(l['half']-.14)
  box((x,l['axis']-r+.18,z+.012),(.22,.34,.037),gold,.008)
# A shining pool and jewel socket on the top landing, behind the passage.
for i,(r,h,m) in enumerate([(2.8,2.76,amber),(2.63,2.79,gold),(2.46,2.81,pale),(2.17,2.82,gold)]):
 cyl((0,27.7,h-.1),r,.2,m,n=48)
for r,m in [(2.51,glint),(1.82,glint),(1.66,pale)]:
 tor((0,27.7,2.83),r,.046,m,n=48)

section('Crag')
# A tapering mass of broken strata with buttresses around the rim.
rocks=[mat('Stratum',h) for h in ['35264B','554166','85647B','BC8380','E4AC86','FFDBA6']]
def basalt(p,profile,n,seed):
 pts=[]
 for j,(z,r) in enumerate(profile):
  for k in range(n):
   a=tau*k/n
   d=r*(1+.056*sin(k*7.47+seed+j*.66))
   pts.append((*polar(a,d),z+.15*sin(seed+k*2.3+j)))
 faces=[]
 for j in range(len(profile)-1):
  for k in range(n):
   u=j*n+k;v=j*n+(k+1)%n
   faces.append((u,v,v+n,u+n))
 faces.append(tuple(reversed(range(n))))
 faces.append(tuple(range(len(pts)-n,len(pts))))
 o=flat(mesh('Basalt',pts,faces,p,rocks[0]))
 for m in rocks[1:]:o.data.materials.append(m)
 for f in o.data.polygons:f.material_index=min(5,max(0,int(5.7+f.center.z*.45+sin(f.index*3.3)*.56)))
basalt(Z,[(-14,.36),(-11,3.65),(-6.2,7.62),(-2,9.48),(-.33,9.96)],34,8)
for i in range(26):
 a=i*tau/26
 h=4.6+2.36*sin(4.3*i)
 basalt((*polar(a,8.28),0),[(-h-2,.25),(-h,1.05),(-2,1.75),(-.62,1.63)],6,i)
 if i%2==0:
  basalt((*polar(a+.14,5.4),0),[(-h-6,.14),(-h-2,1.04),(-3,1.8)],5,i)
# Offset ridges and ledges break the smooth outline below the retaining wall.
for i in range(36):
 a=tau*i/36
 z=-1.58-.68*sin(i*2.7)
 h=3.6+1.8*cos(i*1.7)
 basalt((*polar(a,9.03+.29*sin(i*1.6)),0),[(z-h,.13),(z-h*.42,.77),(z-.38,1.13),(z,.94)],5,i+43)
 if i%3:
  basalt((*polar(a+.06,7.15),0),[(z-h-4,.08),(z-h,1.14),(z-1,1.33)],5,i+91)
lathe(Z,[(-1.42,9.71),(-.88,10.05),(-.23,10),(-.09,9.93)],sand,64)
for z,r in [(-.93,10),(-.23,9.98)]:tor((0,0,z),r,.072,gold,n=64)

# Reusable folded leaves. The raised midrib catches sunlight separately
# from the two tapered lobes. Batch by colour before baking.
greens=[mat('Ivy',c) for c in ['0B5744','168758','58B836','A5DA47']]
petals=[mat('Azalea',c) for c in ['E21D66','FF7397','FFD3A3']]
def garden():
 global foliage
 foliage={}
def leaf(p,a,l,w,h,m):
 pts,faces=foliage.setdefault(m,([],[]))
 i=len(pts)
 for u,v,z in [(0,0,0),(.4,-1,.58),(.49,0,.86),(.4,1,.58),(.76,-.63,.72),(.76,.63,.72),(1,0,1)]:
  x,y=polar(a,u*l,v*w)
  pts.append((p[0]+x,p[1]+y,p[2]+h*z+(.58*w if v==0 and 0<u<1 else 0)))
 for f in [(0,1,2),(0,2,3),(1,4,2),(2,5,3),(2,4,6),(2,6,5)]:
  faces.append(tuple(i+j for j in f))
def bloom(p,s,i):
 for j in range(5):leaf(p,i+j*tau/5,.17*s,.089*s,.08*s,petals[i%3])
 ball((p[0],p[1],p[2]+.044*s),(.067*s,.067*s,.076*s),pale,6)
def plant(p,s,i):
 for j in range(10):
  leaf(p,i+j*2.4,(.52-.028*j)*s,.14*s,(.14+.042*j+.07*cos(i+j))*s,greens[(j//3+i%2)%4])
def finish_garden():
 for m,(pts,faces) in foliage.items():flat(mesh('Leaves',pts,faces,Z,m))
section('Parterre')
for z,w,d,h,m in [(.085,3.6,1.02,.2,sand),(.36,3.48,.91,.46,cream),(.59,3.52,.99,.09,gold),(.66,3.61,1.04,.12,white),(.72,3.28,.82,.08,greens[0])]:
 box((0,0,z),(w,d,h),m,.036)
for s in [-1,1]:
 for z,w,h,m in [(.42,.51,.84,cream),(.72,.55,.08,gold),(.87,.64,.19,white)]:
  box((1.73*s,0,z),(w,1.15,h),m,.044)
garden()
for i in range(8):
 x=-1.39+i*.392
 plant((x,.09*sin(i*3.9),.73),.83+.22*sin(i*2),i)
 for j in range(2):bloom((x+.19*j,-.22+j*.38,1.03+.08*cos(i*2.1+j)),.79+.33*sin(i+j),i%2 if j else (i//3)%3)
finish_garden()
section('Ivy cascade')
garden()
for j in range(6):
 x=(j-2.5)*.41
 plant((x,0,-.15),1.14,j)
 for i in range(6+int(4*cos(j*2.5))):
  p=(x+.19*sin(i*.87+j),-.24-.1*cos(i),-.26-i*.43)
  for side in [-1,1]:leaf(p,-pi/2+side*.98,.32,.19,-.62,greens[(i+j)%3])
  if i<2 and j%2:bloom(p,1,j)
finish_garden()
# Recessed, stepped voussoirs in front of the cliff. The water exits
# under the keystone, between the two projecting piers.
section('Aqueduct')
box((0,-.13,-3.24),(3.56,.44,3.16),night,.08)
for j in range(13):
 a=(j+.5)*pi/13
 for r,w,d,m in [(2.03,.61,.84,cream if j%3 else sand),(1.69,.12,.96,gold)]:
  box((r*cos(a),-.44,-3.15+r*sin(a)),(w,d,2*r*sin(pi/26)),m,.023,(0,-a,0))
box((0,-.68,-1.09),(.68,.76,1.06),white,.08)
box((0,-1.09,-1.08),(.32,.08,.32),gold,.022,(0,pi/4,0))
for s in [-1,1]:
 x=2.06*s
 for z,w,h,m in [(-4.94,.74,3.78,sand),(-3.3,.95,.25,cream),(-3.13,1,.11,gold),(-6.59,.93,.26,cream)]:
  box((x,-.36,z),(w,1.18,h),m,.042)
 lathe((x,-.36,0),[(-8.93,.045),(-7.36,.46),(-6.7,.56)],rocks[2],6)
box((0,-.45,-3.67),(3.58,1.35,.31),cream,.055)

section('Boughs')
bark=mat('Cedar','873F25')
for j in range(5):
 a=tau*j/5
 lathe((.27*cos(a),.27*sin(a),.2),[(-.46,.18),(.06,.17),(.52,.11)],bark,6,(0,-.71,a))
lathe(Z,[(-.1,.39),(.5,.24),(1.27,.21),(2.66,.14),(3.43,.07)],bark,8)
for i in range(5):
 a=i*2.4
 lathe((.43*cos(a),.43*sin(a),2.18+i*.16),[(-.84,.14),(.75,.069)],bark,6,(0,.66,a))
section('Crown foliage')
# Neutral values are remapped to each garden's leaf palette by the renderer.
leaves=[mat('Leaves',h) for h in ['858585','BBBBBB','EEEEEE','FFFFFF']]
for i in range(13):
 a=2.4*i;r=1.12 if i<8 else .63 if i<12 else 0
 z=3.18+(.32*sin(i*4) if i<8 else .76 if i<12 else 1.33)
 p=(r*cos(a),r*sin(a),z)
 b.ops.mesh.primitive_ico_sphere_add(subdivisions=2)
 o=b.context.object;o.scale=(1.04,.97,.88)
 flat(finish(o,'Blossoms',p,leaves[1 if i<8 else 2],(a*.14,a*.26,a)))
 for m in leaves:o.data.materials.append(m)
 for f in o.data.polygons:
  f.material_index=1+min(3,max(0,int(1.16+f.center.z*1.6+(z-3.2)*.68+.38*sin(f.index*4))))
# Smaller scallops and pale tips break up the silhouette of the main canopy.
for i in range(26):
 a=i*2.4
 r=1.96 if i%2 else 1.62
 z=3.16+.47*sin(4*i) if i%2 else 4.01+.36*cos(i)
 b.ops.mesh.primitive_ico_sphere_add(subdivisions=1)
 o=b.context.object;o.scale=(.41,.33,.37)
 flat(finish(o,'Tips',(*polar(a,r),z),leaves[2+i%2],(0,.37,a)))
section('Spillway')
# One curved, fluted curtain. The first row is tucked behind the lip.
pts=[];faces=[]
for j,(z,d) in enumerate([(0,-.42),(.025,.06),(-.18,.44),(-.66,.73),(-1.54,.92),(-3,1.16),(-7,1.63),(-12,1.93),(-17,2.64),(-20,3.2)]):
 for i in range(25):
  x=i/24-.5
  pts.append((x*4,-d+.12*sin(i*1.84)+.22*x*x,z))
  if i*j:
   u=j*25+i
   faces.append((u-26,u-1,u,u-25))
mesh('Flow',pts,faces,Z,aqua)
section('Foam')
for j in range(16):
 x=3.95*(j/15-.5)
 ball((x,-.41+.15*sin(j*4),-.21+.11*cos(j*1.7)),(.28,.28,.29+.12*sin(j*2)),white,6)
for ob in sc.objects:
 for mod in ob.modifiers:
  if mod.type=='BEVEL':mod.segments=1
