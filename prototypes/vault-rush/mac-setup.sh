#!/bin/bash
# Run in a separate clone. Never modify or restart the production server.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"
if [[ "$(uname -s)" != Darwin ]]; then
  echo "Run this on the Mac Studio."
  exit 1
fi
bash WebClassic/run.sh --extract
open Comparison/index.html
editor=""
for candidate in /Applications/Unity/Hub/Editor/6000.*/Unity.app "$HOME"/Applications/Unity/Hub/Editor/6000.*/Unity.app; do
  [[ -x "$candidate/Contents/MacOS/Unity" ]] || continue
  editor="$candidate"
  if [[ "$candidate" == */6000.0.62f1/* ]]; then break; fi
done
if [[ -z "$editor" ]]; then
  if [[ -d "/Applications/Unity Hub.app" || -d "$HOME/Applications/Unity Hub.app" ]]; then
    open -a "Unity Hub"
  else
    open https://unity.com/download
  fi
  echo "Install Unity Hub and Unity 6 LTS for Apple silicon. Sign in and activate your license in Hub."
  echo "Then run bash \"$here/mac-setup.sh\" again. For a custom install add this project in Hub:"
  echo "$here/Unity6"
  exit 0
fi
echo "Opening $editor"
echo "After import press Play. Open Vault Rush > Open encounter if needed."
open -a "$editor" --args -projectPath "$here/Unity6"
