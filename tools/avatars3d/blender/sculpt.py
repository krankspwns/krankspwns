# Sculpts the panda and cat as smooth, plush characters with bending limbs.
# They keep the code-built rig's joints, sockets and clips, so every game can use them.
#   node tools/avatars3d/build.js panda cat --rigs rig
#   python -m venv v && v/bin/pip install bpy scikit-image scipy pillow
#   v/bin/python tools/avatars3d/blender/sculpt.py panda   (then cat)
#   node tools/avatars3d/build.js && node tools/avatars3d/portraits.js panda cat
import bpy,sys,json,struct,io,time,math,os
import numpy as np
from skimage import measure
from scipy import ndimage
from PIL import Image,ImageDraw,ImageFilter
ID=sys.argv[-1]; CAT=ID=='cat'; OLD=f'rig/{ID}.glb'; T0=time.time()
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../public/models/avatars'); TEX=1024; f32=np.float32
def log(*a): print(f'[{time.time()-T0:5.1f}]',*a,flush=True)
# ---------- distance helpers (glTF axes: x left, y up, z forward) ----------
def V(*a): return np.array(a,f32)
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def ell(P,c,r):
    q=(P-V(*c))/V(*r); k=np.linalg.norm(q,axis=-1); g=np.linalg.norm(q/V(*r),axis=-1)+1e-6; return k*(k-1)/g
def cone(P,a,b,ra,rb,sq=(1,1,1)):
    s=V(*sq); a=V(*a)/s; b=V(*b)/s; p=P/s-a; d=b-a; t=np.clip((p@d)/(d@d),0,1); return (np.linalg.norm(p-t[...,None]*d,axis=-1)-(ra+(rb-ra)*t))*min(sq)
def curve(P,pts,rs,k=.02):
    d=None
    for i in range(len(pts)-1):
        c=cone(P,pts[i],pts[i+1],rs[i],rs[i+1]); d=c if d is None else smin(d,c,k)
    return d
def bez(a,b,c,d,n):
    return [tuple((1-t)**3*np.array(a)+3*(1-t)**2*t*np.array(b)+3*(1-t)*t*t*np.array(c)+t**3*np.array(d)) for t in np.linspace(0,1,n)]
def flip(P): return P*V(-1,1,1)
def sym(P): return P*V(0,1,1)+np.abs(P[...,:1])*V(1,0,0)
lat=np.random.default_rng(7).random((48,48,48)).astype(f32)
def noise(P,s):
    q=(P*V(*s)).reshape(-1,3).T; return ndimage.map_coordinates(lat,q,order=1,mode='grid-wrap').reshape(P.shape[:-1])
EYE=(.148,.735,.262)
TAIL=bez((0,.19,-.13),(.17,.10,-.26),(.44,.14,-.20),(.40,.46,-.15),9) if CAT else None
# ---------- the animal ----------
def HAIR(P):  # one swept quiff, with a small lock tucked under it
    a=curve(P,[(-.085,1.005,.100),(-.030,1.050,.115),(.040,1.074,.115),(.100,1.092,.100),(.150,1.135,.075)],[.020,.038,.040,.026,.004],.03)
    b=curve(P,[(-.040,1.005,.150),(.020,1.032,.160),(.075,1.040,.150),(.125,1.062,.130)],[.014,.027,.024,.004],.03)
    return smin(a,b,.012)
def parts(P):
    S=sym(P); d={}
    h=ell(P,(0,.765,-.005),(.345,.285,.262))
    h=smin(h,ell(S,(.190,.670,.050),(.178,.150,.180)),.14)               # full cheeks
    h=smin(h,ell(P,(0,.655,.225),(.118,.078,.075)),.075)                  # muzzle
    h=smin(h,ell(S,(.047,.652,.268),(.056,.05,.043)),.03)                 # whisker pads
    h=smin(h,ell(P,(0,.592,.205),(.075,.045,.06)),.045)                    # chin
    h=smin(h,ell(S,(.14,.845,.17),(.09,.05,.07)),.08)                      # brow
    h=smax(h,-ell(S,(EYE[0],EYE[1],.325),(.074,.085,.070)),.03)           # sockets
    m=smax(ell(P,(0,.632,.29),(.066,.062,.075)),P[...,1]-(.634+1.6*P[...,0]**2),.012)  # open smile
    h=smax(h,-m,.012)
    if CAT:
        h=smin(h,HAIR(P),.012)
    d['Head']=h
    if CAT:
        e=cone(S,(.222,.915,0),(.325,1.135,-.010),.142,.050,(1,1,.50))
        e=smax(e,-cone(S,(.226,.935,.072),(.318,1.110,.055),.104,.030,(1,1,.50)),.014)
    else:
        e=ell(S,(.262,.985,-.012),(.098,.098,.062)); e=smax(e,-ell(S,(.268,.985,.058),(.062,.064,.045)),.022)
    d['earL']=np.where(P[...,0]>0,e,9); d['earR']=np.where(P[...,0]<=0,e,9)
    t=ell(P,(0,.255,-.002),(.172,.190,.156)); t=smin(t,ell(P,(0,.40,-.005),(.150,.12,.125)),.1); t=smin(t,ell(P,(0,.222,.04),(.150,.135,.135)),.07)
    d['Torso']=t
    a=cone(S,(.150,.412,0),(.222,.352,.008),.058,.054); a=smin(a,cone(S,(.222,.352,.008),(.283,.268,.026),.054,.050),.02)
    a=smin(a,ell(S,(.302,.222,.044),(.066,.066,.064)),.035)
    for x,y,z in[(.283,.172,.082),(.314,.170,.080),(.341,.187,.062)]: a=smin(a,ell(S,(x,y,z),(.023,.027,.025)),.010)
    a=smin(a,ell(S,(.246,.216,.076),(.022,.030,.023)),.012)
    d['Arm_L']=np.where(P[...,0]>0,a,9); d['Arm_R']=np.where(P[...,0]<=0,a,9)
    l=cone(S,(.105,.205,-.005),(.115,.085,.0),.092,.074); l=smin(l,ell(S,(.118,.054,.038),(.082,.056,.112)),.045)
    for x in(.074,.118,.162): l=smin(l,ell(S,(x,.038,.133),(.026,.031,.030)),.013)
    l=smax(l,-(P[...,1]-.002),.012)
    d['Leg_L']=np.where(P[...,0]>0,l,9); d['Leg_R']=np.where(P[...,0]<=0,l,9)
    d['Tail']=curve(P,TAIL,[.046,.047,.049,.051,.053,.057,.062,.066,.056],.03) if CAT else ell(P,(0,.205,-.180),(.078,.076,.072))
    return d
