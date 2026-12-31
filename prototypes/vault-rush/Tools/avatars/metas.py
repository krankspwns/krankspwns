"""Gives every avatar file a stable Unity id."""
import hashlib
from pathlib import Path
assets=Path(__file__).resolve().parents[2]/'Unity6/Assets'
def write(path,body=''):
    name='vault-rush-roster/'+path.name
    path.with_name(path.name+'.meta').write_text(f'fileFormatVersion: 2\nguid: {hashlib.md5(name.encode()).hexdigest()}\n{body}')
folder=assets/'Resources/Roster'
write(folder,'folderAsset: yes\n')
for f in sorted(folder.glob('*.bytes')):write(f)
for f in ('HdAvatar.cs','Resources/HD/HdRunner.shader','Resources/HD/HdRunnerVeil.shader','Resources/HD/HdRunnerSkin.hlsl','HdSuits.cs','Resources/HD/HdRay.shader','Resources/HD/suits.bytes'):write(assets/f)
