# Sculpts the panda, cat, fox, dog, rabbit and bear as smooth, toy-like characters with bending limbs.
# They keep the code-built rig's joints, sockets and clips, so every game can use them.
#   node tools/avatars3d/build.js panda cat dog rabbit bear --rigs rig
#   python -m venv v && v/bin/pip install bpy scikit-image scipy pillow
#   v/bin/python tools/avatars3d/blender/sculpt.py panda   (then each of the others)
#   node tools/avatars3d/build.js && node tools/avatars3d/portraits.js panda cat fox dog rabbit bear
import bpy,sys,json,struct,io,time,math,os
import numpy as np
from skimage import measure
from scipy import ndimage
from PIL import Image,ImageDraw,ImageFilter
ID=sys.argv[-1]; CAT=ID=='cat'; PANDA=ID=='panda'; OLD=f"rig/{'dog' if ID=='fox' else ID}.glb"  # the fox shares the common rig
LEG=.075; T0=time.time()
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
EYE=(.132,.742,.238)
TAIL=bez((0,.19,-.13),(.17,.10,-.26),(.44,.14,-.20),(.40,.46,-.15),9) if CAT else bez((0,.19,-.13),(.17,.08,-.30),(.50,.10,-.24),(.43,.52,-.17),11) if ID=='fox' else bez((0,.19,-.13),(.13,.12,-.25),(.34,.14,-.22),(.36,.40,-.17),9) if ID=='dog' else None
# ---------- the animal ----------
def HAIR(P):  # three soft, rounded locks swept to one side
    a=curve(P,[(-.080,1.010,.105),(-.020,1.058,.120),(.050,1.085,.118),(.112,1.108,.100),(.152,1.140,.080),(.176,1.172,.066)],[.026,.044,.045,.034,.019,.006],.028)
    b=curve(P,[(-.050,1.000,.150),(.010,1.032,.165),(.065,1.044,.158),(.112,1.062,.138),(.146,1.086,.120)],[.018,.032,.031,.019,.006],.028)
    return smin(a,b,.010)
def TUFT(P):  # a small swept tuft
    return smin(curve(P,[(-.060,1.028,.070),(-.020,1.052,.080),(.025,1.074,.076),(.062,1.096,.064),(.084,1.122,.052)],[.020,.034,.034,.024,.012],.05),curve(P,[(-.035,1.018,.118),(.010,1.036,.124),(.050,1.050,.112),(.080,1.064,.096)],[.016,.026,.022,.011],.05),.012)
def sup(P,c,r,n):  # signed distance to a slightly squared ball
    q=np.abs(P-V(*c))/V(*r)+1e-6; k=(q**n).sum(-1)**(1/n); g=np.linalg.norm(q**(n-1)*(k**(1-n))[...,None]/V(*r),axis=-1); return (k-1)/np.maximum(g,1)
def skull(P):  # one smooth curve: round crown, plump cheeks, soft chin
    y=P[...,1]; b=1+.075*np.exp(-((y-.690)/.13)**2)-.05*np.clip((y-.80)/.26,0,1)**2; o=np.ones_like(b); return sup(P/np.stack([b,o,o],-1),(0,.772,-.010),(.346,.283,.268),2.25)
def muzz(P): return smin(ell(P,(0,.634,.228),(.104,.066,.088)),ell(sym(P),(.034,.644,.258),(.058,.044,.055)),.035)
def brow(S):
    x=S[...,0]-.128; y=S[...,1]-.895+5.5*x*x+.10*x; q=np.hypot(x/.040,y/.0165); return smax(skull(S)-.010,np.maximum((q-1)*.0165,.1-S[...,2]),.008)