JOIN={'Head':.03,'earL':.035,'earR':.035,'Torso':.03,'Arm_L':.035,'Arm_R':.035,'Leg_L':.045,'Leg_R':.045,'Tail':.03}
def body(P):
    d=parts(P); o=d['Torso']
    for k in('Head','earL','earR','Arm_L','Arm_R','Leg_L','Leg_R','Tail'): o=smin(o,d[k],JOIN[k] if k[:3]!='Arm' else .004+.034*np.clip((P[...,1]-.355)/.05,0,1))
    return o
def tri(P):  # signed distance to the bib in x,y
    x=np.abs(P[...,0]); y=P[...,1]; n=V(.200,-.185); n/=np.linalg.norm(n); return np.maximum((x*n[0]+(y-.268)*n[1]),y-.475)
def bibz(P): return .196+.10*(P[...,1]-.27)-2.7*P[...,0]**2+.006*np.sin(P[...,0]*38+P[...,1]*22)
def scarf(P):
    q=P-V(0,.474,.004); r=np.hypot(q[...,0]/1.10,q[...,2]); an=np.arctan2(q[...,0],q[...,2])
    fold=.007*np.sin(5*an+q[...,1]*70)+.002*np.sin(11*an-q[...,1]*110)
    d=np.hypot((r-.172)*1.0,(q[...,1]+.006*np.cos(an))/1.18)-.044-fold
    b=np.maximum(tri(P)+.004,np.abs(P[...,2]-bibz(P))-.0085); d=smin(d,b*.8,.022)
    w=cone(P,(.205,.465,.045),(.335,.395,.03),.020,.040,(1,1,.42))+.004*np.sin(P[...,0]*90+P[...,1]*60)
    w=smin(w,cone(P,(.20,.462,.05),(.275,.36,.05),.018,.034,(1,1,.42)),.012)
    d=smin(d,w,.014); return smin(d,ell(P,(.200,.468,.062),(.034,.034,.03)),.01)
# shiny pieces: (distance, colour, bone)
def gloss():
    G=[]
    G.append((lambda P:smin(ell(P,(0,.697,.302),(.037,.022,.022)),ell(P,(0,.683,.303),(.018,.019,.017)),.016),(.93,.36,.42) if CAT else (.055,.04,.06),'Head'))
    G.append((lambda P:smin(ell(P,(0,.590,.255),(.040,.020,.042)),ell(sym(P),(.015,.594,.268),(.022,.017,.028)),.012),(.95,.36,.42),'Head'))
    gold=(1.,.74,.24)
    if CAT:
        def fish(P):
            q=(P-V(0,.392,.221))/1.35; d=ell(q,(-.006,0,0),(.034,.021,.013)); s=q.copy(); s[...,1]=np.abs(s[...,1]); return smin(d,cone(s,(.026,.002,0),(.050,.017,0),.006,.009,(1,1,.6)),.006)
        G.append((fish,gold,'Torso'))
        G.append((lambda P:np.hypot(np.hypot(P[...,0]-.384,P[...,1]-1.015)-.027,P[...,2]-.030)-.007,gold,'earL'))
        def star(P):
            q=P-V(.386,.966,.034); a=np.arctan2(q[...,0],q[...,1]); rr=np.hypot(q[...,0],q[...,1]); return np.maximum((rr-(.021+.008*np.cos(5*a)))*.75,np.abs(q[...,2])-.006)
        G.append((star,gold,'earL'))
    else:
        def bam(P):
            q=(P-V(0,.392,.221))/1.45; d=9
            for a,b in[((0,-.028,0),(0,.034,0)),((0,.0,0),(.030,.022,0)),((0,-.008,0),(-.030,.014,0))]: d=np.minimum(d,cone(q,a,b,.009,.006,(1,1,.7)))
            return np.minimum(d,np.min([ell(q,(0,y,0),(.0125,.0035,.009)) for y in(-.018,.004,.024)],axis=0))
        G.append((bam,gold,'Torso'))
        def leaf(P,a,b,w):
            a=V(*a);b=V(*b);u=(b-a);L=np.linalg.norm(u);u/=L;q=P-a;t=np.clip((q@u)/L,0,1);r=q-(t*L)[...,None]*u;side=np.cross(u,V(0,.35,1));side/=np.linalg.norm(side);n=np.cross(side,u)
            s=r@side; return np.maximum(np.hypot(s/(w*np.sin(np.pi*np.clip(t,.03,.97))**.7+1e-3),((r@n)-.7*np.abs(s)*.5)/.0085)-1,0)*.006-.0005+np.maximum(np.abs((q@u)/L-.5)-.5,0)*.05
        G.append((lambda P:leaf(P,(0,1.052,.0),(-.115,1.125,.02),.033),(.45,.80,.12),'Head')); G.append((lambda P:leaf(P,(0,1.052,.0),(.120,1.112,.02),.034),(.22,.62,.08),'Head'))
        G.append((lambda P:cone(P,(0,1.03,0),(0,1.062,0),.010,.008),(.12,.40,.05),'Head'))
    return G
