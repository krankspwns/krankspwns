#!/bin/bash
# Adds optional voice to a generated project: voice.sh <project>. Needs
# LIVEKIT_UNITY and VOICE_SOURCE, as described in README.md.
set -euo pipefail
p=$1
: "${VOICE_SOURCE:?Set to Vault Rush Unity6/Assets/Voice}"
rm -rf "$p/Assets/Voice"
cp -R "$VOICE_SOURCE" "$p/Assets/Voice"
cp "$VOICE_SOURCE/../Editor/VaultVoiceBuild.cs" "$p/Assets/Editor/"
echo '-define:PARTY_VOICE' >"$p/Assets/csc.rsp"
python3 - "$p/Packages/manifest.json" "$LIVEKIT_UNITY" <<'PY'
from pathlib import Path
import json,sys
pkg,sdk=map(Path,sys.argv[1:])
meta=json.loads((sdk/'package.json').read_text())
if meta['name']!='io.livekit.livekit-sdk' or meta['version']!='2.2.0':raise SystemExit("Expected LiveKit Unity 2.2.0")
if (sdk/'Runtime/Plugins/Google.Protobuf.dll').stat().st_size<1024:raise SystemExit("Fetch SDK binaries via Git LFS")
s=json.loads(pkg.read_text())
s['dependencies'].update({meta['name']:'file:'+str(sdk.resolve()),'com.unity.nuget.newtonsoft-json':'3.2.1','com.unity.modules.screencapture':'1.0.0'})
pkg.write_text(json.dumps(s,indent=2))
PY
