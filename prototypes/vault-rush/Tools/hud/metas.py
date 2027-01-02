# Writes Unity import settings for the match screen, its fonts and its sounds. Run after hudpack.py or sounds.js.
import hashlib,re
from pathlib import Path
root=Path(__file__).resolve().parents[2]/'Unity6/Assets'
def guid(n):return hashlib.md5(('vault-rush-hud/'+n).encode()).hexdigest()
def write(path,body):Path(str(path)+'.meta').write_text(f'fileFormatVersion: 2\nguid: {guid(path.name)}\n{body}')
picture=(root/'Resources/Horizon.jpg.meta').read_text().split('\n',2)[2]
def put(key,value):
    global picture
    picture,n=re.subn(rf'(\n *{key}: )[-\d.]+',rf'\g<1>{value}',picture);assert n,key
for k,v in dict(enableMipMap=0,wrapU=1,wrapV=1,nPOTScale=0,alphaIsTransparency=1,textureCompression=2,maxTextureSize=2048).items():put(k,v)
SOUND='''AudioImporter:
  externalObjects: {}
  serializedVersion: 8
  defaultSettings:
    serializedVersion: 2
    loadType: %d
    sampleRateSetting: 0
    sampleRateOverride: 44100
    compressionFormat: 1
    quality: 0.8
    conversionMode: 0
    preloadAudioData: 1
  platformSettingOverrides: {}
  forceToMono: 0
  normalize: 0
  loadInBackground: 0
  ambisonic: 0
  3D: 0
'''
FONT='''TrueTypeFontImporter:
  externalObjects: {}
  serializedVersion: 4
  fontSize: 16
  forceTextureCase: -2
  characterSpacing: 0
  characterPadding: 1
  includeFontData: 1
  fontNames: []
  fallbackFontReferences: []
  customCharacters:
  fontRenderingMode: 0
  ascentCalculationMode: 1
  useLegacyBounds: 0
  shouldRoundAdvanceValue: 0
'''
for name in ('HUD','Sound'):
    folder=root/'Resources'/name
    write(folder,'folderAsset: yes\n')
    for f in sorted(folder.iterdir()):
        if f.suffix=='.meta':continue
        write(f,picture if f.suffix=='.png' else FONT if f.suffix=='.ttf' else SOUND%(1 if re.match('score|wind$',f.stem) else 0) if f.suffix=='.ogg' else 'TextScriptImporter:\n  externalObjects: {}\n')
for name in ('HudPaint.cs','HudEvents.cs','HudSound.cs'):write(root/name,'MonoImporter:\n  externalObjects: {}\n  serializedVersion: 2\n  defaultReferences: []\n  executionOrder: 0\n  icon: {instanceID: 0}\n')
