"""Copy the web game's HD map files into the Unity project. See README.md."""
from pathlib import Path
import gzip,hashlib,json,shutil,struct,sys
from PIL import Image
root=Path(__file__).resolve().parents[2]
web=root.parents[1]/'public/models/vault/hd'
out=root/'Unity6/Assets/Resources/HD'
out.mkdir(exist_ok=True)
COLOUR={'stone','moss','bark','sky','sleeves','leaf','blossom','maple','ivy','fern','palm','fir'}
CARDS={'leaf','blossom','maple','ivy','fern','palm','fir'}
TILES={'stone','stone-n','moss','moss-n','bark','bark-n','engraved','chipped'}
guid=lambda name:hashlib.md5(('vault-rush-hd/'+name).encode()).hexdigest()
def meta(path,extra=''):
    path.with_name(path.name+'.meta').write_text(f'fileFormatVersion: 2\nguid: {guid(path.name)}\n{extra}')
template=(out.parent/'Horizon.jpg.meta').read_text().split('\n',2)[2]
def picture(path,name):
    s=template
    def put(a,b,n=1):
        nonlocal s
        assert s.count(a)>=1,a
        s=s.replace(a,b)
    put('sRGBTexture: 1',f'sRGBTexture: {int(name in COLOUR)}')
    clamp=int(name not in TILES)
    put('wrapU: 0',f'wrapU: {int(clamp and name!="sky")}');put('wrapV: 1',f'wrapV: {clamp}');put('wrapW: 0',f'wrapW: {clamp}')
    put('filterMode: 1','filterMode: 2')
    put('aniso: 1',f'aniso: {4 if name=="stone" else 2}')
    put('nPOTScale: 1','nPOTScale: 0') # keep the 1536 light maps as they are
    put('maxTextureSize: 2048','maxTextureSize: 4096')
    put('textureCompression: 1','textureCompression: 2');put('textureCompression: 0','textureCompression: 2')
    put('compressionQuality: 50','compressionQuality: 100')
    if name in CARDS:put('mipMapsPreserveCoverage: 0','mipMapsPreserveCoverage: 1');put('alphaTestReferenceValue: 0.5','alphaTestReferenceValue: 0.45');put('alphaIsTransparency: 0','alphaIsTransparency: 1')
    meta(path,s)
for f in sorted(web.glob('*.webp')):
    name=f.stem
    if name.endswith('-s'):continue
    im=Image.open(f)
    path=out/(name+('.png' if name in CARDS else '.jpg'))
    if name in CARDS:im.convert('RGBA').save(path,optimize=True)
    else:im.convert('RGB').save(path,quality=93,subsampling=0)
    picture(path,name)
for f in sorted(web.glob('*.bin')):
    path=out/(f.stem+'.bytes');shutil.copyfile(f,path);meta(path)
if len(sys.argv)>1:
    data=json.loads(Path(sys.argv[1]).read_text());body=bytearray();parts=[]
    for p in data['list']:
        for k in 'PNC':body+=struct.pack(f'<{len(p[k])}f',*p[k])
        body+=struct.pack(f'<{len(p["I"])}i',*p['I'])
        parts.append(dict(name=p['name'],garden=p['garden'],corners=len(p['P'])//3,ids=len(p['I']),**{k:p[k] for k in('matrix','sides') if k in p}))
    head=json.dumps(dict(parts=parts,falls=data['falls'],hung=data['hung'])).encode()
    path=out/'extras.bytes';path.write_bytes(gzip.compress(struct.pack('<i',len(head))+head+bytes(body),9,mtime=0));meta(path)
items=Path(__file__).with_name('items.bytes') # made by items.js
if items.exists():shutil.move(items,out/'items.bytes')
meta(out/'items.bytes')
# Made by Tools/hud/hands.js.
meta(out/'hands.bytes');picture(out/'sleeves.png','sleeves')
for f in sorted([*out.glob('*.shader'),*out.glob('*.hlsl')]):meta(f)
(out.parent/'HD.meta').write_text(f'fileFormatVersion: 2\nguid: {guid("HD")}\nfolderAsset: yes\n')
for name in ('HdMap.cs','HdPlay.cs','HdCodec.cs','HdItems.cs','HdGuardian.cs','HdRoom.cs','HdStrikes.cs','HdHands.cs','RoomPoses.cs'):meta(root/'Unity6/Assets'/name)
print(sum(f.stat().st_size for f in out.iterdir())>>20,'MB')
