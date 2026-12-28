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
# Wind-worn lobes with broad shoulders and rounded toes. Keep the top
# course tucked under the walkable edge, independent of the erosion.
rocks=[mat('Stratum',h) for h in ['443756','654861','825D73','AD7C79','DCA889','F5C699']]
def basalt(p,profile,n,seed):
 pts=[];faces=[]
 for j,(z,r) in enumerate(profile):
  t=j/(len(profile)-1)
  lean=.26*sin(seed*6)*(1-t)
  for k in range(n):
   a=tau*k/n
   d=r*(1+.084*sin(3*a+seed+t)+.045*cos(2*a-2*t+seed))
   x,y=polar(a,d)
   pts.append((x+lean,y+.14*cos(seed+3*t),z+.13*sin(seed+2*a+t)))
  if j:
   for k in range(n):
    u=(j-1)*n+k;v=(j-1)*n+(k+1)%n
    faces.append((u,v,v+n,u+n))
 faces.extend([tuple(reversed(range(n))),tuple(range(len(pts)-n,len(pts)))])
 mesh('Basalt',pts,faces,p,rocks[0])
basalt(Z,[(-13.8,1.04),(-13.3,2.15),(-11,4.65),(-6.2,7.62),(-2,9.08),(-.33,9.3)],32,8)
for i in range(22):
 a=tau*i/22+.044*sin(i*4.2)
 h=6.3+1.64*sin(4.3*i)+.72*cos(2*a)
 basalt((*polar(a,8.02),0),[(-h,.39),(-h+.4,1.07),(-h*.64,1.51),(-2,1.98),(-.94,1.87),(-.62,1.47)],10,i)
 if i%2==0:
  basalt((*polar(a+.14,5.4),0),[(-h-5.1,.29),(-h-4.6,.78),(-h-2,1.5),(-3,1.96)],9,i+20)
for i in range(31):
 a=tau*i/31
 z=-1.83-.37*sin(i*2.7)-.23*cos(a*4)
 h=3.35+1.35*cos(i*1.7)
 basalt((*polar(a,9.11+.22*sin(i*1.6)),0),[(z-h,.33),(z-h+.44,.69),(z-h*.42,.98),(z-.43,1.27),(z-.14,1.17),(z,.83)],9,i+43)
 if i%3:
  basalt((*polar(a+.06,7.15),0),[(z-h-3.87,.32),(z-h-3.49,.74),(z-h,1.38),(z-1,1.53)],8,i+91)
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
# Inset enamel and a small sunburst on both sides of each roadside bed.
for side in [-1,1]:
 for d,w,h,m in [(.456,2.94,.365,gold),(.475,2.87,.30,night),(.49,2.74,.252,sea)]:
  box((0,d*side,.365),(w,.036,h),m,.014)
 for i in [-1,0,1]:
  box((i*.31,.52*side,.36),(.18 if i else .276,.045,.18 if i else .276),pale,.012,(0,pi/4,0))
  if not i:box((0,.548*side,.36),(.164,.03,.164),sea,.008,(0,pi/4,0))
 for i in [-1,1]:
  box((i*.91,.519*side,.36),(.83,.03,.035),gold,.009)
# Curved leaf ribbons with a central fold. Broad cupped corollas have a
# rounder tip and a raised outer lip. Batch every strip into the bed mesh.
garden()
canopy=[mat('Laurel',c) for c in ['075347','0A855A','39AE50','8CCC36','B3E559']]
corolla=[mat('Primrose',c) for c in ['FC3373','FF81A6','BA58FA','FFEFCE','FF5B68']]
def blade(p,a,length,width,rise,arch,m,tilt=0,petal=False):
 pts,faces=foliage.setdefault(m,([],[]))
 shape=[(0,.13),(.35,.55),(.66,1),(.84,.90),(.96,.49),(1,.06)] if petal else [(0,.08),(.32,.78),(.62,1),(.86,.58),(1,.025)]
 for n,(u,w) in enumerate(shape):
  row=len(pts)
  for v in [-1,0,1]:
   x,y=polar(a,u*length,w*v*width)
   ridge=width*w*((.18 if v else -.1) if petal else (0 if v else .38))
   pts.append((p[0]+x,p[1]+y,p[2]+arch*sin(pi*u)+rise*u+tilt*y+ridge))
  if n:
   for k in [row-3,row-2]:faces.append((k,k+3,k+4,k+1))
def stalk(p,q,w):
 pts,faces=foliage.setdefault(canopy[1],([],[]))
 start=len(pts)
 for v in (p,q):
  for j in range(4):
   pts.append((v[0]+w*cos(j*pi/2),v[1]+w*sin(j*pi/2),v[2]))
 for j in range(4):
  i=start+j;k=start+(j+1)%4
  faces.append((i,k,k+4,i+4))
def primrose(x,y,z,s,a,m,tilt):
 p=(x,y,z)
 stalk((x+.05*sin(a),y*.72,.745),p,.016)
 for j in range(5):
  blade(p,a+j*tau/5,s,.417*s,.28*s,-.046*s,corolla[m],tilt,True)
 ball((x,y,z+.024),(.32*s,.32*s,.215*s),gold,10)
 for j in range(5):
  dx,dy=polar(a+j*tau/5,.19*s)
  ball((x+dx,y+dy,z+.024+.165*s+dy*tilt),(.066*s,)*3,pale,6)