def mesh(fn,lo,hi,s):
    ax=[np.arange(a,b+s,s,dtype=f32) for a,b in zip(lo,hi)]; P=np.stack(np.meshgrid(*ax,indexing='ij'),-1); D=np.empty(P.shape[:3],f32)
    for i in range(0,len(ax[0]),24): D[i:i+24]=fn(P[i:i+24])
    v,f,_,_=measure.marching_cubes(D,0,spacing=(s,)*3); return v+V(*lo),f[:,::-1]
# ---------- Blender plumbing ----------
toB=lambda v:np.stack([v[:,0],-v[:,2],v[:,1]],1); toG=lambda v:np.stack([v[:,0],v[:,2],-v[:,1]],1)
bpy.ops.wm.read_factory_settings(use_empty=True); C=bpy.context
def obj(name,v,f):
    m=bpy.data.meshes.new(name); m.from_pydata(toB(v).tolist(),[],f[:,::1].tolist()); m.validate(); o=bpy.data.objects.new(name,m); C.collection.objects.link(o)
    sel(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth(); return o
def sel(*o):
    bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in o]; C.view_layer.objects.active=o[-1]
def low(hi,n,name):
    o=hi.copy(); o.data=hi.data.copy(); o.name=name; C.collection.objects.link(o); sel(o)
    m=o.modifiers.new('d','DECIMATE'); m.ratio=n/len(o.data.polygons); m.use_symmetry=False; bpy.ops.object.modifier_apply(modifier='d'); bpy.ops.object.shade_smooth(); return o
hb=obj('hb',*mesh(body,(-.5,-.02,-.32),(.56,1.24,.38),.0045)); hs=obj('hs',*mesh(scarf,(-.27,.24,-.24),(.40,.56,.27),.0035)); log('sculpted',len(hb.data.polygons),len(hs.data.polygons))
lb=low(hb,8200,'lb'); ls=low(hs,1900,'ls')
sel(ls,lb); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.0,island_margin=.006,area_weight=.3); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.006); bpy.ops.object.mode_set(mode='OBJECT'); log('unwrapped')
s=C.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=1; s.render.bake.margin=10
def mat(o,kind,img=None,bump=None):
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree; N=n.nodes; N.clear(); out=N.new('ShaderNodeOutputMaterial')
    if kind=='pos':
        g=N.new('ShaderNodeNewGeometry'); e=N.new('ShaderNodeEmission'); a=N.new('ShaderNodeVectorMath'); a.operation='ADD'; a.inputs[1].default_value=(1,1,1); n.links.new(g.outputs['Position'],a.inputs[0]); n.links.new(a.outputs[0],e.inputs[0]); n.links.new(e.outputs[0],out.inputs[0])
    else:
        b=N.new('ShaderNodeBsdfDiffuse'); n.links.new(b.outputs[0],out.inputs[0])
        if bump:
            t=N.new('ShaderNodeTexCoord'); prev=None
            for scale,strength,dist in bump:
                mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale; x=N.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=1; x.inputs['Detail'].default_value=2; x.inputs['Distortion'].default_value=.35
                u=N.new('ShaderNodeBump'); u.inputs['Strength'].default_value=strength; u.inputs['Distance'].default_value=dist
                n.links.new(t.outputs['Object'],mp.inputs[0]); n.links.new(mp.outputs[0],x.inputs[0]); n.links.new(x.outputs[0],u.inputs['Height'])
                if prev: n.links.new(prev.outputs[0],u.inputs['Normal'])
                prev=u
            n.links.new(prev.outputs[0],b.inputs['Normal'])
    if img: x=N.new('ShaderNodeTexImage'); x.image=img; N.active=x
    o.data.materials.clear(); o.data.materials.append(m)
