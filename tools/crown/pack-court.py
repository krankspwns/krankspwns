"""python3 tools/crown/pack-court.py /tmp/court [attack ...]"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

root=Path(sys.argv[1])
for name in sys.argv[2:] or sorted(p.stem[:-2] for p in root.glob('*-0.png') if p.stem!='assassin-0'):
    parts=[name]*8
    if name=='ninja': parts+=['assassin']*8
    sheet=Image.new('RGBA',(3072,1504) if name=='ninja' else (1440,480))
    for i,part in enumerate(parts):
        with Image.open(root/f'{part}-{i%8}.png') as image:
            if part=='assassin':
                frame=image.convert('RGBa').resize((768,512),Image.Resampling.LANCZOS)
                sheet.paste(frame.convert('RGBA'),(768*(i%4),480+512*((i-8)//4)))
                continue
            frame=image.convert('RGBa').filter(ImageFilter.GaussianBlur(.87))
            sheet.paste(frame.resize((360,240),Image.Resampling.LANCZOS).convert('RGBA'),(360*(i%4),240*(i//4)))
    sheet.save(f'public/models/crown/{name}.webp',quality=89,method=6)
