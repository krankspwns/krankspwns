#!/usr/bin/env python3
"""Checks a Unity prototype without Unity. Usage: check.py <checkout> <last-train|crown-clash|vault-rush>
Needs the .NET SDK. Compiles the game code, then looks for mistakes a compiler cannot see."""
import os, re, subprocess, sys, tempfile
from pathlib import Path

root, game = Path(sys.argv[1]).resolve(), sys.argv[2]
here = Path(__file__).resolve().parent
p = root / 'prototypes'
vault = game == 'vault-rush'
code = [p / game / 'Unity6/Assets'] if vault else [p / 'shared-unity/Runtime', p / game / 'Native']
bad = []

# 1. Everything in the merged tree must compile, not only the files you changed.
globs = [f'{c}/*.cs' if vault or c.name == 'Native' else f'{c}/**/*.cs' for c in code]
if vault:
    globs += [f'{code[0]}/Voice/Call/*.cs', f'{here}/VaultStub.cs']
symbols = '' if vault else 'UNITY_5_3_OR_NEWER;UNITY_2021_3_OR_NEWER'
extra = '<PackageReference Include="Newtonsoft.Json" Version="13.0.3"/>' if vault else ''
with tempfile.TemporaryDirectory() as tmp:
    Path(tmp, 'check.csproj').write_text(f'''<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>netstandard2.1</TargetFramework>
<LangVersion>9</LangVersion><AllowUnsafeBlocks>true</AllowUnsafeBlocks><DefineConstants>{symbols}</DefineConstants>
<NoWarn>CS0649;CS0414;CS0169;CS8632;CS1701;NU1701;CS0618;CS0436</NoWarn><EnableDefaultCompileItems>false</EnableDefaultCompileItems></PropertyGroup>
<ItemGroup><PackageReference Include="UnityEngine.Modules" Version="2021.3.33"/>{extra}{"".join(f'<Compile Include="{g}"/>' for g in globs)}</ItemGroup></Project>''')
    out = subprocess.run(['dotnet', 'build', '-v', 'q', '--nologo'], cwd=tmp, capture_output=True, text=True)
    errors = sorted({re.sub(r' \[.*', '', l.strip()).replace(str(root) + '/', '') for l in out.stdout.splitlines() if ': error ' in l})
    if out.returncode and not errors:
        errors = [out.stdout[-400:] + out.stderr[-400:]]
    bad += ['compile: ' + e for e in errors]

# 2. Shader macros. Only names that Unity 6000.0 has compiled on the Mac are allowed; add one after the Mac accepts it.
known = set((here / 'macros.txt').read_text().split())
for f in sorted(x for c in code for x in c.rglob('*') if x.suffix in ('.shader', '.cginc', '.hlsl')):
    text = re.sub(r'//.*|/\*.*?\*/', '', f.read_text(errors='ignore'))
    for name in sorted(set(re.findall(r'\b(?:UNITY|SAMPLE|TEXTURE|SAMPLER|TRANSFORM)_\w+(?=\s*\()', text)) - known):
        bad.append(f'shader: {f.name} uses {name}, which has not been seen to compile')

    # float3(x) with one number is an error on Metal, though other compilers accept it. Write x.xxx.
    for hit in sorted(set(re.findall(r'\b(?:float|half|fixed)[234]\(\s*[\w.]+\s*\)', text))):
        bad.append(f'shader: {f.name} has {hit}, which fails on Metal unless it is already that size')

# 3. Scenes only practice creates are often missing online. These are questions, not failures.
if not vault:
    files = list((p / game / 'Native').glob('*.cs'))
    online = [x for x in files if 'Room' in x.name or 'Social' in x.name]
    made = lambda fs: set().union(*[set(re.findall(r'activity\s*=\s*new (?:\w+\.)?(\w+)', x.read_text())) for x in fs] or [set()])
    for name in sorted(made([x for x in files if x not in online]) - made(online)):
        print(f'look: "{name}" is only created by practice. Which online screen shows the same thing?')

print('\n'.join(bad) if bad else 'ok: compiles, no unknown shader macros')
sys.exit(bool(bad))
