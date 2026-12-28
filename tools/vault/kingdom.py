# Built in the Guardians' studio, in metres. Front is Blender -Y.
root.name='Skybound'
stone=mat('Honey limestone','E5A973')
ivory=mat('Ivory','FFF1C7')
sand=mat('Sunstone','FFD29A')
sea=mat('Peacock lacquer','026675')
blue=mat('Deep ocean','07314B')
cyan=mat('Aether','55F8FF',em='55F8FF')
fire=mat('Sunlight','FFF377',em='FF9322')
lava=mat('Forge','FF5611',em='FF3700')
jade=mat('Jade','17BA92')
violet=mat('Iolite','5934BC')
ice=mat('Glacier','209FEE')
def section(name,at=Z):
 global origin
 origin=empty(name,at,root)
def polygon(points,front,d,m,bev=.05):
 plate(points,-front,d,m,bev)
def radial(a,points):
 return [(cos(a)*r-sin(a)*w,sin(a)*r+cos(a)*w) for r,w in points]
def shield(x,z,y,s,m):
 polygon([(x+u*s,z+v*s) for u,v in [(-1,.57),(-.45,.1),(0,.91),(.45,.1),(1,.57),(.78,-.45),(-.78,-.45)]],y,.18,m,s*.05)
 box((x,-y,z-.65*s),(1.55*s,.19,.13*s),m,.045)
def face(profile,m,n=56):
 # Turned concentric rings with rounded shoulders and inset shadow lines.
 lathe(Z,[(d,r) for r,d in profile],m,n,F)
def disk(r,y,d,m,n=48):
 cyl((0,-y,0),r,d,m,F,n,min(.062,d*.24))
