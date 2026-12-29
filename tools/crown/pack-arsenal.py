"""Pack Blender passes. The centre of each tile is the in-game pivot."""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

root=Path(sys.argv[1])
for tier in range(1,4):
    for style,parts in [('cannon',['barrel','wheel']),('ufo',['ufo']*10),('swords',['swords']*10)]:
        cols=min(len(parts),5)
        sheet=Image.new('RGBA',(400*cols,208*(len(parts)//cols)))
        for i,part in enumerate(parts):
            frame=Image.open(root/f'{part}-{tier}-{0 if style=="cannon" else i}.png').convert('RGBa')
            frame=frame.crop((24,24,424,232)).filter(ImageFilter.GaussianBlur(.76))
            sheet.paste(frame.convert('RGBA'),(400*(i%cols),208*(i//cols)))
        sheet.save(f'public/models/crown/{style}-{tier}.webp',quality=91,method=6)
