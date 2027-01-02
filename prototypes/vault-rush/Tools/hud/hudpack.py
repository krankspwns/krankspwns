"""Packs the captured screen pieces into one sheet. usage: python3 hudpack.py <pieces> <Resources/HUD> <places.json>"""
import sys,json,glob,os
from PIL import Image
src,out,places=sys.argv[1:4];os.makedirs(out,exist_ok=True)
rect={}
for f in ('lobby','run','more'):rect.update(json.load(open(f'{src}/_{f}.json')))
skip={'marker','grab_frame','pour','pour_empty','lob_mode','score_x','feed_x','banner_plain','banner_gold','banner_red'};items=[]
K=lambda n:1.4 if n in('panel','hunted','hunted_dark') else 2.2 if n[:4] in('note','lob_','bann','map_','feed') else 2.59 if n[:3] in('hp_','sac') else 2.2 if n[:3]=='sco' and n!='score_multi' else 3
for f in sorted(glob.glob(src+'/*.png')):
    n=os.path.basename(f)[:-4]
    if n in skip:continue
    m=Image.open(f).convert('RGBA');r=rect.get(n,[0,0,64,64])
    if not n.startswith(('fx_','i_','p_')) and m.getbbox():
        b=m.getchannel('A').point(lambda v:255*(v>3)).getbbox();q=r[2]/m.width;m=m.crop(b);r=[r[0]+b[0]*q,r[1]+b[1]*q,(b[2]-b[0])*q,(b[3]-b[1])*q]
    if n.startswith('fx_'):m=m.resize((210,97),Image.LANCZOS)
    elif n[:2] in('i_','p_'):m=m.resize((160,160),Image.LANCZOS);r=[0,0,64,64]
    else:m=m.resize((max(1,round(r[2]*K(n))),max(1,round(r[3]*K(n)))),Image.LANCZOS)
    items.append((n,m,r))
W=2048;x=y=h=2;sheet=Image.new('RGBA',(W,2048),(0,0,0,0));idx={}
disc=Image.new('L',(256,256),0)
from PIL import ImageDraw
ImageDraw.Draw(disc).ellipse((2,2,253,253),fill=255);disc=disc.resize((64,64),Image.LANCZOS);d=Image.new('RGBA',(64,64),(255,)*4);d.putalpha(disc)
tri=Image.new('L',(256,256),0);ImageDraw.Draw(tri).polygon([(128,250),(6,20),(250,20)],fill=255);t=Image.new('RGBA',(64,64),(255,)*4);t.putalpha(tri.resize((64,64),Image.LANCZOS))
me=Image.new('L',(288,288),0);ImageDraw.Draw(me).polygon([(144,10),(276,278),(144,220),(12,278)],fill=255);a=Image.new('RGBA',(72,72),(255,)*4);a.putalpha(me.resize((72,72),Image.LANCZOS))
cr=Image.new('L',(288,208),0);ImageDraw.Draw(cr).polygon([(4,40),(72,120),(144,4),(216,120),(284,40),(256,204),(32,204)],fill=255);c=Image.new('RGBA',(72,52),(255,)*4);c.putalpha(cr.resize((72,52),Image.LANCZOS))
import math
beam=Image.new('RGBA',(96,96));px=beam.load()
for i in range(96):
    for j in range(96):
        dx=(i-47.5)/47.5;dy=(95-j)/95;q=math.hypot(dx,dy);ang=abs(math.atan2(dx,dy))
        if q<1 and ang<.57:px[i,j]=(64,250,255,int(179*max(0,1-dy)))
items+=[('disc',d,[0,0,64,64]),('ally',t,[0,0,64,64]),('me',a,[0,0,64,64]),('crown',c,[0,0,72,52]),('beam',beam,[0,0,96,96]),('white',Image.new('RGBA',(12,12),(255,)*4),[0,0,4,4])]
for n,m,r in sorted(items,key=lambda q:-q[1].height):
    if x+m.width+2>W:x=2;y+=h+3;h=0
    if os.environ.get("V"):print(n,m.size,y)
    assert y+m.height<2048,(n,y)
    sheet.paste(m,(x,y));k=2 if n=='white' else 0
    idx[n]=[x+k,y+k,m.width-2*k,m.height-2*k]+[round(v,2) for v in r];x+=m.width+3;h=max(h,m.height)
print(len(idx),'sprites, sheet used to',y+h)
sheet.save(out+'/sheet.png',optimize=True);json.dump({'art':idx,'places':json.load(open(places))},open(out+'/hud.json','w'),separators=(',',':'))