def gem(p,r,h,colors):
 pts=[]
 for size,level in [(0,-.62),(1,.04),(.97,.12),(.55,.38)]:
  for j in range(8):
   a=j*pi/4+.18
   pts.append((r*size*cos(a),r*size*sin(a),level*h))
 faces=[(0,(j+1)%8+8,j+8) for j in range(8)]
 for ring in (8,16):
  for j in range(8):
   a=j+ring;c=ring+(j+1)%8
   faces.extend([(a,c,c+8),(a,c+8,a+8)])
 faces.append(tuple(range(24,32)))
 o=mesh('Cut jewel',pts,faces,p,colors[0])
 for m in colors[1:]:o.data.materials.append(m)
 for i,f in enumerate(o.data.polygons):
  f.use_smooth=False;f.material_index=(i*3+i//4)%len(colors)
# Split the blue core into irregular triangular planes with a narrow bright arris.
glacier=[mat('Ice vein',c) for c in ['234496','2366C9','14A4E5','38D5FF','87F7FF','DAFDFF','F7FFFF']]
def spire(p,r,h,lean):
 pts=[];faces=[];tones=[]
 seed=p[0]*7+p[1]*5
 for j,(z,w) in enumerate([(-.47,.86),(.27*h,1),(.73*h,.76),(.87*h,.49),(h,.006)]):
  for i in range(7):
   a=i*tau/7+.16*sin(seed)+j*.045
   height=z+(.055*h*cos(seed+i*4+j) if j in (1,2,3) else 0)
   for edge in [0,.044]:
    pts.append((r*w*cos(a+edge),r*w*sin(a+edge),height))
  if not j:continue
  for i in range(7):
   a=(j-1)*14+2*i;c=(j-1)*14+(2*i+2)%14
   faces.extend([(a,a+1,a+15,a+14),(a+1,c,c+14),(a+1,c+14,a+15)])
   tone=[1,2,1,0,2,3,1][i]+j//2
   tones.extend([5 if j<4 else 6,tone,min(6,tone+1+int(sin(i+seed)>0))])
 ob=mesh('Rime',pts,faces,p,glacier[0],(0,lean,0))
 for m in glacier[1:]:ob.data.materials.append(m)
 for f,t in zip(ob.data.polygons,tones):
  f.use_smooth=False;f.material_index=t
def palm(x,side):
 for i in range(9):
  lathe((x+side*.16*i,-1.22,i*1.05),[(-.35,.35),(.82,.49),(1,.52)],brass,8,(0,side*.15,0))
 for i in range(3):ball((x+side*1.4+.54*(i-1),-1.68,8.64+i*.27),(.49,)*3,gold,8)
def arch(r,w,h,front,depth,n,colors):
 for j in range(n):
  a=(j+.5)*pi/n
  p=radial(a,[(r,-r*.48*pi/n),(r+w,-(r+w)*.48*pi/n),(r+w,(r+w)*.48*pi/n),(r,r*.48*pi/n)])
  polygon([(x,z+h) for x,z in p],front,depth,colors[j%len(colors)],min(.085,w*.13))
def pennant(x,z,y,s):
 points=[(-1,1.95),(1,1.95),(1,-1.64),(0,-2.38),(-1,-1.64)]
 for k,d,m in [(1,0,gold),(.92,.12,sea)]:
  polygon([(x+a*s*k,z+b*s*k) for a,b in points],y+d,.16,m)
 shield(x,z-.16*s,y+.28,.71*s,pale)
 box((x,-y,z+1.92*s),(2.52*s,.41,.41),gold,.1)

section('Treasury')
box((0,1,3.3),(35,4,15),stone,.38)
box((0,-1,-2.1),(38,8,4),sand,.48)
for j in range(4):box((0,-4+.45*j,j*.21),(15-j,1.76,.32),ivory,.066)
arch(10.3,2.15,8.7,1.21,4.75,23,[sand,ivory,sand])
arch(10.08,.42,8.7,1.48,.64,19,[gold])

for s in (-1,1):
 for i in range(3):
  x=s*(11.96+i*2.82);z=16-i*2.03;y=-i*.86
  lathe((x,y,0),[(-3,2.26),(.32,2.28),(.71,2.06),(1.45,2.06),(1.81,1.82),(z-2.6,1.69),(z-2.25,1.93),(z-.41,1.93),(z,2.24)],sand,12)
  for h,r,d,m in [(.46,2.31,.29,gold),(1.54,2.05,.32,ivory),(z-2.29,2,.35,ivory),(z-1.44,1.98,1.29,sea),(z-.84,2.08,.23,gold),(z-.24,2.31,.73,ivory),(z+.22,2.28,.18,pale)]:
   cyl((x,y,h),r,d,m,n=12,bv=.055)
  for k in range(3):
   box((x+s*(k-1)*.86,y-1.53+.21*abs(k-1),z*.48),(.27,.49,z-4.15),ivory,.088)
  lathe((x,y,z),[(.28,1.7),(.85,1.67),(1.42,1.39),(1.91,.88),(2.19,.28)],sea,16)
  cyl((x,y,z+.56),1.8,.28,gold,n=16)
  ball((x,y,z+2.29),(.47,.47,.47),pale,12)
 pennant(12.28*s,9.82,4.92,1.92)
 for i in range(6):
  x=s*(6.45+i*1.12);y=-3.86+.34*sin(6*i);h=1.1+(i*11%7)*.55
  lathe((x,y,0),[(z,r) for j in range(6) for z,r in [(j*h/6,.79),((j+.22)*h/6,.88),((j+.86)*h/6,.88)]],gold,12)
  tor((x,y,h),.71,.067,pale,n=12)
# The lock sits in its own frame. Eight pistons slide over a recessed dial.
section('Sun dial',(0,0,8.7))
disk(10.46,1.17,.44,blue,72)
for i in range(32):
 a=tau*i/32
 polygon(radial(a,[(8.66,-.72),(10.22 if i%2==0 else 9.7,0),(8.66,.72)]),1.51,.19,pale if i%2==0 else gold,.038)
face([(9.13,1.45),(9.12,1.73),(8.94,1.97),(8.43,2.12),(8.24,2.06),(8.08,1.86)],brass)
tor((0,-1.95,0),8.94,.14,pale,F,64)
disk(8.19,2.03,.29,dark)
tor((0,-2.18,0),7.97,.083,fire,F,64)
face([(7.78,2.09),(7.71,2.43),(7.42,2.65),(7.16,2.63),(6.94,2.34)],gold)
disk(6.98,2.38,.23,brass)
for j in range(8):
 a=tau*j/8
 polygon(radial(a,[(2.84,-.82),(6.11,-2.33),(6.65,-1.22),(6.65,1.22),(6.11,2.33),(2.84,.82)]),2.65,.28,amber,.11)
 polygon(radial(a,[(3.81,0),(5.66,-1.34),(6.38,0),(5.66,1.34)]),2.76,.17,gold,.07)
 a+=pi/8
 for r,w,h,d,m in [(5.36,.61,4.5,2.79,dark),(5.36,.36,4.4,3.12,pale),(6.48,.94,1.53,3.25,gold)]:
  box((r*cos(a),-d,r*sin(a)),(h,.46,w),m,.12,(0,-a,0))
 cyl((6.48*cos(a),-3.59,6.48*sin(a)),.27,.23,brass,F,8)
 for k in range(3):
  t=a+k*tau/24
  cyl((8.54*cos(t),-2.14,8.54*sin(t)),.16,.23,pale,F,8)
# Deep double race, an independent armature and a fixed crown boss.
section('Escapement',(0,0,8.7))
for r,y,w,m in [(9.52,1.88,.14,gold),(9.31,2,.062,pale),(4.23,3.22,.21,pale),(4.04,3.43,.079,fire)]:
 tor((0,-y,0),r,w,m,F,72)
for i in range(24):
 a=i*pi/12
 for r,y,w,h,m in [(9.54,2.22,.42,.7,blue),(9.54,2.48,.23,.45,pale),(4.57,3.33,.34,.87,gold)]:
  box((r*cos(a),-y,r*sin(a)),(h,.36,w),m,.067,(0,-a,0))
section('Regalia',(0,0,8.7))
cog((0,-3.49,0),3.96,black,16)
disk(3.35,3.49,.46,brass)
tor((0,-3.73,0),3.12,.23,pale,F,48)
disk(2.92,3.76,.26,amber)
tor((0,-3.91,0),2.69,.067,cyan,F,48)
shield(0,0,4.21,2,pale)

tor((0,-4.12,0),2.79,.082,fire,F,64)
section('Bank diamond',(0,-6.78,3.15))
gem(Z,1.89,3.15,[ice,cyan,ivory,violet,ivory])
section('Balconies')
for s in (-1,1):
 # Round, stepped bastions behind the side arches.
 for j in range(3):
  x=s*(16+j*1.41);y=4-j*1.29;h=13.7-j*3.36
  lathe((x,y,0),[(-4,5.65),(h-1,5.43),(h-.83,5.72),(h-.27,5.72),(h,5.52)],sand,24)
  for k in range(4):
   cyl((x,y,h-.27-k*1.48),5.68 if k else 5.84,.24 if k else .45,ivory,n=24,bv=.045)
 # Tall pilasters frame the lock, with deep cornices and coloured insets.
 for x in [10.47,14.04]:
  box((s*x,-3.14,7.7),(.91,2.26,15.42),ivory,.1)
  for z in [2.7,14.61,15.21]:
   box((s*x,-3.21,z),(1.52,2.49,.53),sand,.08)
  box((s*x,-3.31,14.93),(1.7,2.72,.19),pale,.04)
 box((s*15.75,-3.77,1.66),(6.45,3.01,6.82),sand,.18)
 # Recessed arcade and the curving retaining walls below it.
 for j in range(13):
  a=(j+.5)*pi/13
  polygon([(s*15.8+x,3+z) for x,z in radial(a,[(2,-.24),(2.88,-.33),(2.88,.33),(2,.24)])],6.1,.95,ivory,.045)
 for side in [-1,1]:
  box((s*15.8+side*2.43,-5.68,1.38),(.94,1,3.4),sand,.06)
 box((s*15.8,-5.33,1.2),(4.1,.5,4.1),brass,.09)
 cyl((s*15.8,-5.33,3),2,.44,brass,F,24)
 for k in range(15):
  a=k*.107
  x=s*(7.9+8.1*cos(a));y=-5.7-6.2*sin(a)
  for z,d,w,m in [(-2.3,3.6,1.26,stone),(-.37,.32,1.35,ivory)]:
   box((x,y,z),(w,1.1,d),m,.068,(0,0,-s*(pi/2+a)))
section('Foundry')
# Layers of basalt, glowing vents and a suspended royal hammer.
basalt=[mat('Cinder',c) for c in ['291B37','4B2541','803641','421E36']]
def vent(x,y,z,r,h,k):
 lathe((x,y,z),[(-.8,r*1.15),(.5*h,r),(.69*h,.94*r),(.9*h,r*.97),(h,r*.79)],basalt[k%4],7)
 cyl((x,y,z+.68*h),r*.98,.13,lava,n=7,bv=0)
 cyl((x,y,z+h),r*.63,.07,fire,n=7,bv=0)
for s in (-1,1):
 for i in range(8):
  vent(s*(2+i*.91),2+cos(i*4),0,1.31,2.9+3*sin(i*.74)**2,i)
 for i in range(11):
  vent(s*(5.85+i%3*.99),-1-i*.57,-1.6,1.05,1.75+2.3*cos(i*1.43)**2,i+1)
box((0,-.6,.84),(6.7,4,2.13),dark,.19)
box((0,-2.64,1),(4.9,.22,1.47),lava,.14)
for i in range(-3,4):box((i*.65,-2.79,1),(.21,.24,1.83),black,.038)
box((0,-.55,1.96),(7.45,4.3,.38),brass,.13)
box((0,-.55,2.16),(7.02,4,.18),fire,.052)
section('Magma')
# Curved ribbons pour through the gaps, then spill down the basalt wall.
def pour(path):
 pts=[];faces=[]
 for x,y,z,w in path:
  n=len(pts)
  for v in (-1,-.8,0,.8,1):pts.append((x+v*w,y+.09*v*v,z-.12*v*v))
  if n:
   for q in range(n-5,n-1):faces.append((q,q+1,q+6,q+5))
 mesh('Lava river',pts,faces,Z,lava)
for s in (-1,1):
 pour([(s*x,y,z,w) for x,y,z,w in [(4,2,6,.62),(4.21,.52,5.79,.81),(4.34,.12,5.43,.78),(4.46,-.46,2,.71),(4.7,-.68,.62,.8),(4.61,-1.7,.38,1.23),(4.79,-3,.23,1.01),(5.18,-4.4,.12,.87),(5.44,-5.43,-.04,1.1),(5.77,-6,-1.27,1.2),(6.11,-7,-1.44,.65),(6.08,-8,-1.46,.04)]])
 pour([(s*x,y,z,w) for x,y,z,w in [(1.8,-2.73,2.26,.61),(2.14,-3.1,2.07,.53),(2.26,-3.35,.34,.49),(2.81,-3.66,.16,.82),(4.7,-4.21,.15,1.04)]])
section('Sunbreaker',(0,-1,2.24))
origin.rotation_euler.y=.3
lathe(Z,[(0,.84),(.46,.87),(.78,.57),(6.04,.57),(6.34,.92),(6.93,.86)],brass,12)
for i in range(8):cyl((0,0,.96+.65*i),.66,.18,gold,n=12)
box((0,0,7.92),(7,3.34,3.73),amber,.41)
box((0,-1.54,7.92),(4.78,.64,3.63),gold,.27)
box((0,-1.87,7.92),(4.16,.22,2.97),brass,.19)
shield(0,7.96,2.19,1.54,pale)
for s in (-1,1):
 for x,w,r,m in [(2.57,.51,2.54,brass),(2.93,.31,2.6,fire),(3.48,.97,2.82,gold),(4.01,.34,2.66,pale)]:
  cyl((s*x,0,7.92),r,w,m,X,8,.12)

section('Orrery')
lathe(Z,[(-.8,4.79),(.18,4.7),(.5,4.35),(.61,3.91),(1.51,3.87),(1.78,3.41),(1.98,2.94),(2.36,1.28),(3.5,.85)],violet)
for z,r in [(.37,4.5),(.85,3.93),(1.57,3.79),(2,2.96),(3.24,1.25)]:
 tor((0,0,z),r,.17,pale)
for j in range(12):
 a=j*pi/6
 box((3.72*cos(a),3.72*sin(a),1.14),(.57,.48,1.29),gold,.09,(0,0,a))
section('Amethyst')
amethyst=[mat('Amethyst',c) for c in ['240C62','5525B0','8132E7','9C4AFF','EA84FF','FEBFFF','FFF4FF']]
def prism(x,y,z,r,h,lean):
 pts=[];faces=[];tones=[]
 for j,(w,t) in enumerate([(.54,-.06),(1,.28),(.79,.74),(.08,1)]):
  for i in range(6):
   a=i*pi/3+.18*j
   pts.append((r*w*cos(a),r*w*sin(a),h*(t+.048*sin(i*4+j))))
   if j:
    u=(j-1)*6+i;v=(j-1)*6+(i+1)%6
    faces.extend([(u,v,v+6),(u,v+6,u+6)])
    tones.extend([j-1+i%3,j+1+(i+1)%3])
 ob=mesh('Geode',pts,faces,(x,y,z),amethyst[0],(0,lean,0))
 for m in amethyst[1:]:ob.data.materials.append(m)
 for f,t in zip(ob.data.polygons,tones):f.use_smooth=False;f.material_index=t
for s in (-1,1):
 for x,y,z,h in [(5.8,1,0,7.6),(6.8,-3.7,-1.48,5.22),(4.4,-1.8,-.18,3.6)]:
  for i in range(-2,3):
   prism(s*(x+i*.52),y-.54*abs(i),z,h*.15,h*(1-abs(i)*.26),s*(.1+i*.31))
for i in range(24):
 a=i*pi/12
 if cos(a)<-.76 or i%3==0:continue
 for j in (-1,0,1):
  prism(10.68*sin(a)+.29*j,10.68*cos(a)-11.16,-1,.42 if not j else .26,2.34-abs(j)+.43*sin(i*3),j*.42)
section('Astral core',(0,0,7.35))
ball(Z,(2.87,)*3,violet,28)
for j in range(3):
 tor(Z,2.92,.043,spark,(pi/2,j*pi/3,0))
for i in range(22):
 a=i*2.4;z=i*.23-2.46;r=(8.2-z*z)**.5
 ball((r*cos(a),r*sin(a),z),(.13,.13,.19),heart,8)
for i in range(3):
 section('Orbit '+str(i),(0,0,7.35))
 r=3.73+i*.65
 tor(Z,r,.168,gold,n=44)
 tor(Z,r-.22,.046,pale,n=40)
 for j in range(4):
  a=j*pi/2
  ball((r*cos(a),r*sin(a),0),(.39,)*3,pale,10)
  ball((r*cos(a),r*sin(a),-.25),(.21,)*3,spark,8)

for frost in (False,True):
 section('Frozen gate' if frost else 'Emerald arch')
 trim=ice if frost else jade
 arch(2.76,1.52,3.86,1.08,2.8,13,[ivory,sand if not frost else ivory])
 arch(2.48,.28,3.86,1.25,.56,13,[trim])
 arch(4.18,.47,3.86,1.22,.56,13,[gold])
 for s in (-1,1):
  if not frost:palm(s*5.75,s)
  for z,r,d,m in [(.26,1.59,1,stone),(1,1.44,.62,gold),(2.42,1.17,2.32,ivory),(3.6,1.35,.38,trim),(4,1.62,.45,pale)]:
   cyl((s*3.55,0,z),r,d,m,n=8,bv=.086)
  gem((s*3.55,-1.32,2.4),.46,1.74,[trim,cyan,blue])
  for i in range(4):
   x=s*(4.74+i*1.2)
   if not frost:
    lathe((x,2,0),[(-.65,1.64),(2+i%2,1.41),(2.53+i%2,1.35)],stone,7)

 for j in range(-3,4):
  a=pi/2+j*pi/9
  gem((3.43*cos(a),-1.31,3.86+3.43*sin(a)),.44,1.03,[trim,cyan,blue])
 cyl((0,-1.27,8.24),1.51,.6,blue,F,16,.08)
 tor((0,-1.62,8.24),1.37,.14,gold,F,24)
 shield(0,8.22,1.88,1.07,pale)
section('Glacier')
for side in (-1,1):
 for i,h in enumerate((9.4,13.1,9.7,6.5)):
  x=side*(4.74+i*1.2)
  spire((x,2.2+.9*cos(i*4),0),1.5,h,side*(-.12+.19*i))
  spire((x,-.91,0),1.06,4.8+1.32*(i%3),side*(-.23+.27*i))
  for j in range(2):
   spire((x+side*.43*j,-1.9-.61*j,-.12),.54,2.05+1.42*sin(i*4+j)**2,side*(j-.45)*.86)
 # A fringe of hanging ice under the arch, either side of the crest.
 for i in range(8):
  a=.2+.146*i
  spire((side*2.76*cos(a),-.89,3.86+2.76*sin(a)),.136,.37+.67*cos(5*i)**2,pi)
# Flexible planting gets separate batches so walls, pond rims and trunks stay rigid.
greens=[mat('Leaf',c) for c in ['065B4D','0F9666','45BA50','93D839']]
pink=[mat('Bloom',c) for c in ['E52F77','FF84AD','FFEDCB']]
snow=mat('Powder','EFFAFF')
fir=mat('Spruce','07565A')
spruce=mat('Spruce tip','119583')
def start_grove(name):
 global grove
 section(name)
 grove={}
def finish_grove():
 for m,(pts,faces) in grove.items():mesh('Foliage',pts,faces,Z,m)
def spread(p,a,r,w,h):
 return (p[0]+r*cos(a)-w*sin(a),p[1]+r*sin(a)+w*cos(a),p[2]+h)
def blade(p,a,l,w,rise,bow,m,petal=False):
 pts,faces=grove.setdefault(m,([],[]))
 for i,(u,k) in enumerate([(0,.07),(.36,.72),(.73,1),(.95,.61),(1,.08)] if petal else [(0,.08),(.45,1),(.8,.66),(1,.035)]):
  n=len(pts)
  for v in (-1,0,1):
   ridge=w*k*(.34 if not petal else -.32) if not v else 0
   pts.append(spread(p,a,l*u,v*w*k,u*rise+bow*sin(pi*u)+ridge))
  if i:
   for j in (n-3,n-2):faces.append((j,j+3,j+4,j+1))
def cluster(p,k,size):
 for j in range(11):
  blade(p,j*2.4+k,(1.03-.053*j)*size,.29*size,(.05+.085*j+.15*cos(k+j))*size,.23*size,greens[(j+k%3)//4])
def blossom(p,k,size):
 for j in range(5):
  a=j*tau/5+k
  blade(p,a,size,size*.44,size*(.33+.62*sin(a)),.03*size,pink[k%3],True)
 ball((p[0],p[1]-.04,p[2]+.046),(.31*size,)*3,pale,6)
exec(open(os.path.join(os.path.dirname(__file__),'garlands.py')).read())
def trailing(p,k,n):
 garland(grove,p,k,n,1.03+.18*cos(k),greens,pink)
start_grove('Vault gardens')
for s in (-1,1):
 for j in range(3):
  x=s*(16+j*1.41);y=4-j*1.29;h=13.7-j*3.36
  for k in range(11):
   a=k*.19
   p=(x+s*5.31*cos(a),y-5.31*sin(a),h-.04)
   cluster(p,k,1.04+.24*sin(k*4))
   if k%2==1:trailing((x+s*5.84*cos(a),y-5.85*sin(a),h+.02),k,5+k%5)
   if k%3!=0:blossom((p[0],p[1]-.52,h+.61),k,.29)
 for k in range(15):
  a=k*.107
  x=s*(7.9+8.1*cos(a));y=-5.7-6.2*sin(a)
  cluster((x,y,-.23),k,.68+.125*sin(k*8))
  blossom((x,y-.27,.29+.14*cos(k*3)),k,.35+.052*sin(k*5))
  if k%2==1:trailing((x+s*.49*cos(a),y-.48*sin(a),-.08),k,3+k%3)
 for j in (3,6,8):trailing((s*(18.7+j*.24),-3.66,6.9),j,7+j%3)
finish_grove()

start_grove('Palm fans')
for side in (-1,1):
 p=(side*7.16,-1.22,9.15)
 for i in range(14):
  a=i*2.4
  length=4.28-i*.165
  def curve(t):return (1.57+.08*i)*sin(t*pi*.94)+(.31*i-2.58)*t*t
  # A continuous arched spine with individually separated, drooping leaflets.
  pts,faces=grove.setdefault(greens[i%2],([],[]))
  for j in range(12):
   t=j/11;n=len(pts)
   for v in [-1,1]:pts.append(spread(p,a,length*t,v*.092*(1-.75*t),curve(t)))
   if j:faces.append((n-2,n,n+1,n-1))
  for j in range(9):
   t=(j+1)/11
   for v in [-1,1]:
    pts,faces=grove.setdefault(greens[1+i%2+(j%4==1)],([],[]))
    n=len(pts);width=(.37+.56*sin(t*pi))*(1-.026*i)
    for u in [0,.52,1]:
     for edge in [-1,1]:
      f=t+.14*u+edge*.051*(1-.94*u*u)
      pts.append(spread(p,a,length*f,v*width*u,curve(f)-.54*u*u))
    for k in (n,n+2):faces.append((k,k+1,k+3,k+2))
 for i in range(4):cluster((side*(4.74+i*1.2),2,2.53+i%2),i,1.6)
 for i in range(10):
  a=.32+.105*i
  cluster((side*(4.36*cos(a)+.43),-.84,3.96+4.42*sin(a)),i,.82)
 for j in range(3):trailing((side*(3.6-j*.57),-1.39,7.12),j,6-j)
finish_grove()
start_grove('Pond flowers')
for s in (-1,1):
 for j in range(7):
  p=(s*6.8+1.78*sin(2.4*j),-3-1.9*cos(2.4*j),-1.)
  pts,faces=grove.setdefault(greens[2+j%2],([],[]))
  n=len(pts);pts.append(p)
  for b0 in range(15):
   pts.append(spread(p,j+b0*.42,.57,0,.045+.026*sin(b0*1.42)))
   if b0:faces.append((n,n+b0,n+b0+1))
  if j%2:
   for k in range(12):blade(p,k*2.4,.49-.026*k,.124,.22+.029*k,-.09,pink[k//5],True)
finish_grove()
start_grove('Fir boughs')
for s in (-1,1):
 for j,h in enumerate((5.5,3.6,2.9)):
  x=s*(6.8+(2 if j==1 else -.4))
  for k in range(5):
   p=(x,-1.4-j*2.4,-1.6+h*(.52+k*.136))
   for n in range(10):
    a=n*tau/10+1.7*k
    r=h*(.29-k*.043)*(1+.09*cos(n*8+j))
    blade(p,a,r,r*.35,-r*.68,-r*.09,fir if n%2 else spruce)
    blade((p[0],p[1],p[2]+.07*h),a,r*.91,r*.31,-r*.71,-r*.09,snow)
finish_grove()

# Keep full bevels on the larger shapes. Distant trims need just one facet.
for ob in sc.objects:
 if ob.type!='MESH':continue
 for mod in ob.modifiers:
  if mod.type=='BEVEL':mod.segments=2 if mod.width>.1 else 1