for i in range(9):
 x=-1.31+i*.327
 for side in [-1,1]:
  p=(x,.19*side,.762)
  for j in range(7):
   a=side*(j*2.4+i*1.1)
   h=.045+j*.038+.05*sin(i*3+j)
   blade(p,a,.4-.026*j,.103+.02*cos(i+j),h,.12+.055*sin(j+i),canopy[(i%2+j//2)])
  # Draping vines soften the straight edge without spilling into the lane.
  if i in (1,4,7):
   for j in range(3):
    blade((x,side*.26,.79),side*(pi/2+(j-1)*.62),.38,.101,-.26+.11*abs(j-1)+.075*sin(i*1.55+j+side),.235,canopy[j+1])
for i in range(5):
 x=-1.15+i*.574
 h=1.205+.062*cos(i*3.1)
 primrose(x,.02*sin(i*4),h,.258+.021*cos(i*4),i*1.37,[0,2,4,2,0][i],.48*cos(i*2))
 for side in [-1,1]:
  primrose(x+.18*side,side*.30,1.157+.019*cos(i*2+side),.156,i*.94,1 if i%2 else 3,-side*.58)
  if i%2:primrose(x-.135*side,side*.34,1.128,.12,-i,3,-side*.52)
for m,(pts,faces) in foliage.items():mesh('Garden',pts,faces,Z,m)
exec(open(os.path.join(os.path.dirname(__file__),'garlands.py')).read())
section('Ivy cascade')
garden()
for j in range(5):
 x=(j-2)*.49
 for k in range(6):
  blade((x,0,-.06),k*2.4+j,.51,.185,.13+.24*cos(k+j),.23,canopy[(k+j)%5])
 garland(foliage,(x,-.24,-.09),j,[5,10,6,8,4][j],.91+.16*cos(j),canopy,corolla)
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
bark=mat('Cedar','804025')
# Sweep a tapered limb through its centreline with continuous wood grain.
def limb(path,n=7):
 pts=[];faces=[]
 for j,(x,y,z,r) in enumerate(path):
  tangent=Vector(path[min(j+1,len(path)-1)][:3])-Vector(path[max(0,j-1)][:3])
  rot=Vector((0,0,1)).rotation_difference(tangent.normalized())
  for k in range(n):
   a=tau*k/n
   pts.append(Vector((x,y,z))+rot@Vector((*polar(a,r*(1+.09*sin(3*a+j*.42))),0)))
   if j:
    u=(j-1)*n+k;v=(j-1)*n+(k+1)%n
    faces.append((u,v,v+n,u+n))
 faces.append(tuple(range(len(pts)-n,len(pts))))
 mesh('Limb',pts,faces,Z,bark)
for j in range(6):
 a=tau*j/6
 limb([(*polar(a,.81+.17*sin(3.8*j)),-.09,.115),(*polar(a,.43),.13,.16),(*polar(a,.21),.57,.12)],6)
limb([(0,0,-.08,.51),(-.05,0,.37,.35),(-.14,.04,1,.264),(.13,0,1.85,.224),(.08,-.06,2.32,.19),(-.32,0,3.04,.13),(-.26,.17,3.9,.065)],10)
tufts=[]
for i in range(8):
 a=i*2.4
 z=2.47+i*.174+.14*cos(3*i)
 r=1.52-.085*i+.22*cos(i*3.1)
 limb([(.02,0,z-1.13,.162),(*polar(a,.53,.14),z-.72,.131),(*polar(a,r*.76,-.07),z-.56,.089),(*polar(a,r),z,.052)])
 limb([(*polar(a,r*.74,-.07),z-.56,.086),(*polar(a,r*.87,.39),z-.32,.059),(*polar(a,r,.62),z+.12,.03)],5)
 tufts.append((*polar(a,r),z,.96+.11*sin(i)))
tufts.append((-.31,.17,4.05,1.16))
section('Crown foliage')
# Overlapping fans of leaves surround irregular, flattened foliage masses.
leaves=[mat('Leaves',h) for h in ['787878','A9A9A9','D8D8D8','FFFFFF']]
garden()
for i,(x,y,z,r) in enumerate(tufts):
 for j in range(4):
  a=i+j*tau/3
  w=r*(.92 if j==0 else .55)
  dx,dy=polar(a,0 if j==0 else .61*r)
  b.ops.mesh.primitive_ico_sphere_add(subdivisions=2 if j==0 else 1)
  o=b.context.object;o.scale=(w*1.1,w,w*.64)
  for v in o.data.vertices:v.co*=1+.11*sin(v.index*4.2+i)
  finish(o,'Cloud',(x+dx,y+dy,z+(.24 if not j else .097*sin(a*2))),leaves[2 if not j else 1],(.15*cos(a),.16*sin(a),a))
 for j in range(12):
  a=j*tau/12+i
  dx,dy=polar(a,.76*r)
  for side in [-1,1]:
   leaf((x+dx,y+dy,z+.12+.13*sin(5*a)),a+side*.36,.49*r,.121,-.17+.18*cos(j),leaves[1+(i+j)%3])
finish_garden()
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