def tuft(S): return smin(cone(S,(.318,.850,.005),(.392,.835,.0),.030,.006,(1,1,.7)),cone(S,(.322,.805,.005),(.385,.780,.0),.030,.006,(1,1,.7)),.012)
def parts(P):
    S=sym(P); d={}
    h=skull(P)
    h=smax(h,-ell(S,(EYE[0],EYE[1],.315),(.081,.088,.080)),.022)
    h=smin(h,brow(S),.003); h=smin(h,muzz(P),.012)
    
    if ID=='fox':
        for a,b,w in[((.285,.700,.030),(.402,.692,.010),.062),((.275,.640,.035),(.372,.612,.015),.050)]: h=smin(h,cone(S,a,b,w,.012,(1,1,.75)),.035)
    d['Head']=smin(h,HAIR(P),.012) if CAT else h if ID in('panda','rabbit') else smin(h,TUFT(P),.010)
    if CAT:
        e=cone(S,(.206,.945,0),(.300,1.092,-.008),.118,.048,(1,1,.54)); e=smax(e,-cone(S,(.210,.960,.080),(.294,1.070,.064),.083,.026,(1,1,.54)),.010)
    elif ID=='fox':
        e=cone(S,(.205,.950,-.005),(.314,1.142,-.015),.122,.038,(1,1,.50)); e=smax(e,-cone(S,(.209,.965,.076),(.306,1.108,.054),.087,.018,(1,1,.50)),.012)
    elif ID=='dog':
        e=curve(S*V(1.55,1,1),bez((.250*1.55,.990,-.012),(.335*1.55,.985,-.004),(.385*1.55,.850,.006),(.372*1.55,.690,.022),9),[.046,.058,.070,.082,.092,.098,.099,.094,.082],.07)*.72
    elif ID=='rabbit':
        e=curve(S*V(1,1,1.7),bez((.118,.985,-.020),(.140,1.120,-.030),(.178,1.230,-.034),(.190,1.330,-.030),9),[.054,.060,.066,.070,.071,.069,.064,.054,.040],.07)*.75; e=smax(e,-curve(S*V(1,1,1.7),bez((.126,1.050,.084),(.142,1.130,.088),(.176,1.220,.084),(.185,1.300,.078),9),[.028,.036,.042,.045,.046,.045,.040,.033,.022],.07)*.75,.012)
    else:
        e=ell(S,(.262,1.000,-.012),(.100,.100,.066)); e=smax(e,-ell(S,(.267,1.005,.058),(.064,.066,.048)),.014)
    d['earL']=np.where(P[...,0]>0,e,9); d['earR']=np.where(P[...,0]<=0,e,9)
    t=ell(P,(0,.232,.002),(.176,.172,.158)); t=smin(t,cone(P,(0,.27,0),(0,.43,-.002),.150,.108),.09)
    d['Torso']=t
    a=curve(S,[(.128,.405,0),(.208,.355,.006),(.258,.290,.020),(.276,.236,.034)],[.052,.054,.052,.050],.02); a=smin(a,ell(S,(.281,.198,.042),(.058,.066,.062)),.03)
    a=smin(a,cone(S,(.248,.228,.076),(.234,.196,.093),.022,.018),.014)
    d['Arm_L']=np.where(P[...,0]>0,a,9); d['Arm_R']=np.where(P[...,0]<=0,a,9)
    l=cone(S,(.092,.170,-.004),(.106,.03,-.004),.088,.070); l=smin(l,ell(S,(.110,.057-LEG,.036),(.076,.062,.106)),.05)
    for x in(.088,.132): l=smax(l,-cone(S,(x,.075-LEG,.150),(x,.025-LEG,.158),.0075,.0065),.010)
    l=smax(l,-(P[...,1]+LEG-.002),.014)
    d['Leg_L']=np.where(P[...,0]>0,l,9); d['Leg_R']=np.where(P[...,0]<=0,l,9)
    d['Tail']=curve(P,TAIL,[.044,.047,.052,.058,.063,.067,.068,.066,.050],.03) if CAT else curve(P,TAIL,[.045,.062,.082,.100,.115,.124,.125,.115,.092,.058,.014],.05) if ID=='fox' else curve(P,TAIL,[.044,.045,.046,.048,.050,.053,.055,.055,.046],.03) if ID=='dog' else ell(P,(0,.195,-.180),(.076,.074,.070))
    return d
JOIN={'Head':.03,'earL':.014,'earR':.014,'Torso':.03,'Arm_L':.035,'Arm_R':.035,'Leg_L':.05,'Leg_R':.05,'Tail':.03}
def body(P):
    d=parts(P); o=d['Torso']
    for k in('Head','earL','earR','Arm_L','Arm_R','Leg_L','Leg_R','Tail'): o=smin(o,d[k],JOIN[k] if k[:3]!='Arm' else .003+.034*np.clip((P[...,1]-.345)/.05,0,1))
    return o
def wrap(P):
    q=P-V(0,.462,.002); r=np.hypot(q[...,0]/1.08,q[...,2]); an=np.arctan2(q[...,0],q[...,2]); d=9
    for y,R,w,ph in[(-.022,.158,.036,.4),(.018,.150,.036,2.2)]:
        d_=np.hypot(r-R-.006*np.cos(an-ph),(q[...,1]-y-.012*np.cos(an+ph))/1.0)-w-.0025*np.sin(3*an+ph*3); d=d_ if isinstance(d,int) else smin(d,d_,.006)
    return d
TX=.052
def flap(P,back=0):
    t=ell(P,(0,.232,.002),(.176,.172,.158)); t=smin(t,cone(P,(0,.27,0),(0,.43,-.002),.150,.108),.09); x=P[...,0]-TX-back; hw=.043+.05*(.44-P[...,1])*.5
    q=np.stack([np.abs(x)-hw+.006,np.abs(P[...,1]-(.355+back*.5))-.100+.006,np.abs(t-.020-back*.1)-.010+.006],-1)
    d=np.minimum(q.max(-1),0)+np.linalg.norm(np.maximum(q,0),axis=-1)-.006; d=np.where(P[...,2]>0,d,9)
    cutx=np.abs(((x/ .0145)%1)-.5)*.0145   # fringe
    return smax(d,-np.maximum(cutx-.0022,P[...,1]-.290),.003)
