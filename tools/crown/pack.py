import sys
from pathlib import Path
from PIL import Image
sheet=Image.new('RGBA',(1600,1440))
for i in range(15):
    sheet.paste(Image.open(Path(sys.argv[1])/f'{i}.png'),(320*(i%5),480*(i//5)))
sheet.save('public/models/crown/hammer.webp',quality=93,method=6)
