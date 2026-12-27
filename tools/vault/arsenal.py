# +Y points out from the grip (game -Z), +Z points up. Keep moving
# sections on separate nodes so every avatar shares one set of meshes.
root.name='Armoury'
def joint(name):
 global origin
 origin=empty(name,Z,root)
def paint(h): return mat('Enamel',h)
ink=paint('101635'); leather=paint('432039'); ivory=paint('FFF3C8')
aqua=paint('48F7FF'); ocean=paint('006AB7'); deep=paint('143688')
red=paint('EC2145'); cherry=paint('890F38'); steel=paint('C9EBFF')
mint=paint('04D3AA'); pink=paint('FF46B2'); yellow=paint('FFEA39')
def block(p,s,m,edge=.004,rot=Z):box(p,s,m,edge,rot)
def band(y,r,h,m):cyl((0,y,0),r,h,m,F,10,.002)
def star(x,y,z,r,m):
 plate([(x+sin(i*pi/4)*r*(.38 if i%2 else 1),z+cos(i*pi/4)*r*(.38 if i%2 else 1)) for i in range(8)],y,.007,m,.001)
def handle(start,end):
 band((end+start)/2,.028,end-start,ink)
 for i in range(9):band(-.114+i*.029,.032,.023,leather if i%3 else brass)
 for y in (start,end,-.15,.15):
  band(y,.038,.045,gold);band(y,.039,.017,pale)
 for s in (-1,1):block((s*.027,(end+.16)/2,0),(.006,end-.16,.012),gold,.001)
joint('hammer')
handle(-.21,.64)
cyl((0,.68,0),.178,.38,ink,X,8,.009)
for y in (.562,.798):
 block((0,y,0),(.37,.072,.237),gold,.015)
for s in (-1,1):
 cyl((0,.68,s*.148),.118,.026,gold,n=8,bv=.005)
 cyl((0,.68,s*.166),.095,.018,deep,n=8,bv=.003)
 cyl((0,.68,s*.185),.066,.029,aqua,n=4,bv=.003)
 for i in range(3):block((s*(.101+.026*i),.68,0),(.018,.292,.324),[amber,pale,gold][i],.006)
for s,n in [(-1,'West'),(1,'East')]:
 joint('hammer'+n)
 for d,r,h,m in [(.18,.193,.057,gold),(.204,.18,.036,brass),(.218,.19,.019,pale),(.238,.156,.026,ink),(.254,.123,.018,ocean),(.265,.084,.014,aqua)]:
  cyl((s*d,.68,0),r,h,m,X,8,.004)
 for a in range(8):
  ball((s*.237,.68+.152*cos(a*pi/4),.152*sin(a*pi/4)),(.01,)*3,pale,6)
joint('spear')
handle(-.49,1.13)
for y in (-.42,.26,.91,1.04):band(y,.036,.048,ocean);band(y,.038,.014,aqua)
for s in (-1,1):block((0,.68,s*.028),(.01,.78,.003),aqua,.001)
cyl((0,1.16,0),.063,.146,gold,F,6,.004)
joint('spearTip')
for s in (-1,1):
 pts=[(s*x,y,0) for x,y in [(0,1.13),(.104,1.29),(0,1.66)]]
 pts.extend([(s*.026,1.32,z) for z in [-.034,.034]])
 blade=mesh('Ice',pts,[(0,1,3),(1,2,3),(2,0,3),(1,0,4),(2,1,4),(0,2,4)],Z,steel)
 for m in [aqua,ocean,deep]:blade.data.materials.append(m)
 for i,f in enumerate(blade.data.polygons):f.material_index=[2,0,1,3,1,2][i];f.use_smooth=False
 block((s*.071,1.203,0),(.035,.214,.047),gold,.009,(0,0,-s*.63))
 for z in (-.039,.039):cyl((0,1.24,z),.053,.022,gold,n=4,bv=.003);cyl((0,1.24,z*1.36),.034,.011,aqua,n=4,bv=.002)
joint('bomb')
ball((0,.06,.03),(.12,)*3,ink,16)
for z,r,m in [(-.025,.108,amber),(.006,.121,gold),(.031,.124,red),(.054,.121,gold),(.089,.106,amber)]:
 tor((0,.06,z),r,.008,m,n=16)
for s in (-1,1):
 cyl((0,.06+s*.115,.03),.064,.023,gold,F,10,.003)
 cyl((0,.06+s*.129,.03),.051,.012,cherry,F,10,.002)
 star(0,.06+s*.14,.03,.046,ivory)
joint('bombFuse')
cyl((0,.06,.157),.049,.044,gold,n=10,bv=.004)
block((.015,.06,.205),(.017,.08,.018),brass,.002,(1.57,0,-.33))
star(.028,.043,.239,.053,yellow);star(.028,.036,.239,.028,ivory)
joint('bubble')
ball((0,.07,.05),(.096,)*3,ocean,14)
for i in range(3):tor((0,.07,.05),.096,.006,aqua,(i*pi/3,.3,0),18)
for y in (-.018,.158):
 cyl((0,y,.05),.052,.021,pale,F,8,.003)
 star(0,y-.014,.05,.04,ivory)
joint('bubbleOrbit')
for a in [-.63,.63]:tor(Z,.125,.008,gold,(a,0,0),20)
for s in [-1,1]:ball((s*.125,0,0),(.018,)*3,aqua,8)
joint('rocket')
cyl((0,.12,.02),.072,.275,ivory,F,12,.008)
for y,r,m in [(-.029,.06,ink),(0,.079,gold),(.05,.074,red),(.213,.075,gold)]:
 cyl((0,y,.02),r,.032,m,F,12,.004)