def scarf(P): return smin(wrap(P),smin(flap(P),ell(P,(TX,.448,.168),(.050,.040,.034)),.008),.006)
# shiny pieces: (distance, colour, bone)
def gloss():
    G=[]; gold=(1.,.74,.24)
    G.append((lambda P:smin(ell(P,(0,.690,.318),(.034,.021,.022)),ell(P,(0,.678,.319),(.017,.018,.017)),.014),(.90,.36,.40) if CAT or ID=='rabbit' else (.050,.038,.055),'Head'))
    if CAT:
        def fish(P):
            q=(P-V(TX,.372,.186))/.95; d=ell(q,(-.006,0,0),(.034,.021,.016)); s=q.copy(); s[...,1]=np.abs(s[...,1]); return smin(d,cone(s,(.026,.002,0),(.050,.017,0),.006,.009,(1,1,.6)),.006)
        G.append((fish,gold,'Torso'))
        G.append((lambda P:np.hypot(np.hypot(P[...,0]-.362,P[...,1]-.998)-.025,P[...,2]-.028)-.0065,gold,'earL'))
        def star(P):
            q=P-V(.364,.951,.032); a=np.arctan2(q[...,0],q[...,1]); rr=np.hypot(q[...,0],q[...,1]); return np.maximum((rr-(.019+.007*np.cos(5*a)))*.75,np.abs(q[...,2])-.006)
        G.append((star,gold,'earL'))
    elif not PANDA:
        o=lambda P:P-V(TX,.368,.187)
        def badge(P):
            q=o(P); x=np.abs(q[...,0]); y=np.abs(q[...,1]); f=np.stack([x,y,q[...,2]],-1)
            if ID=='dog': return smin(cone(f,(0,0,0),(.022,0,0),.0085,.0085),ell(f,(.026,.0095,0),(.0115,.0115,.0105)),.004)
            if ID=='rabbit': d=cone(q,(0,.010,0),(0,-.034,0),.0165,.004,(1,1,.75)); return np.minimum(d,np.minimum(cone(f*V(1,0,1)+q*V(0,1,0),(0,.022,0),(.012,.042,0),.006,.003),cone(q,(0,.02,0),(0,.046,0),.006,.003)))
            if ID=='bear': return np.minimum(smin(ell(q,(0,-.008,0),(.026,.024,.015)),ell(q,(0,.010,0),(.018,.012,.012)),.006),ell(q,(0,.022,0),(.021,.0065,.014)))
            a=np.arctan2(q[...,0],q[...,1]); rr=np.hypot(q[...,0],q[...,1]); return np.minimum(np.hypot(rr-.027,q[...,2])-.0055,np.maximum((rr-(.013+.0095*np.cos(4*a)))*.7,np.abs(q[...,2])-.006))
        G.append((badge,gold,'Torso'))
        if ID=='rabbit':
            def bow(P):
                q=P-V(.212,1.004,.122); c_,s_=np.cos(.50),np.sin(.50); q=np.stack([q[...,0]*c_-q[...,1]*s_,q[...,0]*s_+q[...,1]*c_,q[...,2]],-1); f=np.stack([np.abs(q[...,0]),q[...,1],q[...,2]],-1); return smin(ell(f,(.050,.004,0),(.036,.033,.020)),cone(f,(.010,0,0),(.050,0,0),.012,.026,(1,1,.7)),.012)
            G.append((bow,(.93,.20,.46),'Head')); G.append((lambda P:ell(P,(.212,1.004,.134),(.017,.017,.017)),gold,'Head'))
    else:
        def bam(P):
            q=(P-V(TX,.366,.186))/1.0; d=9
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
def main(v,f):  # keep only the largest piece
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    e=np.concatenate([f[:,:2],f[:,1:]]); n,l=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(v),len(v))),directed=False); b=np.bincount(l).argmax(); log('pieces',n,np.sort(np.bincount(l))[-4:]); keep=l==b; m=np.cumsum(keep)-1; return v[keep],m[f[keep[f[:,0]]]]
hb=obj('hb',*main(*mesh(body,(-.5,-.08,-.46 if ID=='fox' else -.36),(.68 if ID=='fox' else .56,1.44 if ID=='rabbit' else 1.24,.38),.0045))); hs=obj('hs',*mesh(scarf,(-.27,.24,-.24),(.40,.56,.27),.0035)); log('sculpted',len(hb.data.polygons),len(hs.data.polygons))
lb=low(hb,8200,'lb'); ls=low(hs,1900,'ls')
def unwrap(angle):
    sel(ls,lb); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=angle,island_margin=.006,area_weight=.3); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.006); bpy.ops.object.mode_set(mode='OBJECT'); log('unwrapped')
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
            mat(h,'x',None,None if kind=='AO' else ([((260,260,260),.05,.002)] if h is hb else [((380,380,380),.30,.003)]))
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
        if not edge_:
            o_=k&(who[y0:y1,x0:x1]>0); far=o_&(np.linalg.norm(PP[y0:y1,x0:x1]-(A+v[...,None]*(B_-A)+w[...,None]*(C_-A)),axis=-1)>.03)
            if far.any(): OV.append((int(far.sum()),A.round(2).tolist(),PP[y0:y1,x0:x1][far][0].round(2).tolist()))
        PP[y0:y1,x0:x1][k]=(A+v[...,None]*(B_-A)+w[...,None]*(C_-A))[k]; who[y0:y1,x0:x1][k]=which
