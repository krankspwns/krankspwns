#!/bin/bash
# Adds LiveKit's Unity SDK to the project so room voice compiles (version define VAULT_LIVEKIT).
# Kept out of Packages/manifest.json by default: Unity resolves it with Git and Git LFS, and a failed resolve stops
# the whole project from compiling (hd-play-011). Run this only on a machine whose Git, Command Line Tools and
# Git LFS work for Unity's Package Manager:
#   git lfs version && xcrun --find git
#   bash Tools/voice/add-livekit.sh          then open the project once and check Packages resolve.
# Remove the line from Unity6/Packages/manifest.json to go back to building without voice.
set -euo pipefail
here=$(cd "$(dirname "$0")/../.." && pwd)
git lfs version >/dev/null 2>&1 || { echo "Git LFS is not installed. Install it first, then run this again."; exit 2; }
python3 - "$here/Unity6/Packages/manifest.json" <<'PY'
import json,sys
p=sys.argv[1];d=json.load(open(p))
d['dependencies']['io.livekit.livekit-sdk']='https://github.com/livekit/client-sdk-unity.git#v2.2.0'
open(p,'w').write(json.dumps(d,indent=2)+'\n')
print('Added io.livekit.livekit-sdk v2.2.0 to',p)
PY
