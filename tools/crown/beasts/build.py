"""python build.py [names] writes public/models/crown/beast-<name>.bin"""
import sys, os, importlib
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
OUT = os.environ.get('OUT') or os.path.join(here, '../../../public/models/crown')
MAKE = dict(wolf=('hounds', 'hound', False), kitsune=('hounds', 'hound', True), dragon=('dragon', 'dragon'), eagle=('eagle', 'eagle'), shark=('sea', 'shark'), kraken=('sea', 'kraken'), ninja=('ninja', 'ninja'))
for name in sys.argv[1:] or MAKE:
    mod, fn, *a = MAKE[name]; getattr(importlib.import_module(mod), fn)(*a).save(os.path.join(OUT, f'beast-{name}.bin'))