def attempt(a):
    global PP,who,OV
    unwrap(a); PP=np.zeros((TEX,TEX,3),f32); who=np.zeros((TEX,TEX),np.uint8); OV=[]; raster(lb,1); raster(ls,2); n=sum(q[0] for q in OV); print('OVERLAP',a,n); return n
tries={}
for a in(1.0,.9,.8,.7,.6,.5):   # two parts must never share texture
    tries[a]=attempt(a)
    if tries[a]<5: break
else: attempt(min(tries,key=tries.get))
raster(lb,1,True); raster(ls,2,True); log('raster',(who>0).mean()); nrm=bake('NORMAL'); ao=bake('AO')[...,0]; ao=ndimage.gaussian_filter(np.maximum(ao,ndimage.median_filter(ao,15)),2.5)
filled=who>0; idx=ndimage.distance_transform_edt(~filled,return_distances=False,return_indices=True); P=PP[idx[0],idx[1]]; cloth=who[idx[0],idx[1]]==2; ao=ao[idx[0],idx[1]]
def hexc(h): return np.array([(h>>16&255),(h>>8&255),h&255],f32)/255
st=noise(P,(150,30,150)); fine=noise(P+.37,(330,60,330)); soft=noise(P,(14,14,14))
J=P   # fur-edged borders
S=sym(J); D=parts(J); up=lambda x,a,b:np.clip((x-a)/(b-a),0,1)[...,None]
def lay(c,col,m): m=m if m.ndim==3 else m[...,None]; return c*(1-m)+hexc(col)*m if isinstance(col,int) else c*(1-m)+col*m
edge=lambda d,w=.006:np.clip(.5-d/w,0,1)
limb=lambda n:edge(np.minimum(D[n+'_L'],D[n+'_R'])-np.minimum(D['Torso'],D['Head']),.01)*(np.minimum(D[n+'_L'],D[n+'_R'])<.035)
ear=edge(np.minimum(D['earL'],D['earR'])-D['Head'],.01); eyed=np.hypot((S[...,0]-EYE[0])/.080,(S[...,1]-EYE[1])/.091); front=(P[...,2]>.12)
Q=sym(P); cream=0xFFF0DA; D0=0xD9601A
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
X=Q[...,0]; Y=P[...,1]
if CAT:
    c=np.broadcast_to(hexc(0xFF9836),P.shape).copy(); c=lay(c,0xFFA94E,.55*sm(P[...,1],.78,1.02)); c=lay(c,0xF27F22,.65*sm(-P[...,1],-.42,-.12)*(D['Head']>.01)); c=lay(c,0xF27F22,.35*sm(-P[...,2],.02,.25))
    c=lay(c,cream,edge(brow(Q)-.0025,.004)); c=lay(c,cream,edge(muzz(P)-.004,.004)*(D['Head']<.02))
    c=lay(c,cream,edge(ell(Q,(0,.235,.150),(.118,.150,.110)),.012)*(D['Torso']<.02)*(1-limb('Leg'))*(1-limb('Arm')))
    c=lay(c,cream,sm(-P[...,1],-.275,-.215)*limb('Arm')); c=lay(c,cream,sm(-P[...,1],-.070,-.005)*limb('Leg'))
    near=np.stack([np.linalg.norm(P-V(*q),axis=-1) for q in bez(TAIL[0],(.17,.10,-.26),(.44,.14,-.20),TAIL[-1],61)],-1).argmin(-1)/60; tl=edge(D['Tail']-np.minimum(D['Torso'],np.minimum(D['Head'],np.minimum(D['Arm_L'],D['Leg_L']))),.01)*(D['Tail']<.03)
    nf=ndimage.uniform_filter(near.astype(f32),5); c=lay(c,D0,tl*np.clip((np.sin(nf*31)-.45)/.12,0,1)*(nf<.74)*(nf>.30)); c=lay(c,cream,tl*np.clip((nf-.77)/.02,0,1))
    m=np.zeros(P.shape[:2],f32); X=Q[...,0]; Y=P[...,1]; taper=lambda t:np.sqrt(np.clip(t*(1-t)*4,0,1))
    for x0,lean,y0,y1,w in[(0,0,.930,1.09,.019),(.064,.10,.950,1.09,.015)]:
        t=(Y-y0)/(y1-y0); m=np.maximum(m,edge(np.abs(X-x0-lean*(Y-y0))-w*taper(t),.004)*(t>0)*(t<1)*(P[...,2]>.02)*(np.minimum(D['earL'],D['earR'])>.01))
    for x0,w,y0,y1 in[(0,.026,.76,1.03),(.105,.021,.82,1.01)]:
        t=(Y-y0)/(y1-y0); m=np.maximum(m,edge(np.abs(X-x0)-w*taper(t),.005)*(t>0)*(t<1)*(P[...,2]<-.05)*(D['Head']<.02))
    for y in(.36,.285): m=np.maximum(m,edge(np.abs(Y-y-.12*X)-.015*np.sqrt(np.clip(1-(X/.11)**2,0,1)),.005)*(X<.11)*(P[...,2]<-.05)*(D['Torso']<.02))
    hair=np.clip((.014-HAIR(P))/.006,0,1)*(P[...,1]>.99); c=lay(c,D0,m*(1-hair)); c=lay(c,0xF0701E,hair)
    inner=edge(cone(Q*V(1,1,0),(.211,.966,0),(.294,1.072,0),.071,.021),.006)*(P[...,2]>.004)*np.clip((D['Head']-.008)/.006,0,1); c=lay(c,0xF58F86,inner)
    c=lay(c,0xFF6F66,.62*sm(-np.hypot((X-.228)/.062,(Y-.645)/.044),-1.0,-.05)*(P[...,2]>.02)*(muzz(P)>.004))