def bake(kind,hi=None):
    img=bpy.data.images.new(kind,TEX,TEX,float_buffer=True,is_data=True); img.generated_color=(0,0,0,0)
    for i,(l,h) in enumerate([(lb,hb),(ls,hs)]):
        for o in(hb,hs,lb,ls): o.hide_render=o not in(l,h)
        if kind=='AO':
            for o in(hb,hs): o.hide_render=False
        mat(l,'pos' if kind=='EMIT' else 'x',img); s.render.bake.use_clear=i==0
        if kind=='EMIT': sel(l); bpy.ops.object.bake(type='EMIT',use_clear=i==0,margin=10)
        else:
            mat(h,'x',None,None if kind=='AO' else ([((80,80,22),.20,.010),((200,200,50),.14,.005)] if h is hb else [((420,420,420),.35,.003)]))
            s.cycles.samples=24 if kind=='AO' else 4; sel(h,l); bpy.ops.object.bake(type=kind,use_selected_to_active=True,cage_extrusion=.02,max_ray_distance=.05,use_clear=i==0,margin=10); s.cycles.samples=1
    a=np.empty(TEX*TEX*4,f32); img.pixels.foreach_get(a); log('baked',kind); return a.reshape(TEX,TEX,4)[::-1]
def raster(o,which,edge_=False):
    m=o.data; m.calc_loop_triangles(); uv=np.array([q.uv for q in m.uv_layers.active.data],f32)*TEX; uv[:,1]=TEX-uv[:,1]; co=toG(np.array([q.co for q in m.vertices],f32))
    for t in m.loop_triangles:
        a,b,c_=uv[list(t.loops)]; A,B_,C_=co[list(t.vertices)]; x0,y0=np.maximum(np.floor(np.minimum(np.minimum(a,b),c_)),0).astype(int); x1,y1=np.minimum(np.ceil(np.maximum(np.maximum(a,b),c_)),TEX).astype(int)
        d=(b[0]-a[0])*(c_[1]-a[1])-(c_[0]-a[0])*(b[1]-a[1])
        if edge_: x0=max(x0-1,0);y0=max(y0-1,0);x1=min(x1+1,TEX);y1=min(y1+1,TEX);hs1=max(abs(d)/(np.hypot(*(c_-a))+1e-6),.05);hs2=max(abs(d)/(np.hypot(*(b-a))+1e-6),.05);hs3=max(abs(d)/(np.hypot(*(c_-b))+1e-6),.05)
        if abs(d)<1e-9 or x1<=x0 or y1<=y0: continue
        gy,gx=np.mgrid[y0:y1,x0:x1]+.5; v=((gx-a[0])*(c_[1]-a[1])-(c_[0]-a[0])*(gy-a[1]))/d; w=((b[0]-a[0])*(gy-a[1])-(gx-a[0])*(b[1]-a[1]))/d; k=(v>=-1e-4)&(w>=-1e-4)&(v+w<=1.0001)
        if edge_: k=(v>=-1.0/hs1)&(w>=-1.0/hs2)&(1-v-w>=-1.0/hs3)&(who[y0:y1,x0:x1]==0); v=np.clip(v,0,1); w=np.clip(w,0,1)
        PP[y0:y1,x0:x1][k]=(A+v[...,None]*(B_-A)+w[...,None]*(C_-A))[k]; who[y0:y1,x0:x1][k]=which
