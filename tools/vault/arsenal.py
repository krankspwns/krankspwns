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
 # Crown-shaped contact engraving on each piston.
 for i in range(8):
  a=i*pi/4
  block((s*.265,.68+.106*cos(a),.106*sin(a)),(.01,.026,.016),pale,.002,(a,0,0))
 cyl((s*.275,.68,0),.064,.012,deep,X,8,.002)
 cyl((s*.285,.68,0),.049,.014,pale,X,4,.003)
 cyl((s*.294,.68,0),.03,.009,aqua,X,4,.002)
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
 for i in range(3):
  block((s*(.092+.016*i),1.189-.041*i,0),(.019,.126-.018*i,.031),[pale,ocean,gold][i],.004,(0,0,-s*.92))
for s in [-1,1]:
 cyl((0,1.24,s*.06),.021,.008,ivory,n=4,bv=.001)
joint('bomb')
# Riveted midnight shell around a hot segmented equator.
ball((0,.06,.03),(.124,)*3,ink,20)
for z,r,m in [(-.048,.097,brass),(-.019,.115,gold),(.009,.124,amber),(.031,.126,yellow),(.053,.124,amber),(.082,.114,gold),(.11,.097,brass)]:
 tor((0,.06,z),r,.007,m,n=24)
for i in range(8):
 a=i*pi/4
 block((.124*sin(a),.06+.124*cos(a),.03),(.042,.024,.08),cherry,.006,(0,0,-a))
 for z in [.004,.056]:ball((.137*sin(a),.06+.137*cos(a),z),(.008,)*3,pale,6)
for sign in [-1,1]:
 for d,r,m in [(.128,.075,gold),(.143,.062,cherry),(.152,.051,red)]:
  cyl((0,.06+sign*d,.03),r,.016,m,F,10,.003)
 star(0,.06+sign*.164,.03,.045,yellow)
 star(0,.06+sign*.169,.03,.024,ivory)
for z,r,m in [(.153,.061,amber),(.17,.045,ink),(.182,.05,pale)]:
 cyl((0,.06,z),r,.023,m,n=10,bv=.003)
joint('bombFuse')
for i in range(8):
 a=i*.17
 ball((.082*(1-cos(a)),.06,.18+.082*sin(a)),(.012,)*3,leather if i%2 else gold,8)
star(.058,.06,.26,.054,amber);star(.058,.052,.26,.036,yellow);star(.058,.043,.26,.019,ivory)
joint('bubble')
# A cut opal with a polar colour ramp, held by gold petal mounts.
violet=paint('8142EB');lilac=paint('CA96FF')
pts=[];faces=[]
for i in range(9):
 a=.015+(pi-.03)*i/8
 for j in range(14):
  t=(j+.5*(i%2))*tau/14
  pts.append((.104*sin(a)*cos(t),.07+.104*sin(a)*sin(t),.05-.104*cos(a)))
  if i:
   k=(i-1)*14+j;l=(i-1)*14+(j+1)%14
   faces.extend([(k,l,k+14),(k+14,l,l+14)])