elif not PANDA:
    #      base     crown    shade    light    dark     hair     brow     blush
    K=dict(fox=(0xF4662A,0xFF7E3A,0xDB4C18,0xFFF1DF,0x3E222C,0xE2561C,0xFFF1DF,0xFF7F78),dog=(0xF8B868,0xFFCB82,0xE89F4C,0xFFF4E2,0x86452A,0xE9A352,0x86452A,0xFF7F70),
        rabbit=(0xFFFAF6,0xFFFFFF,0xF0E2E6,0xFFFFFF,0xFF9FB2,0xFFFFFF,0xB98A86,0xFF8A9A),bear=(0xB76C3C,0xC67C48,0x9A5228,0xFBE3C4,0x6E3820,0x9C552B,0xF3D3AC,0xF0705C))[ID]
    base_,crown,shade,light,dark,hairc,browc,blush=K; ears=np.minimum(D['earL'],D['earR']); hd=(D['Head']<.02)
    c=np.broadcast_to(hexc(base_),P.shape).copy(); c=lay(c,crown,.6*sm(Y,.78,1.02)); c=lay(c,shade,.55*sm(-Y,-.42,-.12)*(D['Head']>.01)); c=lay(c,shade,.35*sm(-P[...,2],.02,.25))
    if ID=='fox': # cream runs from the muzzle along the cheeks and out into the fluff
        yb=.632+.62*np.maximum(X-.095,0)**1.25-1.1*np.maximum(.06-P[...,2],0); c=lay(c,light,edge(Y-yb,.005)*hd*(P[...,2]>-.08)*(D['Torso']>.004))
    if ID=='dog':
        q=P*V(-1,1,1)-V(.142,.738,0); x=q[...,0]*np.cos(.35)+q[...,1]*np.sin(.35); y=-q[...,0]*np.sin(.35)+q[...,1]*np.cos(.35); c=lay(c,dark,edge((np.hypot(x/.110,y/.120)-1)*.11,.004)*front*hd)
        t=np.clip((Y-.70)/.27,0,1); c=lay(c,light,edge(X-.036*np.sqrt(np.clip(1-t*t,0,1)),.004)*(Y>.66)*(Y<.97)*front*hd)
    c=lay(c,browc,edge(brow(Q)-.0025,.004)); c=lay(c,light,edge(muzz(P)-.004,.004)*hd)
    if ID!='rabbit': c=lay(c,light,edge(ell(Q,(0,.235,.150),(.118,.150,.110)),.012)*(D['Torso']<.02)*(1-limb('Leg'))*(1-limb('Arm')))
    paw=light if ID in('dog','rabbit') else dark; c=lay(c,paw,sm(-Y,-.285,-.205)*limb('Arm')); c=lay(c,paw,sm(-Y,-.085,.0)*limb('Leg'))
    if TAIL is not None:
        near=np.stack([np.linalg.norm(P-V(*q),axis=-1) for q in bez(*( [(0,.19,-.13),(.17,.08,-.30),(.50,.10,-.24),(.43,.52,-.17)] if ID=='fox' else [(0,.19,-.13),(.13,.12,-.25),(.34,.14,-.22),(.36,.40,-.17)]),61)],-1).argmin(-1)/60; nf=ndimage.uniform_filter(near.astype(f32),5)
        tl=edge(D['Tail']-np.minimum(D['Torso'],np.minimum(D['Head'],np.minimum(D['Arm_L'],D['Leg_L']))),.01)*(D['Tail']<.03); c=lay(c,light,tl*np.clip((nf-(.70 if ID=='fox' else .80))/.02,0,1))
    if ID!='rabbit': c=lay(c,hairc,np.clip((.012-TUFT(P))/.006,0,1)*(Y>1.0)*(ears>.004))
    hm=np.clip((D['Head']-.006)/.006,0,1)
    if ID=='fox':
        c=lay(c,dark,ear*sm(Y,1.075,1.108)); c=lay(c,0xF7958A,edge(cone(Q*V(1,1,0),(.210,.968,0),(.299,1.090,0),.073,.013),.006)*(P[...,2]>.0)*hm)
    if ID=='dog': er=ear*(Y>.57)*(X>.2)*(ears<.03); c=lay(c,dark,er); c=lay(c,0x6A3420,er*.5*sm(-Y,-.80,-.66))
    if ID=='rabbit': c=lay(c,0xFF9FB2,edge(curve(Q*V(1,1,0),bez((.126,1.050,0),(.142,1.130,0),(.176,1.220,0),(.185,1.296,0),9),[.022,.030,.036,.039,.040,.038,.034,.027,.017],.05),.007)*(P[...,2]>-.012)*hm)
    if ID=='rabbit': c=lay(c,0x9C7682,.85*edge((np.hypot((X-EYE[0]-.003)/.0815,(Y-EYE[1])/.0895)-1)*.085,.004)*front*(muzz(P)>.002))
    if ID=='bear': c=lay(c,0xE9A37C,ear*edge(ell(Q,(.267,1.005,.058),(.061,.063,.046)),.008)*(P[...,2]>0))
    bx,by=(.232,.628) if ID=='fox' else (.254,.622) if ID=='dog' else (.232,.640); c=lay(c,blush,.60*sm(-np.hypot((X-bx)/.058,(Y-by)/.040),-1.0,-.05)*(P[...,2]>.02)*(muzz(P)>.004)*(ear<.5))