PP=np.zeros((TEX,TEX,3),f32); who=np.zeros((TEX,TEX),np.uint8); raster(lb,1); raster(ls,2); raster(lb,1,True); raster(ls,2,True); log('raster',(who>0).mean()); nrm=bake('NORMAL'); ao=bake('AO')[...,0]; ao=np.maximum(ao,ndimage.median_filter(ao,15)*.97)
filled=who>0; idx=ndimage.distance_transform_edt(~filled,return_distances=False,return_indices=True); P=PP[idx[0],idx[1]]; cloth=who[idx[0],idx[1]]==2; ao=ao[idx[0],idx[1]]
def hexc(h): return np.array([(h>>16&255),(h>>8&255),h&255],f32)/255
st=noise(P,(150,30,150)); fine=noise(P+.37,(330,60,330)); soft=noise(P,(14,14,14))
J=P+np.stack([(noise(P+.9,(40,20,40))-.5)*.008,(st-.5)*.012,(noise(P+1.7,(40,20,40))-.5)*.008],-1)   # fur-edged borders
S=sym(J); D=parts(J); up=lambda x,a,b:np.clip((x-a)/(b-a),0,1)[...,None]
def lay(c,col,m): m=m if m.ndim==3 else m[...,None]; return c*(1-m)+hexc(col)*m if isinstance(col,int) else c*(1-m)+col*m
edge=lambda d,w=.006:np.clip(.5-d/w,0,1)
limb=lambda n:edge(np.minimum(D[n+'_L'],D[n+'_R'])-np.minimum(D['Torso'],D['Head']),.01)*(np.minimum(D[n+'_L'],D[n+'_R'])<.035)
ear=edge(np.minimum(D['earL'],D['earR'])-D['Head'],.01); eyed=np.hypot((S[...,0]-EYE[0])/.080,(S[...,1]-EYE[1])/.091); front=(P[...,2]>.12)
if CAT:
    c=np.broadcast_to(hexc(0xFF9C40),P.shape).copy(); c=lay(c,0xEE8428,.6*np.clip((-P[...,2]+.02)/.25,0,1)); c=lay(c,0xFFB05C,.5*np.clip((P[...,1]-.75)/.3,0,1)*front)
    cream=0xFFF1DC; D0=0xD9601A
    c=lay(c,cream,edge(np.minimum(ell(S,(0,.635,.24),(.135,.082,.16)),ell(S,(.12,.60,.15),(.20,.082,.17))),.012)*front)
    c=lay(c,cream,edge(ell(J,(0,.575,.17),(.17,.075,.19)),.012)*(D['Torso']>.0)); c=lay(c,cream,edge(ell(J,(0,.27,.15),(.115,.21,.13)),.012)); 
    c=lay(c,cream,edge(S[...,1]-.268+.25*(sym(P)[...,0]-.29),.012)*limb('Arm')); c=lay(c,cream,edge(S[...,1]-.082,.012)*limb('Leg'))
    tp=np.array(TAIL,f32); near=np.stack([np.linalg.norm(J-V(*q),axis=-1) for q in bez(*[TAIL[0],(.17,.10,-.26),(.44,.14,-.20),TAIL[-1]],41)],-1).argmin(-1)/40; tl=edge(D['Tail']-np.minimum(D['Torso'],np.minimum(D['Head'],np.minimum(D['Arm_L'],D['Leg_L']))),.01)*(D['Tail']<.03)
    c=lay(c,D0,tl*np.clip((np.sin(near*31)-.35)/.25,0,1)*(near<.76)*(near>.24)); c=lay(c,cream,tl*np.clip((near-.79)/.03,0,1))
    def stripe(a,b,w,Q=S): return edge(cone(Q,a,b,w,.002),.005)
    m=np.zeros(P.shape[:2],f32)
    Y=J[...,1]; X=S[...,0]; taper=lambda t:np.sqrt(np.clip(t*(1-t)*4,0,1))
    for x0,lean,y0,y1,w in[(0,0,.900,1.07,.018),(.066,.10,.925,1.07,.015)]:
        t=(Y-y0)/(y1-y0); m=np.maximum(m,edge(np.abs(X-x0-lean*(Y-y0))-w*taper(t),.005)*(t>0)*(t<1)*(P[...,2]>.02)*(D['earL']>.01)*(D['earR']>.01))
    for y0,sl,w in[(.700,.12,.010),(.660,.02,.009)]:
        t=(X-.300)/.09; m=np.maximum(m,edge(np.abs(Y-y0-sl*(X-.300))-w*taper(t*.8+.02),.005)*(t>0)*(D['Head']<.02)*(P[...,2]>-.06))
    for x0,w,y0,y1 in[(0,.024,.74,1.03),(.10,.019,.80,1.01)]:
        t=(Y-y0)/(y1-y0); m=np.maximum(m,edge(np.abs(X-x0)-w*taper(t),.006)*(t>0)*(t<1)*(P[...,2]<-.05)*(D['Head']<.02))
    for y in(.40,.345): m=np.maximum(m,limb('Arm')*edge(np.abs(J[...,1]-y-.25*(S[...,0]-.2)*0)-.010+np.maximum(P[...,2]-.03,0)*.25,.006))
    for y in(.40,.32,.24): m=np.maximum(m,edge(np.abs(J[...,1]-y-.18*S[...,0])-.014+np.maximum(P[...,2]+.09,0)*.3,.006)*(1-limb('Arm'))*(D['Torso']<.02))
    hair=np.clip((.010-HAIR(P))/.010,0,1)*(P[...,1]>.99) if CAT else 0; c=lay(c,D0,m*.88*(1-hair)); c=lay(c,0xF07A28,hair*.95)
    q2=sym(P)*V(1,1,0); inner=edge(cone(q2,(.227,.950,0),(.315,1.100,0),.092,.030),.012)*(P[...,2]>.004)*np.clip((D['Head']-.010)/.012,0,1); c=lay(c,0xFFA6A0,inner); 
    pad=0xF2868E
else:
    c=np.broadcast_to(hexc(0xFFFAF1),P.shape).copy(); c=lay(c,0xF3EADF,.6*np.clip((-P[...,2]+.02)/.25,0,1)); ink=np.array([.145,.115,.165],f32); inkv=ink+(.10*(st*.6+fine*.4)**2)[...,None]*V(.8,.85,1.2)
    c=lay(c,inkv,limb('Arm')); c=lay(c,inkv,limb('Leg')); c=lay(c,inkv,ear); band=edge(np.abs(J[...,1]-.415)-.062,.012)*edge(J[...,2]-.045,.02)*(D['Torso']<.03); c=lay(c,inkv,band)
    q=sym(P)-V(.156,.722,0); an=.5; x=q[...,0]*np.cos(an)+q[...,1]*np.sin(an); y=-q[...,0]*np.sin(an)+q[...,1]*np.cos(an)
    c=lay(c,inkv,np.clip((1-np.hypot(x/.108,y/.126))/.035,0,1)*front); c=lay(c,0x6B4A55,ear*edge(ell(sym(P),(.268,.985,.058),(.060,.062,.045)),.02)*(P[...,2]>0)*.8); pad=0xE58A95