lathe((0,.248,.02),[(0,.073),(.059,.061),(.137,.009)],red,12,(-pi/2,0,0))
cyl((0,-.052,.02),.046,.023,aqua,F,12,.003)
for s in (-1,1):
 block((s*.074,.04,.02),(.031,.136,.093),red,.006,(0,0,s*.4))
 cyl((0,.144,.02+s*.069),.037,.017,deep,n=10,bv=.003)
 cyl((0,.144,.02+s*.078),.024,.008,aqua,n=10,bv=.002)
joint('rocketJets')
cyl((0,-.065,.02),.033,.047,aqua,F,10,.003)
joint('hook')
block((0,.105,0),(.095,.27,.11),deep,.015)
block((0,.012,-.079),(.057,.061,.16),leather,.009,(.19,0,0))
for i in range(4):block((0,.102+i*.03,.053),(.077,.014,.013),aqua,.002)
for s in (-1,1):
 for x,r,m in [(.05,.07,gold),(.063,.054,ink),(.074,.037,aqua)]:
  cyl((s*x,.065,.005),r,.016,m,X,12,.003)
for y,r,h,m in [(.261,.047,.13,ink),(.299,.051,.022,gold),(.352,.037,.085,aqua)]:band(y,r,h,m)
joint('hookClaws')
for i in range(3):
 a=i*tau/3
 for y,r,h,m,bend in [(.424,.048,.119,gold,-.61),(.44,.089,.065,steel,.36)]:
  block((r*sin(a),y,r*cos(a)),(.02,h,.026),m,.003,(-bend,a,0))
joint('magnet')
tor((0,.096,.02),.086,.035,red,n=20)
for x in [-.086,.086]:
 for y,r,h,m in [(.155,.036,.142,red),(.193,.041,.038,gold),(.219,.034,.046,ink)]:
  cyl((x,y,.02),r,h,m,F,10,.003)
block((0,.024,.02),(.1,.066,.073),gold,.012)
star(0,-.013,.02,.036,ivory)
joint('magnetPoles')
for x in [-.086,.086]:
 cyl((x,.255,.02),.037,.051,steel,F,10,.004)
 cyl((x,.283,.02),.03,.009,aqua if x<0 else pink,F,10,.002)
joint('medkit')
block((0,.09,.155),(.15,.038,.024),ink,.004)
for x in [-.069,.069]:block((x,.09,.116),(.017,.029,.09),gold,.003)
for side,s in [('Top',1),('Base',-1)]:
 joint('medkit'+side)
 block((0,.09,.02+s*.046),(.304,.174,.085),red,.019)
 block((0,.09,.02+s*.012),(.317,.182,.016),ink,.004)
 for x in [-.115,.115]:
  block((x,.09,.02+s*.058),(.039,.188,.094),ivory,.007)
  block((x,-.009,.02+s*.032),(.034,.011,.031),mint,.002)
 for y in [-.005,.185]:
  block((0,y,.02+s*.028),(.038,.014,.056),ivory,.003)
  block((0,y,.02+s*.009),(.11,.014,.018),ivory,.003)
joint('banana')
# Curved fruit, shaded ridges, tapered tips.
pts=[];faces=[]
for j in range(11):
 f=j/10;a=.39+f*2.19;r=.008+.032*sin(pi*f)**.55
 for k in range(6):
  angle=k*tau/6
  pts.append((-.015+(.146+r*cos(angle))*cos(a),.069+r*sin(angle),-.078+(.146+r*cos(angle))*sin(a)))
 if j:
  for k in range(6):
   u=6*(j-1)+k;v=6*(j-1)+(k+1)%6
   faces.append((u,v,v+6,u+6))
fruit=mesh('Banana',pts,faces,Z,yellow)
for m in [pale,gold]:fruit.data.materials.append(m)
for i,f in enumerate(fruit.data.polygons):f.material_index=[0,1,0,2,2,0][i%6]
for x,h in [(-.14,-.006),(.121,-.025)]:block((x,.07,h),(.021,.021,.038),brass,.004,(0,-x*3,0))
joint('Pedestal')
for z,r,h,m in [(.05,.5,.1,deep),(.095,.488,.036,gold),(.126,.417,.042,ink),(.148,.365,.017,aqua),(.157,.311,.023,ocean)]:
 cyl((0,0,z),r,h,m,n=8,bv=.008)
joint('Cache')
block(Z,(.491,)*3,deep,.042)
for z in [-.216,.216]:
 block((0,0,z),(.534,.534,.075),gold,.016)
 block((0,0,z*1.174),(.428,.428,.032),ocean,.011)
 for i in [-1,1]:
  for j in [-1,1]:block((i*.22,j*.22,z),(.115,.115,.116),pale,.018)
for i in [-1,1]:
 for j in [-1,1]:
  block((i*.236,j*.236,0),(.052,.052,.349),aqua,.008)
 for t in range(2):
  rot=Z if t else (0,0,pi/2)
  for d,m,w in [(.246,gold,.232),(.258,ink,.185),(.27,aqua,.117)]:
   block((0,i*d,0) if t else (i*d,0,0),(w,.019,w),m,.009,(0,pi/4,rot[2]))
cyl((0,0,.274),.159,.019,gold,n=4,bv=.004)
cyl((0,0,.288),.111,.012,aqua,n=4,bv=.002)