else:
    ink=0x2B2633; c=np.broadcast_to(hexc(0xFFFAF2),P.shape).copy(); c=lay(c,0xEFE6DE,.6*sm(-P[...,2],.02,.25))
    legs=np.minimum(D['Leg_L'],D['Leg_R']); c=lay(c,ink,limb('Arm')); c=lay(c,ink,limb('Leg')*edge(Y-.150-.10*X,.006)); c=lay(c,ink,ear)
    c=lay(c,ink,edge(np.abs(Y-.400)-.052-.10*(X-.06),.005)*(D['Torso']<.03))
    q=Q-V(.150,.734,0); x=q[...,0]*np.cos(.5)+q[...,1]*np.sin(.5); y=-q[...,0]*np.sin(.5)+q[...,1]*np.cos(.5); c=lay(c,ink,edge((np.hypot(x/.106,y/.122)-1)*.11,.004)*front*(muzz(P)>.003))
    c=lay(c,ink,edge(brow(Q)-.0025,.004)); c=lay(c,0x7A5560,ear*edge(ell(Q,(.267,1.005,.058),(.061,.063,.046)),.008)*(P[...,2]>0))
    c=lay(c,0x4A4356,limb('Arm')*sm(-Y,-.27,-.18)*.5)
    c=lay(c,0xFF8A8C,.60*sm(-np.hypot((X-.246)/.054,(Y-.617)/.036),-1.0,-.05)*(P[...,2]>.02)*(muzz(P)>.004))
smile=np.maximum(np.abs(np.hypot(X-.031,(Y-.650)*1.05)-.0315),(Y-.6535))-.0036; smile=np.minimum(smile,cone(Q*V(1,1,0),(0,.668,0),(0,.642,0),.0036,.0036)); smile=np.minimum(smile,np.hypot(X-.0625,Y-.654)-.0040)
c=lay(c,0x4A1C1C,edge(smile,.0025)*(P[...,2]>.2)*(muzz(P)<.01))
pad=0xF2868E
for x in(.066,.110,.154): c=lay(c,pad,edge(ell(Q,(x,-LEG+.002,.112),(.016,.012,.017)),.003))
c=lay(c,pad,edge(ell(Q,(.110,-LEG-.002,.035),(.044,.012,.036)),.004))
c*=(.985+.03*soft)[...,None]
# cloth
base=hexc(dict(cat=0x14A29A,panda=0x2E9E4F,fox=0x14A29A,dog=0xD93A46,rabbit=0xEC4F86,bear=0xD93A46)[ID]); w=.5+.5*np.sin(P[...,0]*900)*np.sin(P[...,1]*900); k=np.broadcast_to(base,P.shape)*(.95+.06*w+.05*soft)[...,None]
k=k*(1-.10*(np.abs(((P[...,1]*140)%1)-.5)<.12)*(P[...,1]<.44))[...,None]
alb=np.where(cloth[...,None],k,c)*(1-.24*(1-np.clip(ao*1.2,0,1)))[...,None]
nm=ndimage.median_filter(nrm[...,:3],size=(11,11,1)); bad=(nrm[...,2]<.62)|(np.abs(nrm[...,:3]-nm).max(-1)>.17); nrm[bad,:3]=nm[bad]; low_=nrm[...,2]<.55; nrm[low_,:3]=(.5,.5,1); n=nrm[idx[0],idx[1],:3]; n=np.clip(n,0,1)
def enc(a,q): b=io.BytesIO(); Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(b,'WEBP',quality=q,method=6); return b.getvalue()
colJ=enc(alb,82); nrmJ=enc(n[...,:3],78); log('painted',len(colJ),len(nrmJ))
# ---------- eye ----------
E=512; yy,xx=np.mgrid[0:E,0:E].astype(f32)/E*2-1; r=np.hypot(xx,yy*.92-.02); e=np.zeros((E,E,3),f32)+hexc(0xFFF9F0)
def disc(e,c0,m): return e*(1-m[...,None])+np.asarray(c0,f32)*m[...,None]
a0=np.arctan2(yy,xx); rays=.5+.5*np.sin(a0*46+3*np.sin(a0*7)); g=np.clip((yy+.55)/1.2,0,1); warm=(hexc(0x5A220A)*(1-g[...,None])+hexc(0xFFB52E)*g[...,None]) if 1 else 0
def eye_(GAZE,HL):
    global e
    e=np.zeros_like(e)+hexc(0xFFFDF8); e=e*(1-.16*np.clip((-yy-.25)/.5,0,1))[...,None]
    ix,iy=GAZE,-.02; q=np.hypot(xx-ix,(yy-iy)*.94); t=np.clip((yy-iy+.25)/.8,0,1); warm=hexc(0x7A3A12)*(1-t[...,None])+hexc(0xE8942E)*t[...,None]
    e=disc(e,hexc(0x3A1A10),np.clip((.68-q)/.02,0,1)); m=np.clip((.635-q)/.03,0,1); e=e*(1-m[...,None])+warm*m[...,None]
    e=disc(e,hexc(0x140C10),np.clip((.50-q)/.03,0,1)); e=disc(e,(1,1,1),np.clip((.155-np.hypot(xx-ix+HL,yy-iy+.24))/.02,0,1)); e=disc(e,(1,1,1),.9*np.clip((.065-np.hypot(xx-ix-HL*.9,yy-iy-.22))/.02,0,1))
    e=disc(e,hexc(0x3A1A14),np.clip((np.hypot(xx*.97,yy)-.875)/.02,0,1)*np.clip((-.30-yy)/.12,0,1)); return enc(e,92)
