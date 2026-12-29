"""Bake eight phase-locked poses for the storm and gravity well.
Run python3 tools/crown/sky.py from the repository root with NumPy, SciPy and Pillow.
"""
import numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image

rng=np.random.default_rng(45)
grid=rng.standard_normal((128,128)).astype('f')
y,x=np.mgrid[-240:240,-360:360].astype('f')/120

def noise(u,v):
    return map_coordinates(grid,[v,u],order=1,mode='grid-wrap')

def band(d,w):
    return np.exp(-np.square(d/w))

def rgba(rgb,alpha):
    return np.clip(np.dstack([rgb,alpha*255]),0,255).astype('uint8')

def space(t):
    # Turbulent near-side disc and two lensed arcs over the dark core.
    r=np.hypot(x,y)
    angle=np.arctan2(y,x)
    dx=x*.968-y*.251
    dy=x*.251+y*.968
    phi=np.arctan2(dy*4.9,dx)
    dist=np.hypot(dx,dy*4.9)
    light=np.zeros_like(r)
    for v,w in [(9,1),(26,.6),(74,.2)]:
        light+=w*noise(v*dist+np.sin(3*phi+t),4*np.sin(phi-t+dist*3))
    glow=band(dist-1.39,.742)*np.clip(1+.37*light,0,2)
    glow*=np.clip((r-.88)*16+(dy>0),0,1)
    glow*=np.clip((2.91-dist)*2,0,1)
    arc=band(r-.91,.098)*(.59+.33*np.cos(4*angle-3*t+r*37))
    arc+=band(r-.858,.019)*1.72+band(r-.985,.009)*.61
    glow+=.88*band((dy-.025*np.sin(dx*2))*(1+.36*np.abs(dx)),.063)*band(dx,1.94)*(1+.26*light)
    heat=arc+glow*(1-dx*.24)
    core=band(r-.88,.31)
    rgb=heat[...,None]*[316,127,43]+core[...,None]*[52,14,97]
    rgb+=np.maximum(0,heat-.69)[...,None]*[38,198,482]
    rgb+=band(r-.847,.027)[...,None]*[136,192,255]
    return rgba(rgb,np.maximum(np.clip((.884-r)*36,0,1),np.clip(heat*3+core*.7,0,1)))

def storm(t):
    # March through a stack of advected density slices. Bright rims face
    # the moon above the cloud, a second light blooms inside its belly.
    u=x+np.cos(t)*.062
    v=y+.08*np.sin(2*x+t)
    f=noise(u*2,v*2)*.123+noise(u*6,v*6)*.051+noise(u*14,v*14)*.021+noise(u*37,v*37)*.009
    density=np.full_like(x,-5)
    for cx,cy,r in [(-1.93,.11,.41),(-1.28,-.051,.69),(-.51,-.249,.859),(.49,-.323,.794),(1.34,-.044,.676),(1.97,.146,.434),(0,.11,.734)]:
        density=np.maximum(density,r-np.hypot(u-cx,v-cy))
    d=density+f*.61
    opacity=np.zeros_like(x)
    rgb=np.zeros(x.shape+(3,),dtype='f')
    for z in np.linspace(.71,0,15):
        tex=d-1.8*z*z+.078*noise(3*u+z*3,3*v-z*2)
        weight=np.clip(tex*7,0,.74)*(1-opacity)
        edge=np.clip(tex-np.roll(tex,(10,4),axis=(0,1)),0,.3)
        rim=band(tex,.051)*(.76-.58*v)
        flash=band(v-.43,.41)*band(u,1.42)*(.97+np.sin(t*3+u*5)*.37)
        rgb+=weight[...,None]*([20,17,53]+edge[...,None]*[230,280,377]+rim[...,None]*[56,64,88]+flash[...,None]*[76,59,152])
        opacity+=weight
    return rgba(rgb/np.maximum(.01,opacity[...,None]),opacity)

for name,draw in [('blackhole',space),('thunder',storm)]:
    sheet=Image.new('RGBA',(1440,480))
    for i in range(8):
        frame=Image.fromarray(draw(i*np.pi/4))
        sheet.paste(frame.resize((360,240),Image.Resampling.LANCZOS),(360*(i%4),240*(i//4)))
    sheet.save('public/models/crown/'+name+'.webp',quality=93)
