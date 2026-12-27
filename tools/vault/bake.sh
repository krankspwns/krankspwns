#!/bin/sh
# Regenerate from source with Blender 4.3. Keep editable studio files outside public/.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out="$here/../../public/models/vault"
mkdir -p "$out" "$here/build"
cd "$here/build"
for kind in golden obsidian; do
  blender -b -t 2 --python-exit-code 1 -P "$here/build.py" -- "$kind"
  cp "$kind.glb" "$out/$kind.glb"
done