SP=sym(P); bt=np.clip((SP[...,0]-.095)/.075,0,1); browd=np.hypot(np.maximum(np.abs(SP[...,0]-.1325)-.028,0),SP[...,1]-.872-.012*np.sin(bt*3.14))-.0125+.004*bt; c=lay(c,0xFFF1DC if CAT else 0x8A5236,edge(browd,.005)*front)
c=lay(c,0xFF9AA0,.85*np.clip(1.25-np.hypot((sym(P)[...,0]-.236)/.050,(P[...,1]-.628)/.029),0,1)*front)
if CAT:
    for x,y in[(.098,.652),(.118,.640),(.112,.664)]: c=lay(c,0xC97A3C,np.clip(1.5-np.hypot(sym(P)[...,0]-x,P[...,1]-y)/.0042,0,1)*front)
mouth=np.maximum((np.hypot(P[...,0]/.071,(P[...,1]-.632)/.067)-1)*.067,P[...,1]-(.638+1.6*P[...,0]**2)); c=lay(c,0x6E1730,np.clip(.5-mouth/.004,0,1)*(P[...,2]>.17))
line=np.minimum(cone(P,(0,.69,.30),(0,.640,.315),.0035,.003),np.min([cone(sym(P),a,b,.0035,.003) for a,b in[((0,.638,.315),(.035,.639,.31)),((.035,.639,.31),(.066,.652,.295))]],axis=0)); c=lay(c,0x4A1A1E,edge(line-.004,.004)*.9*front)
Q=sym(P)
for x,y in[(.074,.0),(.118,.0),(.162,.0)]: c=lay(c,pad,edge(ell(Q,(x,.004,.135),(.017,.014,.017)),.004))
c=lay(c,pad,edge(ell(Q,(.118,-.004,.05),(.045,.014,.040)),.005))
c*=(.93+.09*st+.05*fine)[...,None]*(.98+.04*soft)[...,None]                  # individual strands
# cloth
base=hexc(0x0E9A93 if CAT else 0x2E9E4F); w=.5+.5*np.sin(P[...,0]*900)*np.sin(P[...,1]*900); k=np.broadcast_to(base,P.shape)*(.86+.14*w+.12*soft)[...,None]
td=tri(P); isbib=(np.abs(P[...,2]-bibz(P))<.014)&(P[...,2]>.1)&(P[...,1]<.462)&(np.abs(P[...,0])<.2); k=lay(k,np.minimum(base*1.35+.05,1),isbib*np.maximum(np.clip(1.5-np.abs(td+.028)/.002,0,1),np.clip((td+.010)/.002,0,1))*.7); dash=np.clip(np.sin((P[...,1]+np.abs(P[...,0])*.9)*210)*3+1,0,1); k=lay(k,0xFFD268,isbib*np.clip(1.6-np.abs(td+.017)/.0024,0,1)*dash)
alb=np.where(cloth[...,None],k,c)*(1-.38*(1-np.clip(ao*1.12,0,1)))[...,None]
nm=ndimage.median_filter(nrm[...,:3],size=(11,11,1)); bad=(nrm[...,2]<.62)|(np.abs(nrm[...,:3]-nm).max(-1)>.17); nrm[bad,:3]=nm[bad]; low_=nrm[...,2]<.55; nrm[low_,:3]=(.5,.5,1); n=nrm[idx[0],idx[1],:3]; n=np.clip(n,0,1)
def enc(a,q): b=io.BytesIO(); Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(b,'WEBP',quality=q,method=6); return b.getvalue()
colJ=enc(alb,82); nrmJ=enc(n[...,:3],78); log('painted',len(colJ),len(nrmJ))
# ---------- eye ----------
E=512; yy,xx=np.mgrid[0:E,0:E].astype(f32)/E*2-1; r=np.hypot(xx,yy*.92-.02); e=np.zeros((E,E,3),f32)+hexc(0xFFF9F0)
def disc(e,c0,m): return e*(1-m[...,None])+np.asarray(c0,f32)*m[...,None]
a0=np.arctan2(yy,xx); rays=.5+.5*np.sin(a0*46+3*np.sin(a0*7)); g=np.clip((yy+.55)/1.2,0,1); warm=(hexc(0x5A220A)*(1-g[...,None])+hexc(0xFFB52E)*g[...,None]) if 1 else 0
e=np.zeros_like(e)+hexc(0x2B1722)
t=np.clip((yy+.02)/.85,0,1); warm=hexc(0x4A1F12)*(1-t[...,None])+hexc(0xFFA63A)*t[...,None]; ir=np.clip((.84-r)/.10,0,1); e=disc(e,(0,0,0),0*r); e=e*(1-ir[...,None])+warm*ir[...,None]
e=disc(e,hexc(0x23121C),np.clip((.62-np.hypot(xx*.95,yy+.20))/.16,0,1))
e=disc(e,hexc(0xFFD489),.55*np.clip((.36-np.hypot(xx*.60,(yy-.56)*1.5))/.30,0,1))
e=disc(e,(1,1,1),np.clip((.27-np.hypot(xx+.24,yy+.36))/.035,0,1)); e=disc(e,(1,1,1),np.clip((.12-np.hypot(xx-.32,yy-.26))/.03,0,1)); eyeJ=enc(e,90)
def dome(nu=28,nv=9,rx=.0760,ry=.0880,rz=.040):
    v=[(0,0,1)]; f=[]
    for j in range(1,nv+1):
        t=j/nv*1.75
        v+=[(math.sin(t)*math.cos(u),math.sin(t)*math.sin(u),math.cos(t)) for u in np.linspace(0,2*np.pi,nu,endpoint=False)]
    for i in range(nu): f.append((0,1+i,1+(i+1)%nu))
    for j in range(nv-1):
        for i in range(nu): a=1+j*nu+i;b=1+j*nu+(i+1)%nu; f+=[(a,a+nu,b+nu),(a,b+nu,b)]
    v=np.array(v,f32); n=v/V(rx,ry,rz); n/=np.linalg.norm(n,axis=1)[:,None]; uv=np.stack([.5+.49*v[:,0],.5-.49*v[:,1]],1); return v*V(rx,ry,rz),n,uv.astype(f32),np.array(f)
