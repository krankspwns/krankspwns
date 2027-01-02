import sys,pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
p=pathlib.Path(__file__).resolve().parents[2]
chars=set(chr(i) for i in range(32,127))
for d in ['shared-unity/Runtime','crown-clash/Native','last-train/Native','bridge/Native','joker-bomb/Native','museum-hide/Native']:
 for file in (p/d).rglob('*'):
  if file.suffix in ('.cs','.txt','.json'):chars.update(file.read_text())
font=TTFont(sys.argv[1])
sub=subset.Subsetter();sub.populate(text=''.join(chars));sub.subset(font)
instantiateVariableFont(font,{'wght':550},inplace=True)
font.save(p/'shared-unity/Web/PartyCJK.ttf')