eyeJ=eye_(-.16,.17); eyeJ2=eye_(.16,.17)
def dome(nu=28,nv=9,rx=.0790,ry=.0870,rz=.050):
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
    for q in an['samplers']: a,t=old(q['input']); v,tv=old(q['output']); hip=[c for c in an['channels'] if J0['nodes'][c['target']['node']]['name']=='Hips' and c['target']['path']=='translation' and c['sampler']==len(ss)]; v=v.reshape(-1,3)+np.array([0,LEG,0],f32) if hip else v; ss.append({**q,'input':acc(a,t,True),'output':acc(v.reshape(-1).astype(f32),tv)})
    out['animations'].append({**an,'samplers':ss})
for n in out['nodes']:
    if n['name'].startswith('HandSocket'): n['translation'][0]+=.030 if n['name'][-1]=='L' else -.030; n['translation'][1]-=.012
name={n['name']:i for i,n in enumerate(J0['nodes'])}; world={}
def walk(i,M):
    n=J0['nodes'][i]; L=np.eye(4)
    if 'rotation' in n and n['name']!='Head': x,y,z,w=n['rotation']; L[:3,:3]=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]
    L[:3,:3]=L[:3,:3]*np.array(n.get('scale',[1,1,1])); L[:3,3]=n.get('translation',[0,0,0]); world[i]=M@L; [walk(k,world[i]) for k in n.get('children',[])]
[walk(i,np.eye(4)) for i in J0['scenes'][0]['nodes']]
for i in world: world[i]=world[i].copy(); world[i][1,3]+=LEG
for n in out['nodes']:
    if n['name']=='Hips': n['translation'][1]+=LEG
BONES=['Torso','Head','Arm_L','Arm_R','Leg_L','Leg_R','Tail','earL','earR']
inv=np.stack([np.linalg.inv(world[name[k]]).T for k in BONES]).astype(f32); out['skins']=[{'joints':[name[k] for k in BONES],'inverseBindMatrices':acc(inv.reshape(-1),'MAT4'),'skeleton':name['Torso']}]
def weights(v):
    d=parts(v); D=np.stack([d[k] for k in BONES],1); m=D.min(1,keepdims=True); w=np.exp(-np.maximum(D-m,0)*(62+260*np.clip((.36-v[:,1:2])/.05,0,1)*np.clip((v[:,1:2]-.13)/.04,0,1))); o=np.argsort(-w,1)[:,:4]; w=np.take_along_axis(w,o,1); w[w<.03]=0; return o.astype(np.uint8),(w/w.sum(1,keepdims=True)).astype(f32)
def lowmesh(o):
    m=o.data; m.calc_loop_triangles(); L=len(m.loops); vi=np.empty(L,np.int32); m.loops.foreach_get('vertex_index',vi); co=np.empty(len(m.vertices)*3,f32); m.vertices.foreach_get('co',co); co=toG(co.reshape(-1,3)); no=np.empty(L*3,f32); m.corner_normals.foreach_get('vector',no); no=toG(no.reshape(-1,3)); uv=np.empty(L*2,f32); m.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); uv[:,1]=1-uv[:,1]
    t=np.empty(len(m.loop_triangles)*3,np.int32); m.loop_triangles.foreach_get('loops',t); key=np.concatenate([co[vi],no,uv],1); u,ix=np.unique(np.round(key,5),axis=0,return_inverse=True); return u[:,:3],u[:,3:6],u[:,6:],ix.reshape(-1)[t]