# ---------- write glTF on the existing skeleton so every clip, socket and accessory still works ----------
b=open(OLD,'rb').read(); jl=struct.unpack_from('<I',b,12)[0]; J0=json.loads(b[20:20+jl]); bin0=b[28+jl:]
CT={5126:f32,5123:np.uint16,5125:np.uint32,5121:np.uint8}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
out={'extensionsUsed':['KHR_mesh_quantization','EXT_texture_webp'],'asset':{'version':'2.0','generator':'avatar sculpt'},'scene':0,'scenes':[{'nodes':list(J0['scenes'][0]['nodes'])}],'nodes':[{k:v for k,v in n.items() if k!='mesh'} for n in J0['nodes']],'accessors':[],'bufferViews':[],'meshes':[],'materials':[],'textures':[],'images':[],'animations':[]}; B=bytearray()
def view(d):
    while len(B)%4: B.append(0)
    out['bufferViews'].append({'buffer':0,'byteOffset':len(B),'byteLength':len(d)}); B.extend(d); return len(out['bufferViews'])-1
def acc(a,t,mm=False,norm=False,stride=0):
    ct={'float32':5126,'uint16':5123,'uint32':5125,'uint8':5121,'int8':5120}[a.dtype.name]; o={'bufferView':view(a.tobytes()),'componentType':ct,'count':len(a) if stride else a.size//NC[t],'type':t}
    if mm: q=a.reshape(-1,NC[t]); o['min']=q.min(0).tolist(); o['max']=q.max(0).tolist()
    if norm:o['normalized']=True
    if stride:out['bufferViews'][-1]['byteStride']=stride
    out['accessors'].append(o); return len(out['accessors'])-1
def old(i):
    a=J0['accessors'][i]; bv=J0['bufferViews'][a['bufferView']]; return np.frombuffer(bin0,CT[a['componentType']],a['count']*NC[a['type']],bv.get('byteOffset',0)+a.get('byteOffset',0)).copy(),a['type']
for an in J0['animations']:
    ss=[]
    for q in an['samplers']: a,t=old(q['input']); v,tv=old(q['output']); ss.append({**q,'input':acc(a,t,True),'output':acc(v,tv)})
    out['animations'].append({**an,'samplers':ss})
for n in out['nodes']:
    if n['name'].startswith('HandSocket'): n['translation'][0]+=.050 if n['name'][-1]=='L' else -.050; n['translation'][1]+=.006
name={n['name']:i for i,n in enumerate(J0['nodes'])}; world={}
def walk(i,M):
    n=J0['nodes'][i]; L=np.eye(4)
    if 'rotation' in n and n['name']!='Head': x,y,z,w=n['rotation']; L[:3,:3]=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]
    L[:3,:3]=L[:3,:3]*np.array(n.get('scale',[1,1,1])); L[:3,3]=n.get('translation',[0,0,0]); world[i]=M@L; [walk(k,world[i]) for k in n.get('children',[])]
[walk(i,np.eye(4)) for i in J0['scenes'][0]['nodes']]
BONES=['Torso','Head','Arm_L','Arm_R','Leg_L','Leg_R','Tail','earL','earR']
inv=np.stack([np.linalg.inv(world[name[k]]).T for k in BONES]).astype(f32); out['skins']=[{'joints':[name[k] for k in BONES],'inverseBindMatrices':acc(inv.reshape(-1),'MAT4'),'skeleton':name['Torso']}]
def weights(v):
    d=parts(v); D=np.stack([d[k] for k in BONES],1); m=D.min(1,keepdims=True); w=np.exp(-np.maximum(D-m,0)*62); o=np.argsort(-w,1)[:,:4]; w=np.take_along_axis(w,o,1); w[w<.03]=0; return o.astype(np.uint8),(w/w.sum(1,keepdims=True)).astype(f32)
