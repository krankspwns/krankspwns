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
def spire(p,r,h,lean):
 pts=[]
 for z,w in [(-1,.78),(.26*h,1),(.78*h,.71),(h,.012)]:
  for i in range(6):
   a=i*pi/3+.22
   pts.append((r*w*cos(a),r*w*sin(a),z))
 faces=[]
 for j in range(3):
  for i in range(6):
   a=j*6+i;c=j*6+(i+1)%6
   faces.append((a,c,c+6,a+6))
 ob=mesh('Frost',pts,faces,p,ice,(0,lean,0))
 for m in [cyan,ivory,sea]:ob.data.materials.append(m)
 for i,f in enumerate(ob.data.polygons):
  f.use_smooth=False
  f.material_index=([3,0,1,0,1,0] if i<12 else [1,2,1,0,2,1])[i%6]
def palm(x,side):
 for i in range(9):
  lathe((x+side*.16*i,-1.22,i*1.05),[(-.35,.35),(.82,.49),(1,.52)],brass,8,(0,side*.15,0))
 for i in range(12):
  a=i*2.4
  h=1.45+.68*sin(i*4)
  pts=[(0,0,0),(1.7,-.79,h-.54),(2.4,0,h),(1.7,.79,h-.54),(4.4,0,h-2.16),(2.2,0,h-.88)]
  mesh('Frond',pts,[(0,1,2),(0,2,3),(1,4,2),(2,4,3),(0,5,1),(0,3,5),(1,5,4),(4,5,3)],(x+side*1.41,-1.22,9.15),[leaf,jade,lime][i%3],(0,0,a))
 for i in range(3):ball((x+side*1.4+.54*(i-1),-1.68,8.64+i*.27),(.49,)*3,gold,8)
leaf=mat('Palm','18974C')
lime=mat('Young leaf','8FD632')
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
ivy=mat('Ivy','448335')
tips=mat('New leaves','A2CA42')
flowers=mat('Petals','FD76AE')
for s in (-1,1):
 # Round, stepped bastions behind the side arches.
 for j in range(3):
  x=s*(16+j*1.41);y=4-j*1.29;h=13.7-j*3.36
  lathe((x,y,0),[(-4,5.65),(h-1,5.43),(h-.83,5.72),(h-.27,5.72),(h,5.52)],sand,24)
  for k in range(4):
   cyl((x,y,h-.27-k*1.48),5.68 if k else 5.84,.24 if k else .45,ivory,n=24,bv=.045)
  for k in range(8):
   a=k*.27
   p=(x+s*5.33*cos(a),y-5.33*sin(a),h)
   ball(p,(1.07,1,.75),ivy,8)
   ball((p[0],p[1]-.1,h+.32),(.88,.97,.71),tips,8)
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
  ball((x,y,-.18+.23*sin(k*9)),(.82,.75,.55+.14*cos(k*2)),ivy if k%3 else tips,8)
  if k%2==0:ball((x,y-.56,.03),(.25,.25,.23),flowers,8)
 for j in (3,6,8):
  for k in range(4+j%3):
   ball((s*(18.7+j*.24+.14*sin(k*4)),-3.63+.04*k,6.9-.54*k),(.45,.43,.63),ivy if k%2 else tips,8)
section('Foundry')
# Layers of basalt, glowing vents and a suspended royal hammer.
for i in range(-4,5):
 h=2.9+1.9*cos(i*2)
 lathe((i*1.65,1.65,0),[(-1,1.67),(h*.75,1.33),(h,1.12)],slate if i%2 else dark,6)
 cyl((i*1.65,1.65,h*.66),1.39,.23,lava,n=6,bv=0)
box((0,-.6,.84),(6.7,4,2.13),dark,.19)
box((0,-2.64,1),(4.9,.22,1.47),lava,.14)
for i in range(-3,4):box((i*.65,-2.79,1),(.21,.24,1.83),black,.038)
box((0,-.55,1.96),(7.45,4.3,.38),brass,.13)
box((0,-.55,2.16),(7.02,4,.18),fire,.052)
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
   if frost:
    h=8.3+4.7*sin(i*1.8)
    spire((x,2.2+.9*cos(i*4),0),1.51,h,s*(i-1)*.22)
    spire((x,-1.1,0),1.13,5.2+i%3,s*(i-1)*.31)
   else:
    lathe((x,2,0),[(-.65,1.64),(2+i%2,1.41),(2.53+i%2,1.35)],stone,7)
    ball((x,2,2.56+i%2),(1.46,1.45,.65),jade,8)
 for j in range(-3,4):
  a=pi/2+j*pi/9
  gem((3.43*cos(a),-1.31,3.86+3.43*sin(a)),.44,1.03,[trim,cyan,blue])
 cyl((0,-1.27,8.24),1.51,.6,blue,F,16,.08)
 tor((0,-1.62,8.24),1.37,.14,gold,F,24)
 shield(0,8.22,1.88,1.07,pale)
 if not frost:
  for s in (-1,1):
   for i in range(12):
    a=.32+.084*i
    ball((s*(4.36*cos(a)+.43),-.84,3.96+4.42*sin(a)),(.76,.87,.52),jade,8)
   for j in range(3):
    for i in range(6-j):
     ball((s*(3.6-j*.57+.22*sin(i*2)),-1.39,7.12-i*.53),(.37,.26,.53),jade,8)

# Keep full bevels on the larger shapes. Distant trims need just one facet.
for ob in sc.objects:
 if ob.type!='MESH':continue
 for mod in ob.modifiers:
  if mod.type=='BEVEL':mod.segments=2 if mod.width>.1 else 1
