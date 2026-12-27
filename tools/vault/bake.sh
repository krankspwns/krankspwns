#!/bin/sh
# Regenerate from source with Blender 4.3. Keep editable studio files outside public/.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out="$here/../../public/models/vault"
mkdir -p "$out" "$here/build"
cd "$here/build"
if [ "$#" -eq 0 ]; then set -- golden obsidian kingdom landscape treasure arsenal; fi
for kind do
  if [ "$kind" = landscape ]; then
    VAULT_LEVELS=$(node -p "JSON.stringify(require('../../../public/vault/map').levels)")
    export VAULT_LEVELS
  fi
  blender -b -t 2 --python-exit-code 1 -P "$here/build.py" -- "$kind"
  cp "$kind.glb" "$out/$kind.glb"
done