def lowmesh(o):
    m=o.data; m.calc_loop_triangles(); L=len(m.loops); vi=np.empty(L,np.int32); m.loops.foreach_get('vertex_index',vi); co=np.empty(len(m.vertices)*3,f32); m.vertices.foreach_get('co',co); co=toG(co.reshape(-1,3)); no=np.empty(L*3,f32); m.corner_normals.foreach_get('vector',no); no=toG(no.reshape(-1,3)); uv=np.empty(L*2,f32); m.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); uv[:,1]=1-uv[:,1]
    t=np.empty(len(m.loop_triangles)*3,np.int32); m.loop_triangles.foreach_get('loops',t); key=np.concatenate([co[vi],no,uv],1); u,ix=np.unique(np.round(key,5),axis=0,return_inverse=True); return u[:,:3],u[:,3:6],u[:,6:],ix.reshape(-1)[t]
def prim(v,n,uv,i,mat,skin=None,col=None):
    a={'POSITION':acc(v.astype(f32),'VEC3',True),'NORMAL':acc(np.pad(np.round(n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6)*127).astype(np.int8),((0,0),(0,1))),'VEC3',norm=True,stride=4)}
    if uv is not None:a['TEXCOORD_0']=acc(np.round(np.clip(uv,0,1)*65535).astype(np.uint16),'VEC2',norm=True)
    if col is not None:a['COLOR_0']=acc(col.astype(f32),'VEC3')
    if skin:a['JOINTS_0']=acc(skin[0],'VEC4');a['WEIGHTS_0']=acc(np.round(skin[1]*255).astype(np.uint8),'VEC4',norm=True)
    return {'attributes':a,'indices':acc(i.reshape(-1).astype(np.uint16 if len(v)<65535 else np.uint32),'SCALAR'),'material':mat}
for d in(colJ,nrmJ,eyeJ): out['images'].append({'bufferView':view(d),'mimeType':'image/webp'}); out['textures'].append({'source':len(out['images'])-1})
out['materials']=[{'name':'Fur','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':.82},'normalTexture':{'index':1,'scale':.9}},{'name':'BakedEye','pbrMetallicRoughness':{'baseColorTexture':{'index':2},'metallicFactor':0,'roughnessFactor':.32}},{'name':'Gloss','pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.28}}]
vb,nb,ub,ib=lowmesh(lb); vs,ns,us,is_=lowmesh(ls); o1,w1=weights(vb); o2=np.zeros((len(vs),4),np.uint8); w2=np.zeros((len(vs),4),f32); w2[:,0]=1
prims=[prim(np.concatenate([vb,vs]),np.concatenate([nb,ns]),np.concatenate([ub,us]),np.concatenate([ib,is_+len(vb)]),0,(np.concatenate([o1,o2]),np.concatenate([w1,w2])))]
gv=[];gn=[];gi=[];gc=[];go=[];k=0
for fn,col,bone in gloss():
    lo,hi=((-.35,.25,-.05),(.46,1.17,.36)); 
    # find the piece coarsely, then mesh it finely
    ax=[np.arange(a,q,.008,dtype=f32) for a,q in zip(lo,hi)]; Pc=np.stack(np.meshgrid(*ax,indexing='ij'),-1); near=Pc[fn(Pc)<.012]
    lo=near.min(0)-.012; hi=near.max(0)+.012; st_=max(.0014,float((hi-lo).max())/270); v,f=mesh(fn,lo,hi,st_); h=obj('g',v,f); l=low(h,min(420,len(f)),'gl'); m=l.data; m.calc_loop_triangles(); v=toG(np.array([q.co for q in m.vertices],f32)); n=toG(np.array([q.normal for q in m.vertices],f32)); f=np.array([t.vertices for t in m.loop_triangles])
    gv.append(v);gn.append(n);gi.append(f+k);k+=len(v);gc.append(np.tile(np.array(col,f32)**2.2,(len(v),1))*(.8+.3*np.clip(n[:,1:2],0,1)));j=np.zeros((len(v),4),np.uint8);j[:,0]=BONES.index(bone);go.append(j)
w=np.zeros((k,4),f32);w[:,0]=1; prims.append(prim(np.concatenate(gv),np.concatenate(gn),None,np.concatenate(gi),2,(np.concatenate(go),w),np.concatenate(gc)))
out['meshes'].append({'name':'Body','primitives':prims}); out['nodes'].append({'name':'Body','mesh':0,'skin':0}); out['scenes'][0]['nodes'].append(len(out['nodes'])-1)
v,n,u,i=dome(); W=world[name['eyeL']][:3,3]
for side,key in[(1,'eyeL'),(-1,'eyeR')]:
    t=V(side*EYE[0],EYE[1],EYE[2]-.006)-world[name[key]][:3,3]; a=side*.24; R=np.array([[math.cos(a),0,math.sin(a)],[0,1,0],[-math.sin(a),0,math.cos(a)]]); out['meshes'].append({'name':key,'primitives':[prim(v@R.T+t,n@R.T,u,i,1)]}); out['nodes'][name[key]]['mesh']=len(out['meshes'])-1
while len(B)%4:B.append(0)
out['buffers']=[{'byteLength':len(B)}]; js=json.dumps(out,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
open(OUT+f'/{ID}.glb','wb').write(struct.pack('<III',0x46546c67,2,28+len(js)+len(B))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(B),0x4e4942)+bytes(B))
log('done bytes',28+len(js)+len(B),'tris',(len(ib)+len(is_))//3+sum(map(len,gi))+2*len(i),'fur',len(ib)//3)
