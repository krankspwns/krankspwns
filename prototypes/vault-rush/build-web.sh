#!/bin/bash
set -eu
cd "$(dirname "$0")"
: "${VAULT_WEB_LAB:?Set VAULT_WEB_LAB to a new absolute staging path outside the checkout}"
: "${VAULT_BUILD:?Set VAULT_BUILD to a new absolute output path outside the checkout}"
editor=${UNITY:-/Applications/Unity/Hub/Editor/6000.0.62f1/Unity.app/Contents/MacOS/Unity}
lock="$HOME/Library/Caches/krankspwns-unity.lock"
until mkdir "$lock" 2>/dev/null;do sleep 4;done
trap 'rmdir "$lock"' EXIT
while pgrep -x 'Unity|VaultRush|crown-clash|last-train|bridge|joker-bomb|museum-hide|arcade' >/dev/null;do sleep 5;done
p="$VAULT_WEB_LAB"
[[ "$p" = /* && "$VAULT_BUILD" = /* && ! -e "$p" && ! -e "$VAULT_BUILD" ]] || exit 1
cp -cR Unity6 "$p"
mkdir -p "$p/Assets/WebLighting" "$p/Assets/StreamingAssets"
# Move only staged data. Keep starter actors, shared clothing and equipment resident.
for file in "$p"/Assets/Resources/Roster/*.bytes; do
  name=$(basename "$file" .bytes)
  case "$name" in fox|panda|rabbit|cloth|*-finish|worn-*) continue;; esac
  echo "$name" >>"$p/Assets/Resources/WebRoster.txt"
  mv "$file" "$file.meta" "$p/Assets/StreamingAssets/"
done
for area in court vault verdant astral glacier inferno; do
  for file in "$p"/Assets/Resources/HD/"$area"*.bytes; do
    mv "$file" "$file.meta" "$p/Assets/StreamingAssets/"
  done
done
mv "$p"/Assets/Resources/HD/*-{a,b,l}.jpg{,.meta} "$p/Assets/WebLighting/"
"$editor" -batchmode -quit -projectPath "$p" -buildTarget WebGL -executeMethod VaultSetup.BuildWeb -logFile "$p/build.log"
# The status hook lets this Emscripten runtime yield before entering main.
# The Unity progress callback below owns the visible indicator.
sed -i '' -e '/<head>/r ../shared-unity/Web/viewport.html' -e 's/arguments: \[\]/setStatus: function() {}, arguments: ["-room","-local"]/' "$VAULT_BUILD/index.html"
sed -i '' '/<head>/r portrait.html' "$VAULT_BUILD/index.html"
# Keep the engine's loading indicator until the first playable room frame.
sed -i '' -e 's/100 \* progress/80 * progress/' -e '/document.querySelector("#unity-loading-bar").style.display = "none";/d' "$VAULT_BUILD/index.html"
# Web hosts already decode .gz for WASM. Keep the exact engine texture bundles.
for tile in "$VAULT_BUILD"/StreamingAssets/tile-*;do
  gzip -n -9 -c "$tile" >"$tile.gz"
  gzip -dc "$tile.gz" | cmp - "$tile"
  rm "$tile"
done
node pack-lighting.cjs "$VAULT_BUILD/StreamingAssets"
