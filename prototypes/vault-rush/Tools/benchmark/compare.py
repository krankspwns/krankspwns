from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import sys
labels=['Central arena','Golden Guardian','Fox','Panda','Rabbit','Vault architecture','Titan Smash  /  Charge','Titan Smash  /  Impact','Running','Punch']
sets=list(zip(sys.argv[1:],['THREE.JS    /    MATCHED','UNITY 6    /    BASELINE','UNITY 6    /    ENHANCED'],['#67e1c8','#ffcb83','#c5a6ff']))
def font(n):return ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf',n)
for i,name in enumerate(labels):
 out=Image.new('RGB',(len(sets)*1920+16*(len(sets)+1),1240),'#10161f');draw=ImageDraw.Draw(out)
 for j,(prefix,label,col) in enumerate(sets):
  x=16+j*1936;img=Image.open(f'media/{prefix}{i}.png').convert('RGB')
  assert img.size==(1920,1080) and max(a[1] for a in img.getextrema())>120
  out.paste(img,(x,90))
  draw.text((x+10,24),label,font=font(43),fill=col)
  draw.text((x+10,1184),f'{i+1:02d}     /     {name}',font=font(32),fill='#ffffff')
 out.save(f'media/compare{i}.jpg',quality=95,subsampling=0)