opal=mesh('Opal',pts,faces,Z,deep)
for m in [violet,lilac,ocean,mint,aqua,steel,ivory]:opal.data.materials.append(m)
for i,f in enumerate(opal.data.polygons):
 f.material_index=[1,2,3,3,4,5,5,6][i//28] if i%5 else [0,1,1,3,5,4,6,7][i//28]
 f.use_smooth=False
for z,r,h,m in [(-.051,.074,.037,ink),(-.064,.063,.017,gold),(-.043,.083,.015,pale),(-.032,.079,.009,aqua),(.146,.049,.014,gold),(.158,.034,.014,deep)]:
 cyl((0,.07,z),r,h,m,n=12,bv=.003)
ball((0,.07,.17),(.022,.022,.026),aqua,10)
for s in [-1,1]:
 for i in range(3):
  block((s*(.088-.017*i),.07,.006-.014*i),(.023,.038,.096-.012*i),[gold,brass,pale][i],.006,(0,s*.51,0))
 y=.07+s*.098
 for d,r,m in [(0,.058,gold),(.009,.048,deep),(.016,.039,ocean)]:
  cyl((0,y+s*d,.05),r,.012,m,F,6,.002)
 star(0,y+s*.025,.05,.035,ivory)
joint('bubbleOrbit')
for a in [-.48,.48]:
 tor(Z,.135,.005,pale if a<0 else gold,(a,0,0),28)
 for s in [-1,1]:
  pos=(0,s*.135*cos(a),s*.135*sin(a))
  ball(pos,(.014,)*3,lilac if a<0 else aqua,8)
for s in [-1,1]:
 cyl((s*.135,0,0),.023,.028,gold,X,8,.003)
 ball((s*.15,0,0),(.015,)*3,aqua,8)
joint('rocket')
# A finned boost engine. The sliding nozzle remains nested in its collar.
cyl((0,.115,.02),.075,.26,ivory,F,16,.009)
for y,r,h,m in [(-.027,.08,.038,ink),(-.009,.088,.017,pale),(.025,.078,.038,red),(.054,.077,.013,gold),(.19,.078,.026,deep),(.216,.081,.018,gold)]:
 cyl((0,y,.02),r,h,m,F,16,.003)
lathe((0,.224,.02),[(0,.075),(.045,.067),(.106,.04),(.148,.006)],red,16,(-pi/2,0,0))
ball((0,.37,.02),(.014,)*3,pale,8)
for i in range(4):
 a=i*pi/2
 for d,w,m in [(.09,.065,red),(.119,.014,gold)]:
  block((d*sin(a),.015,.02+d*cos(a)),(.024,.15,w),m,.006,(-.41,a,0))
 for r,y,m in [(.041,.071,gold),(.033,.08,ink),(.024,.088,aqua)]:
  cyl((y*sin(a),.126,.02+y*cos(a)),r,.014,m,(0,a,0),10,.003)
 for k in range(3):
  vent=a+pi/4
  block((.074*sin(vent),.087+.024*k,.02+.074*cos(vent)),(.029,.011,.007),ocean,.002,(0,vent,0))
joint('rocketJets')
for y,r,h,m in [(-.043,.058,.085,brass),(-.074,.067,.02,ink),(-.086,.064,.013,gold),(-.096,.051,.012,aqua),(-.105,.03,.011,ivory)]:
 cyl((0,y,.02),r,h,m,F,12,.003)
joint('hook')
block((0,.105,0),(.095,.27,.11),deep,.015)
block((0,.012,-.079),(.057,.061,.16),leather,.009,(.19,0,0))
for i in range(4):block((0,.102+i*.03,.053),(.077,.014,.013),aqua,.002)
for s in (-1,1):
 for x,r,m in [(.05,.07,gold),(.063,.054,ink),(.074,.037,aqua)]:
  cyl((s*x,.065,.005),r,.016,m,X,12,.003)
for y,r,h,m in [(.261,.047,.13,ink),(.299,.051,.022,gold),(.352,.037,.085,aqua)]:band(y,r,h,m)
for s in [-1,1]:
 for i in range(5):
  block((s*.048,.154+.017*i,.001),(.011,.009,.046),pale,.002,(.3,0,0))
 cyl((s*.085,.065,.005),.025,.011,deep,X,6,.002)
 cyl((s*.093,.065,.005),.016,.009,ivory,X,4,.002)
for y in [.28,.325,.349]:band(y,.043,.009,pale)
joint('hookClaws')
for i in range(3):
 a=i*tau/3
 for y,r,h,m,bend in [(.424,.048,.119,gold,-.61),(.44,.089,.065,steel,.36)]:
  block((r*sin(a),y,r*cos(a)),(.02,h,.026),m,.003,(-bend,a,0))
joint('magnet')
# A swept horseshoe (open between the poles), wound copper coils and
# contrasting north/south capacitors. Local +Y is the line of pull.
def horseshoe(radius,tube,z,m):
 pts=[];faces=[]
 for i in range(17):
  a=pi+i*pi/16
  for j in range(8):
   t=j*pi/4;d=radius+tube*cos(t)
   pts.append((d*cos(a),.113+d*sin(a),z+tube*sin(t)))
   if i:
    k=(i-1)*8+j;l=(i-1)*8+(j+1)%8
    faces.append((k,k+8,l+8,l))
 mesh('Yoke',pts,faces,Z,m)
horseshoe(.096,.046,.02,red)
for z in [-.019,.059]:horseshoe(.096,.007,z,pale)
horseshoe(.136,.008,.02,cherry)
for sign,glow,body in [(-1,aqua,ocean),(1,pink,red)]:
 x=sign*.096
 for y,r,h,m in [(.124,.048,.042,red),(.152,.051,.019,gold),(.205,.039,.096,ink),(.245,.051,.026,gold),(.263,.047,.028,body)]:
  cyl((x,y,.02),r,h,m,F,10,.003)
 for i in range(4):
  tor((x,.17+.019*i,.02),.04,.006,glow if i%2 else amber,F,12)
 for z in [-.026,.066]:
  block((x,.121,z),(.032,.024,.006),ivory,.001)
  if sign>0:block((x,.121,z),(.011,.046,.007),ivory,.001)
for sign in [-1,1]:
 z=.02+sign*.05
 cyl((0,.027,z),.057,.024,gold,n=8,bv=.003)
 cyl((0,.027,z+sign*.013),.045,.009,ink,n=8,bv=.002)
 for k in [-1,1]:
  block((k*.006,.027+k*.014,z+sign*.019),(.016,.044,.006),yellow,.002,(0,0,-.55))
 block((0,.027,z+sign*.02),(.031,.01,.005),ivory,.001)
joint('magnetPoles')
for x,glow in [(-.096,aqua),(.096,pink)]:
 for y,r,h,m in [(.287,.038,.058,steel),(.311,.044,.018,ink),(.325,.041,.012,pale),(.333,.035,.009,glow),(.34,.019,.006,ivory)]:
  cyl((x,y,.02),r,h,m,F,10,.002)
joint('medkit')
block((0,.09,.159),(.162,.044,.03),ink,.008)
for x in [-.069,.069]:
 block((x,.09,.13),(.023,.034,.065),gold,.004)
 block((x,.09,.116),(.041,.053,.023),ink,.005)
for side,s in [('Top',1),('Base',-1)]:
 joint('medkit'+side)
 block((0,.09,.02+s*.051),(.318,.18,.092),red,.021)
 block((0,.09,.02+s*.009),(.329,.191,.018),ink,.004)
 for x in [-.119,.119]:
  block((x,.09,.02+s*.056),(.035,.19,.098),ivory,.007)
  for y in [-.01,.19]:
   block((x,y,.02+s*.043),(.046,.019,.056),ink,.003)
   block((x,y+.011*(1 if y>0 else -1),.02+s*.044),(.033,.009,.019),mint,.002)
 for y in [-.005,.185]:
  for r,d,m in [(.082,.006,gold),(.072,.016,cherry),(.064,.021,deep)]:
   block((0,y+d*(1 if y>0 else -1),.02+s*r*.48),(r*2,.012,r),m,.004)
  front=y+.035*(1 if y>0 else -1)
  block((0,front,.02+s*.027),(.033,.012,.054),ivory,.003)
  block((0,front,.02+s*.009),(.107,.012,.018),ivory,.002)
 for x in [-.15,.15]:
  block((x,.09,.02+s*.085),(.037,.175,.038),brass,.006)
joint('banana')
# Curved fruit, shaded ridges, tapered tips.
pts=[];faces=[]
for j in range(11):
 f=j/10;a=.39+f*2.19;r=.009+.041*sin(pi*f)**.62
 for k in range(6):
  angle=k*tau/6
  pts.append((-.015+(.146+r*cos(angle))*cos(a),.069+r*sin(angle),-.078+(.146+r*cos(angle))*sin(a)))
 if j:
  for k in range(6):
   u=6*(j-1)+k;v=6*(j-1)+(k+1)%6
   faces.append((u,v,v+6,u+6))
fruit=mesh('Banana',pts,faces,Z,yellow)
for m in [paint('FFF182'),paint('F69216')]:fruit.data.materials.append(m)
for i,f in enumerate(fruit.data.polygons):f.material_index=[0,1,0,2,2,0][i%6]
# A leaf-green stem, tapered end caps and a little crown produce label.
for i in range(4):
 block((-.139-.005*i,.069,.002-.012*i),(.031-i*.003,.032,.016),[gold,yellow,mint,leather][i],.003,(0,.34,0))
ball((.12,.069,-.023),(.014,.014,.019),leather,8)
for side in [-1,1]:
 for r,d,m in [(.033,.046,gold),(.027,.051,deep)]:
  cyl((-.01,.069+side*d,.068),r,.008,m,F,10,.002)
 star(-.01,.069+side*.057,.068,.021,ivory)
 for x,z in [(-.085,.059),(-.075,.047),(.061,.058),(.079,.039)]:
  ball((x,.069+side*.033,z),(.004,)*3,brass,6)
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
