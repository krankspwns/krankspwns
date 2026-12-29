"""python tools/crown/pack-forge.py RENDERS [name ...]  — sheets for the game; each tile's centre is the pivot."""
import sys
from pathlib import Path
from PIL import Image
root = Path(sys.argv[1]); dest = Path('public/models/crown')
LAY = {'hammer': (5, 15), 'swords': (5, 10), 'ufo': (5, 10), 'cannon': (2, 2), **{n: (4, 8) for n in ('katana', 'ice', 'meteors', 'comet', 'cards', 'ninja')}}
def sheet(files, cols):
    tiles = [Image.open(f).convert('RGBa') for f in files]; w, h = tiles[0].size; o = Image.new('RGBA', (w * cols, h * (len(tiles) // cols)))
    for i, t in enumerate(tiles): o.paste(t.convert('RGBA'), (w * (i % cols), h * (i // cols)))
    return o
for name in sys.argv[2:] or LAY:
    cols, n = LAY[name]
    for tier in ('-1', '-2', '-3') if name in ('swords', 'ufo', 'cannon') else ('',):
        files = [root / f'barrel{tier}-0.png', root / f'wheel{tier}-0.png'] if name == 'cannon' else [root / f'{name}{tier}-{i}.png' for i in range(n)]
        o = sheet(files, cols)
        if name == 'ninja':     # the painted figure below the stars is kept for phones without WebGL
            old = Image.open(dest / 'ninja.webp').convert('RGBA'); o = o.resize((1440, 480), Image.LANCZOS); old.paste(o, (0, 0)); o = old
        o.save(dest / f'{name}{tier}.webp', quality=90, method=6); print(name + tier, o.size, round((dest / f'{name}{tier}.webp').stat().st_size / 1024), 'KB')