def prim(v,n,uv,i,mat,skin=None,col=None):
    v=v+V(0,LEG,0) if skin else v; a={'POSITION':acc(v.astype(f32),'VEC3',True),'NORMAL':acc(np.pad(np.round(n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6)*127).astype(np.int8),((0,0),(0,1))),'VEC3',norm=True,stride=4)}
    if uv is not None:a['TEXCOORD_0']=acc(np.round(np.clip(uv,0,1)*65535).astype(np.uint16),'VEC2',norm=True)
    if col is not None:a['COLOR_0']=acc(col.astype(f32),'VEC3')
    if skin:a['JOINTS_0']=acc(skin[0],'VEC4');a['WEIGHTS_0']=acc(np.round(skin[1]*255).astype(np.uint8),'VEC4',norm=True)
    return {'attributes':a,'indices':acc(i.reshape(-1).astype(np.uint16 if len(v)<65535 else np.uint32),'SCALAR'),'material':mat}
for d in(colJ,nrmJ,eyeJ,eyeJ2): out['images'].append({'bufferView':view(d),'mimeType':'image/webp'}); out['textures'].append({'source':len(out['images'])-1})
out['materials']=[{'name':'Fur','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':.90},'normalTexture':{'index':1,'scale':.8}},{'name':'BakedEye','pbrMetallicRoughness':{'baseColorTexture':{'index':2},'metallicFactor':0,'roughnessFactor':.32}},{'name':'Gloss','pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.28}},{'name':'BakedEye','pbrMetallicRoughness':{'baseColorTexture':{'index':3},'metallicFactor':0,'roughnessFactor':.32}}]
vb,nb,ub,ib=lowmesh(lb)
g_=np.stack([body(vb+V(*d))-body(vb-V(*d)) for d in((.003,0,0),(0,.003,0),(0,0,.003))],-1); g_/=np.linalg.norm(g_,axis=-1,keepdims=True)+1e-9; bad_=(g_*nb).sum(-1)<.6; nb=np.where(bad_[:,None],g_,nb).astype(f32); log('normals fixed',int(bad_.sum()))
vs,ns,us,is_=lowmesh(ls); o1,w1=weights(vb); o2=np.zeros((len(vs),4),np.uint8); w2=np.zeros((len(vs),4),f32); w2[:,0]=1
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
PIV=V(0,.648,.300)
def grin(P): return np.maximum(muzz(P)-.0045,np.maximum((np.hypot(P[...,0]/.060,(P[...,1]-.646)/.062)-1)*.06,np.maximum(P[...,1]-.646-2.2*P[...,0]**2,.22-P[...,2])))
v,f=mesh(grin,(-.075,.57,.20),(.075,.67,.34),.0016); h=obj('grin',v,f); l=low(h,700,'gl'); m=l.data; m.calc_loop_triangles(); v=toG(np.array([q.co for q in m.vertices],f32)); n=toG(np.array([q.normal for q in m.vertices],f32)); f=np.array([t.vertices for t in m.loop_triangles])
pink=np.clip((1-np.hypot(v[:,0]/.040,(v[:,1]-.592)/.026))/.12+.5,0,1)[:,None]; col=hexc(0x5A1624)**2.2*(1-pink)+hexc(0xF4697C)**2.2*pink
out['meshes'].append({'name':'MouthOpen','primitives':[prim(v-PIV,n,None,f,2,None,col)]}); out['nodes'].append({'name':'MouthOpen','mesh':len(out['meshes'])-1,'translation':(PIV+V(0,LEG,0)-world[name['Head']][:3,3]).tolist(),'scale':[.001,.001,.001]}); mo=len(out['nodes'])-1; out['nodes'][name['Head']].setdefault('children',[]).append(mo)
for an in out['animations']:
    if an['name']=='Celebrate':
        an['samplers'].append({'input':acc(np.array([0,.15,1.4,1.6],f32),'SCALAR',True),'output':acc(np.array([.001,.001,.001,1,1,1,1,1,1,.001,.001,.001],f32),'VEC3'),'interpolation':'LINEAR'}); an['channels'].append({'sampler':len(an['samplers'])-1,'target':{'node':mo,'path':'scale'}})
v,n,u,i=dome(); W=world[name['eyeL']][:3,3]
for side,key in[(1,'eyeL'),(-1,'eyeR')]:
    t=V(side*EYE[0],EYE[1]+LEG,EYE[2]-.014)-world[name[key]][:3,3]; a=side*.30; R=np.array([[math.cos(a),0,math.sin(a)],[0,1,0],[-math.sin(a),0,math.cos(a)]]); out['meshes'].append({'name':key,'primitives':[prim(v@R.T+t,n@R.T,u,i,1 if side>0 else 3)]}); out['nodes'][name[key]]['mesh']=len(out['meshes'])-1
while len(B)%4:B.append(0)
out['buffers']=[{'byteLength':len(B)}]; js=json.dumps(out,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
open(OUT+f'/{ID}.glb','wb').write(struct.pack('<III',0x46546c67,2,28+len(js)+len(B))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(B),0x4e4942)+bytes(B))
log('done bytes',28+len(js)+len(B),'tris',(len(ib)+len(is_))//3+sum(map(len,gi))+2*len(i),'fur',len(ib)//3)
