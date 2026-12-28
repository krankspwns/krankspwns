import sys
from pathlib import Path
from PIL import Image, ImageFilter
sheet=Image.new('RGBA',(1600,1440))
for i in range(15):
    texture = Image.open(Path(sys.argv[1])/f'{i}.png').convert("RGBa")
    # Filter in premultiplied alpha to keep the gold silhouette clean.
    sheet.paste(texture.filter(ImageFilter.GaussianBlur(.7)).convert("RGBA"),(320*(i%5),480*(i//5)))
sheet.save('public/models/crown/hammer.webp',quality=93,method=6)
